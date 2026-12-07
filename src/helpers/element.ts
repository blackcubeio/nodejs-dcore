/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ActiveQuery } from '@blackcube/active-record';
import { phpInteger } from '@blackcube/php-js-toolkit';
import { Dcore } from '../dcore';
import { Content as ContentEntity, Tag as TagEntity } from '../entities/index';
import { ModelKind } from '../enums/model-kind.enums';
import type { IElementClass, IElementModel, IElementType } from '../interfaces/element.interfaces';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import type { BaseSlug } from '../models/base-slug';
import { Content as ContentModel, Tag as TagModel } from '../models/index';

/**
 * Unified CMS element reference — lightweight (type + id) or loaded (with model)
 * (`Blackcube\Dcore\Helpers\Element`).
 *
 * The urls `getUrlsFromRoutes()` has read are kept for an HTTP request — for the scope opened by `Dcore.scope()`:
 * the PHP keeps them in a static property. Outside any scope nothing is kept.
 */
export class Element {
    /** The key the urls of the routes are kept under, in the memory of a scope. */
    static readonly MEMORY_KEY = 'dcore.routesToUrls';

    /** As the PHP reads it: `$` also stands before a line feed that ends the route. */
    protected static regex = /^dcore-(c|t)-(\d+)\n?$/;

    protected static routeMapping: Record<string, string> = {
        c: 'content',
        t: 'tag',
    };

    protected static route = 'dcore-{type}-{id}';

    /**
     * The classes of the elements, with the kind and the type each gives; the first one a model is an instance of
     * is taken, as the PHP does. An Entity is an instance of its Model.
     */
    protected static modelMapping: Array<[IElementClass, ModelKind, string]> = [
        [ContentModel, ModelKind.MODEL, 'content'],
        [TagModel, ModelKind.MODEL, 'tag'],
        [ContentEntity, ModelKind.ENTITY, 'content'],
        [TagEntity, ModelKind.ENTITY, 'tag'],
    ];

    protected constructor(
        protected readonly type: string,
        protected readonly id: number,
        protected model: IElementModel | null = null,
        protected modelKind: ModelKind = ModelKind.ENTITY,
    ) {
    }

    static createFromModel(model: IElementModel): Element {
        const [, modelKind, type] = this.modelMapping.find(([elementClass]) => model instanceof elementClass) as [IElementClass, ModelKind, string];

        return new this(type, model.getId() as number, model, modelKind);
    }

    static createFromRoute(route: string, modelKind: ModelKind = ModelKind.ENTITY): Element | null {
        const mapped = this.mapFromRoute(route);
        let element: Element | null = null;

        if (mapped !== null) {
            element = new this(mapped.type, Number(phpInteger(mapped.id)), null, modelKind);
        }

        return element;
    }

    static async createFromSlug(slug: BaseSlug): Promise<Element | null> {
        const element = await slug.getElement() as IElementModel | null;

        return element !== null ? this.createFromModel(element) : null;
    }

    /**
     * Extract a URL from an object by trying its fields in order. Each field is tested as a dcore route
     * (dcore-c-N / dcore-t-N) -> slug URL; if it is not a route, the raw value is used as URL. Returns the first
     * non-empty match, or null.
     *
     * @param source object with route/url properties (e.g. elastic)
     * @param fields property names to try in order
     */
    static async extractUrl(source: object, fields: string[]): Promise<string | null> {
        let url: string | null = null;

        for (const field of fields) {
            const value = ((source as Record<string, unknown>)[field] ?? null) as string | null;

            if (url === null && value !== null && value !== '') {
                const element = this.createFromRoute(value);

                if (element === null) {
                    url = value;
                } else {
                    const model = await element.getModel();
                    const slug = (await model?.getSlugQuery().one() ?? null) as BaseSlug | null;

                    url = slug === null ? null : (await slug.getLink()).getHref();
                }
            }
        }

        return url;
    }

    /**
     * The public URL of a route (dcore-c-N / dcore-t-N): a public path (templated link) or an absolute href, null
     * when the route gives none.
     */
    static async getLink(value: string): Promise<string | null> {
        const element = this.createFromRoute(value);
        const model = await element?.getModel() ?? null;
        const slug = (await model?.getSlugQuery().one() ?? null) as BaseSlug | null;

        return slug === null ? null : (await slug.getLink()).getHref();
    }

