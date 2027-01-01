/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Content, Tag, Type } from '../entities/index';
import { Element } from '../helpers/element';
import type { IHandlerDataLoader } from '../interfaces/handler-descriptor.interfaces';
import type { ISsrRouteProvider } from '../interfaces/ssr-route-provider.interfaces';
import { HandlerDescriptor } from './handler-descriptor';

/**
 * Builds the HandlerDescriptors: special routes, CMS elements (through the handler route of their Type) and error
 * routes (`Blackcube\Dcore\Services\HandlerDescriptorFactory`). The routes come from the SSR route provider.
 *
 * What a handler expects is named: `Content`, `Tag`, `Content|Tag`, `Element`, `Slug` — the PHP names the classes.
 */
export class HandlerDescriptorFactory {
    constructor(
        protected readonly routeProvider: ISsrRouteProvider,
    ) {
    }

    /**
     * Descriptor from a CMS element (Content or Tag), or null if its Type carries no handler / the route provider
     * knows no handler for it.
     */
    async fromElement(element: Content | Tag): Promise<HandlerDescriptor | null> {
        const type = await element.getTypeQuery().one() as Type | null;
        const route = type?.getHandler() ?? null;
        let descriptor: HandlerDescriptor | null = null;

        if (route !== null) {
            const info = this.routeProvider.getHandlerInfo(route)
                ?? this.routeProvider.getErrorHandlerInfoByRoute(route);

            if (info !== null) {
                descriptor = new HandlerDescriptor(
                    info.class,
                    info.mode,
                    info.method ?? null,
                    info.expects ?? [],
                    async () => await this.buildElementData(element, info.expects ?? []),
                    type?.isNoLanguage() === true,
                );
            }
        }

        return descriptor;
    }

    /**
     * Descriptor for an error route: the first Content/Tag carrying the matching Type (preferring the given
     * language, then any). Null if none.
     */
    async fromError(route: string, languageId: string): Promise<HandlerDescriptor | null> {
        const type = await Type.query().andWhere({ handler: route }).one();
        let descriptor: HandlerDescriptor | null = null;

        if (type !== null) {
            const element = await this.firstTypedElement(type, languageId)
                ?? await this.firstTypedElement(type, null);

            descriptor = element !== null ? await this.fromElement(element) : null;
        }

        return descriptor;
    }

    /**
     * Simple descriptor for special routes (sitemap, robots, etc.).
     */
    simple(
        handlerClass: string,
        mode: string,
        expects: string[] = [],
        dataLoader: IHandlerDataLoader | null = null,
    ): HandlerDescriptor {
        return new HandlerDescriptor(handlerClass, mode, null, expects, dataLoader);
    }

    /**
     * Build injection data for a CMS element based on handler expectations: a list, in the order of what is
     * expected.
     *
     * @throws Error when the handler expects a Content and the element is a Tag, or the reverse
     */
    protected async buildElementData(element: Content | Tag, expects: string[]): Promise<unknown[]> {
        const data: unknown[] = [];

        for (const type of expects) {
            switch (type) {
                case 'Content':
                    if (element instanceof Content === false) {
                        throw new Error(`Handler expects Content but element is ${element.constructor.name}`);
                    }

                    data.push(element);
                    break;

                case 'Tag':
                    if (element instanceof Tag === false) {
                        throw new Error(`Handler expects Tag but element is ${element.constructor.name}`);
                    }

                    data.push(element);
                    break;

                case 'Content|Tag':
                    data.push(element);
                    break;

                case 'Element':
                    data.push(Element.createFromModel(element));
                    break;

                case 'Slug': {
                    const slug = await element.getSlugQuery().one();

                    if (slug !== null) {
                        data.push(slug);
                    }

                    break;
                }
            }
        }

        return data;
    }

    /**
     * First Content (then Tag) carrying the type, optionally filtered by language.
     */
    protected async firstTypedElement(type: Type, languageId: string | null): Promise<Content | Tag | null> {
        const where: Record<string, number | string | null> = { typeId: type.getId() };

        if (languageId !== null) {
            where.languageId = languageId;
        }

        let element: Content | Tag | null = null;

        // The schema of a table is read before a condition is given to a query of elastic models.
        if (type.isContentAllowed() === true) {
            await new Content().readTableSchema();
            element = await Content.query().andWhere(where).active().one();
        }

        if (element === null && type.isTagAllowed() === true) {
            await new Tag().readTableSchema();
            element = await Tag.query().andWhere(where).active().one();
        }

        return element;
    }
}