    /**
     * Batch version of `getLink()`: the public URLs of many routes in a constant number of queries. The routes
     * already read are served from the memory of the scope; only the missing ones are read (one query for the
     * contents, one for the tags, their slug read with them). Only the requested routes are given.
     *
     * @param routes a route, a list of routes, or a query that gives them
     * @returns the public URL (or null when the route gives none) by route
     */
    static async getUrlsFromRoutes(routes: string | string[] | ActiveQuery): Promise<Map<string, string | null>> {
        let asked: string[];

        if (routes instanceof ActiveQuery) {
            asked = [...(await routes.column()).values()] as string[];
        } else if (typeof routes === 'string') {
            asked = [routes];
        } else {
            asked = routes;
        }

        const routesToUrlsMapping = this.routesToUrls();
        const missingRoutes = asked.filter((route) => routesToUrlsMapping.has(route) === false);

        if (missingRoutes.length > 0) {
            const contentIds: number[] = [];
            const tagIds: number[] = [];

            for (const missingRoute of missingRoutes) {
                routesToUrlsMapping.set(missingRoute, null);

                const mapped = this.mapFromRoute(missingRoute);

                if (mapped !== null) {
                    if (mapped.type === 'content') {
                        contentIds.push(Number(phpInteger(mapped.id)));
                    } else if (mapped.type === 'tag') {
                        tagIds.push(Number(phpInteger(mapped.id)));
                    }
                }
            }

            // The schema of a table is read before a condition is given to a query of elastic models.
            if (contentIds.length > 0) {
                await new ContentModel().readTableSchema();

                const contentsQuery = ContentEntity.query().andWhere({ id: contentIds }).with('slug');

                for await (const content of contentsQuery.each()) {
                    const slug = await content.relation('slug') as BaseSlug | null;

                    routesToUrlsMapping.set(
                        this.mapToRoute({ type: 'content', id: content.getId() }) ?? '',
                        slug === null ? null : (await slug.getLink()).getHref(),
                    );
                }
            }

            if (tagIds.length > 0) {
                await new TagModel().readTableSchema();

                const tagsQuery = TagEntity.query().andWhere({ id: tagIds }).with('slug');

                for await (const tag of tagsQuery.each()) {
                    const slug = await tag.relation('slug') as BaseSlug | null;

                    routesToUrlsMapping.set(
                        this.mapToRoute({ type: 'tag', id: tag.getId() }) ?? '',
                        slug === null ? null : (await slug.getLink()).getHref(),
                    );
                }
            }
        }

        const urls = new Map<string, string | null>();

        // A route PHP reads as an integer is a key of another type in its array, and is not given back.
        for (const [route, url] of routesToUrlsMapping) {
            if (asked.includes(route) === true && phpInteger(route) !== route) {
                urls.set(route, url);
            }
        }

        return urls;
    }

    static mapFromRoute(route: string): IElementType | null {
        const matches = this.regex.exec(route);
        let result: IElementType | null = null;

        if (matches !== null) {
            const type = this.routeMapping[matches[1]] ?? null;

            if (type !== null) {
                result = {
                    type,
                    id: matches[2],
                };
            }
        }

        return result;
    }

    static mapToRoute(elementType: Partial<Record<keyof IElementType, number | string | null>>): string | null {
        const id = elementType.id ?? null;
        const type = elementType.type ?? null;
        let result: string | null = null;

        if (id !== null && type !== null) {
            const [mapped] = Object.entries(this.routeMapping).find(([, mappedType]) => mappedType === type) ?? [null];

            if (mapped !== null) {
                result = this.route.replaceAll('{type}', mapped).replaceAll('{id}', String(id));
            }
        }

        return result;
    }

    /**
     * The urls of the routes read in the scope the call runs in; outside any scope, none is kept.
     */
    protected static routesToUrls(): Map<string, string | null> {
        const memory = Dcore.memory();
        let routesToUrlsMapping = (memory?.get(this.MEMORY_KEY) ?? null) as Map<string, string | null> | null;

        if (routesToUrlsMapping === null) {
            routesToUrlsMapping = new Map<string, string | null>();
            memory?.set(this.MEMORY_KEY, routesToUrlsMapping);
        }

        return routesToUrlsMapping;
    }

    getId(): number {
        return this.id;
    }

    async getModel(): Promise<IElementModel | null> {
        if (this.model === null) {
            const query = await this.getModelQuery();

            this.model = await query?.one() ?? null;
        }

        return this.model;
    }

    /**
     * The query of the model of the element. It is a promise: the schema of the table is read before a condition
     * is given to a query of elastic models.
     */
    async getModelQuery(): Promise<IScopedQuery<IElementModel> | null> {
        let query: IScopedQuery<IElementModel> | null = null;

        if (this.type === 'content') {
            await new ContentModel().readTableSchema();
            query = (this.modelKind === ModelKind.ENTITY ? ContentEntity.query() : ContentModel.query()).andWhere({
                id: this.id,
            }) as IScopedQuery<IElementModel>;
        } else if (this.type === 'tag') {
            await new TagModel().readTableSchema();
            query = (this.modelKind === ModelKind.ENTITY ? TagEntity.query() : TagModel.query()).andWhere({
                id: this.id,
            }) as IScopedQuery<IElementModel>;
        }

        return query;
    }

    getType(): string {
        return this.type;
    }

    toRoute(): string {
        return (this.constructor as typeof Element).mapToRoute({
            type: this.type,
            id: this.id,
        }) ?? '';
    }
}
