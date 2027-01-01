/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type ActiveQuery, ConnectionProvider } from '@blackcube/active-record';
import { Connection, type IStatementResult, type Param, SortDirection } from '@blackcube/query';
import { Dcore } from '../src/dcore';
import { Content as ContentEntity, Slug as SlugEntity, Tag as TagEntity } from '../src/entities/index';
import { ModelKind } from '../src/enums/model-kind.enums';
import { Element } from '../src/helpers/element';
import { HostHelper } from '../src/helpers/host-helper';
import { ParameterHelper } from '../src/helpers/parameter-helper';
import type { IElementModel } from '../src/interfaces/element.interfaces';
import type { IHandlerInfo, ISsrRouteProvider } from '../src/interfaces/ssr-route-provider.interfaces';
import { Content, Host, Menu, Parameter, Slug, Tag, Type } from '../src/models/index';
import type { HandlerDescriptor } from '../src/services/handler-descriptor';
import { HandlerDescriptorFactory } from '../src/services/handler-descriptor-factory';
import { dbDescribe } from './support/database-helper';
import { dropDcoreTables, resetDcoreTables, TABLE_PREFIX } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave for the urls of routes asked together: the routes by label, how they were given, the urls by
 * label in the order given, and how many statements read them.
 */
interface IMeasuredUrls {
    asked: string[];
    form: string;
    urls: Array<[string, string | null]>;
    statements: number;
}

/**
 * What the PHP gave for an element: its type, its route by label, the class of its model and the statement of its
 * query.
 */
interface IMeasuredElement {
    type: string;
    route: string;
    model: string | null;
    sql: string;
}

/**
 * What the PHP gave for a descriptor: its handler, what it expects, its data by class and by name, or the error
 * its data raise.
 */
interface IMeasuredDescriptor {
    class: string;
    mode: string;
    method: string | null;
    expects: string[];
    data: Array<[string, string]> | null;
    error: { class: string; message: string } | null;
}

/**
 * What the PHP gave (`php-routes.json`) for the routes and the links of dcore.
 */
interface IMeasure {
    labels: string[];
    urls: IMeasuredUrls[];
    links: Record<string, string | null>;
    extracted: Record<string, string | null>;
    elements: Record<string, IMeasuredElement | null>;
    mapped: Array<{ route: string; given: { type: string; id: string } | null }>;
    routed: Array<{ elementType: { type?: string; id?: number | string | null }; given: string | null }>;
    hosts: Record<string, { id: number | string; name: string } | null>;
    parameters: Array<{ domain: string; name: string; languageId: string | null; given: string | null }>;
    descriptors: Record<string, IMeasuredDescriptor | null>;
}

/**
 * A connection that keeps the statements it sends to the server, each with its values in it.
 */
class RecordingConnection extends Connection {
    statements: string[] = [];

    override async send(sql: string, params: Record<string, Param> = {}): Promise<IStatementResult> {
        this.statements.push(this.createCommand(sql, params).getRawSql());

        return await super.send(sql, params);
    }
}

/**
 * The routes the application would declare, as the provider of `@blackcube/ssr` gives them: the ones of the measure,
 * what is expected under the names of the port.
 */
class MeasuredRouteProvider implements ISsrRouteProvider {
    protected handlers: Record<string, IHandlerInfo> = {
        'page': { class: 'PageHandler', mode: 'construct', method: null, expects: ['Content', 'Slug', 'Element'] },
        'any': { class: 'AnyHandler', mode: 'invoke', method: null, expects: ['Content|Tag'] },
        'tag': { class: 'TagHandler', mode: 'method', method: 'show', expects: ['Tag'] },
        'bare': { class: 'BareHandler', mode: 'construct' } as IHandlerInfo,
    };

    protected errorHandlers: Record<string, IHandlerInfo> = {
        'error-404': { class: 'NotFoundHandler', mode: 'construct', method: null, expects: ['Content', 'Throwable'] },
        'error-tag': { class: 'TagErrorHandler', mode: 'construct', method: null, expects: ['Content|Tag'] },
    };

    getAvailableRoutes(): string[] {
        return [...Object.keys(this.handlers), ...Object.keys(this.errorHandlers)];
    }

    getErrorHandlerInfo(): null {
        return null;
    }

    getErrorHandlerInfoByRoute(route: string): IHandlerInfo | null {
        return this.errorHandlers[route] ?? null;
    }

    getHandlerInfo(route: string): IHandlerInfo | null {
        return this.handlers[route] ?? null;
    }
}

/**
 * Whether a statement reads the rows of a table: the ones that read the schema of a table are not counted, the PHP
 * and the port do not read it at the same time.
 */
function isData(statement: string): boolean {
    return statement.startsWith('SHOW ') === false && statement.toUpperCase().includes('INFORMATION_SCHEMA') === false;
}

/**
 * The routes and the links of dcore against what the PHP gave (`php-routes.json`), on a real database: the same
 * hosts, types, contents, tags, menus and parameters are written, and each route is named by its label — the ids are
 * not the ones of the PHP.
 */
dbDescribe('the routes and the links of dcore, against the PHP', () => {
    let connection: RecordingConnection;
    let measured: IMeasure;
    let contents: Record<string, Content>;
    let tags: Record<string, Tag>;
    let routes: Record<string, string>;
    let labels: Map<string, string>;

    const host = async (name: string, active: boolean): Promise<Host> => {
        const saved = new Host();

        saved.setName(name);
        saved.setActive(active);
        await saved.save();

        return saved;
    };

    const type = async (name: string, handler: string | null, contentAllowed = true, tagAllowed = true): Promise<Type> => {
        const saved = new Type();

        saved.setName(name);
        saved.setHandler(handler);
        saved.setContentAllowed(contentAllowed);
        saved.setTagAllowed(tagAllowed);
        await saved.save();

        return saved;
    };

    const slug = async (path: string, hostId = 1, active = true, targetUrl: string | null = null, httpCode: number | null = null): Promise<Slug> => {
        const saved = new Slug();

        saved.setHostId(hostId);
        saved.setPath(path);
        saved.setActive(active);
        saved.setTargetUrl(targetUrl);
        saved.setHttpCode(httpCode);
        await saved.save();

        return saved;
    };

    const element = async <TElement extends Content | Tag>(saved: TElement, name: string, ofSlug: Slug | null = null, ofType: Type | null = null, languageId = 'fr', active = true): Promise<TElement> => {
        saved.setName(name);
        saved.setLanguageId(languageId);
        saved.setSlugId(ofSlug?.getId() ?? null);
        saved.setTypeId(ofType?.getId() ?? null);
        saved.setActive(active);
        await saved.save();

        return saved;
    };

    beforeAll(async () => {
        connection = new RecordingConnection({ url: process.env.DB_URL as string, tablePrefix: TABLE_PREFIX });
        ConnectionProvider.set(connection);
        measured = await fixture<IMeasure>('php-routes.json');
    });

    /**
     * The rows of the measure, written in its order.
     */
    beforeEach(async () => {
        await resetDcoreTables(connection);

        const example = await host('www.example.com', true);

        await host('off.example.com', false);

        const types = {
            page: await type('Page', 'page'),
            any: await type('Any', 'any'),
            tag: await type('Tag', 'tag'),
            bare: await type('Bare', 'bare'),
            none: await type('No handler', null),
            unknown: await type('Unknown', 'not-routed'),
            error: await type('Error', 'error-404'),
            tagError: await type('Tag error', 'error-tag', false, true),
            empty: await type('Empty', 'error-empty'),
        };

        contents = {
            about: await element(new Content(), 'About', await slug('/about'), types.page),
            contact: await element(new Content(), 'Contact', await slug('/contact', example.getId() as number), types.any),
            noSlug: await element(new Content(), 'No slug', null, types.page),
            redirect: await element(new Content(), 'Redirect', await slug('/old', 1, true, 'https://example.org/new', 301)),
            hiddenSlug: await element(new Content(), 'Hidden slug', await slug('/hidden', 1, false), types.none),
            inactive: await element(new Content(), 'Inactive', await slug('/inactive'), types.page, 'fr', false),
            unknown: await element(new Content(), 'Unknown', await slug('/unknown'), types.unknown),
            bare: await element(new Content(), 'Bare', null, types.bare),
            wrong: await element(new Content(), 'Wrong', null, types.tag),
            errorFr: await element(new Content(), 'Error fr', null, types.error, 'fr'),
            errorEn: await element(new Content(), 'Error en', null, types.error, 'en'),
        };
        tags = {
            news: await element(new Tag(), 'News', await slug('/tags/news'), types.tag),
            error: await element(new Tag(), 'Tag error', null, types.tagError, 'en'),
        };

        routes = { missing: 'dcore-c-999999999', missingTag: 'dcore-t-999999999', invalid: 'invalid', number: '123', home: 'home' };

        for (const [name, content] of Object.entries(contents)) {
            routes[name] = `dcore-c-${content.getId()}`;
        }

        for (const [name, tag] of Object.entries(tags)) {
            routes[`tag:${name}`] = `dcore-t-${tag.getId()}`;
        }

        labels = new Map(Object.entries(routes).map(([label, route]) => [route, label]));

        for (const [index, label] of ['about', 'tag:news', 'contact', 'home'].entries()) {
            const menu = new Menu();

            menu.setName(`Measured menu ${index}`);
            menu.setLanguageId('fr');
            menu.setRoute(routes[label]);
            await menu.save();
        }

        for (const [domain, name, value] of [['SITE', 'TITLE', 'Title'], ['SITE', 'TITLE.FR', 'Titre'], ['SITE', 'ONLY.FR', 'Seulement'], ['SITE', 'EMPTY', null], ['SITE', 'EMPTY.FR', null], ['OTHER', 'TITLE', 'Other']] as Array<[string, string, string | null]>) {
            const parameter = new Parameter();

            parameter.setDomain(domain);
            parameter.setName(name);
            parameter.setValue(value);
            await parameter.save();
        }
    });

    afterAll(async () => {
        await dropDcoreTables(connection);
        ConnectionProvider.clear();
        await connection.close();
    });

    const named = (labelled: string[]): string[] => labelled.map((label) => routes[label]);

    it('labels the routes as the measure does', () => {
        expect(Object.keys(routes)).toEqual(measured.labels);
    });

    it('gives the urls of routes asked together, in the statements the PHP sends', async () => {
        /**
         * The urls of routes, by label and in the order given, and how many statements were sent to read them.
         */
        const urls = async (asked: string | string[] | ActiveQuery): Promise<Pick<IMeasuredUrls, 'statements' | 'urls'>> => {
            connection.statements = [];

            const given: Array<[string, string | null]> = [];

            for (const [route, url] of await Element.getUrlsFromRoutes(asked)) {
                given.push([labels.get(route) ?? route, url]);
            }

            return { urls: given, statements: connection.statements.filter((statement) => isData(statement) === true).length };
        };

        const given = await Dcore.scope(async () => [
            { asked: ['about', 'contact', 'tag:news', 'invalid', 'number', 'missing'], form: 'list', ...await urls(named(['about', 'contact', 'tag:news', 'invalid', 'number', 'missing'])) },
            { asked: ['about'], form: 'string', ...await urls(routes.about) },
            { asked: ['noSlug', 'redirect', 'hiddenSlug', 'inactive', 'about', 'missingTag'], form: 'list', ...await urls(named(['noSlug', 'redirect', 'hiddenSlug', 'inactive', 'about', 'missingTag'])) },
            { asked: ['menus'], form: 'query', ...await urls(Menu.query().select(['route']).andWhere(['like', 'name', 'Measured menu']).orderBy({ id: SortDirection.ASC })) },
            { asked: [], form: 'list', ...await urls([]) },
        ]);

        expect(given).toEqual(measured.urls);
    });

    it('keeps no url outside a scope: the routes are read again', async () => {
        const first = await Element.getUrlsFromRoutes(routes.about);

        connection.statements = [];

        const second = await Element.getUrlsFromRoutes(routes.about);

        expect([...first]).toEqual([[routes.about, '/about']]);
        expect([...second]).toEqual([[routes.about, '/about']]);
        expect(connection.statements.filter((statement) => isData(statement) === true)).toHaveLength(2);
    });

    it('gives the link of a route, and the url of the first field that holds one', async () => {
        const links: Record<string, string | null> = {};

        for (const label of Object.keys(measured.links)) {
            links[label] = await Element.getLink(routes[label]);
        }

        const extracted = {
            'first field': await Element.extractUrl({ route: routes.about, url: 'https://example.org' }, ['route', 'url']),
            'second field': await Element.extractUrl({ route: '', url: 'https://example.org' }, ['route', 'url']),
            'null then url': await Element.extractUrl({ route: null, url: '/plain' }, ['route', 'url']),
            'missing field': await Element.extractUrl({ url: '/plain' }, ['route', 'url']),
            'nothing': await Element.extractUrl({ route: '', url: null }, ['route', 'url']),
            'no fields': await Element.extractUrl({ route: routes.about }, []),
            'route without a slug then url': await Element.extractUrl({ route: routes.noSlug, url: '/plain' }, ['route', 'url']),
            'tag': await Element.extractUrl({ route: routes['tag:news'] }, ['route']),
            'on a host': await Element.extractUrl({ route: routes.contact }, ['route']),
        };

        expect(links).toEqual(measured.links);
        expect(extracted).toEqual(measured.extracted);
    });

    it('gives the elements of routes, of models and of slugs', async () => {
        /**
         * An element by what it gives: its type, its route by label, the class of its model, and the statement of its
         * query.
         */
        const elementOf = async (given: Element | null): Promise<IMeasuredElement | null> => {
            let described: IMeasuredElement | null = null;

            if (given !== null) {
                const model = await given.getModel();
                const query = await given.getModelQuery();

                described = {
                    type: given.getType(),
                    route: labels.get(given.toRoute()) ?? given.toRoute(),
                    model: model === null ? null : `Blackcube\\Dcore\\${model.isEntityKind() === true ? 'Entities' : 'Models'}\\${model.constructor.name}`,
                    sql: (query?.createCommand().getRawSql() ?? '').replaceAll(TABLE_PREFIX, '').replace(`\`id\` = ${given.getId()}`, '`id` = <id>'),
                };
            }

            return described;
        };

        const contentEntity = async (model: Content): Promise<IElementModel> => await ContentEntity.query().andWhere({ id: model.getId() }).one() as IElementModel;
        const tagEntity = async (model: Tag): Promise<IElementModel> => await TagEntity.query().andWhere({ id: model.getId() }).one() as IElementModel;
        const given = {
            'from a content route': await elementOf(Element.createFromRoute(routes.about)),
            'from a tag route': await elementOf(Element.createFromRoute(routes['tag:news'])),
            'from a route, as a Model': await elementOf(Element.createFromRoute(routes.inactive, ModelKind.MODEL)),
            'from the route of an inactive content': await elementOf(Element.createFromRoute(routes.inactive)),
            'from a missing route': await elementOf(Element.createFromRoute(routes.missing)),
            'from an invalid route': await elementOf(Element.createFromRoute('invalid')),
            'from a content Model': await elementOf(Element.createFromModel(contents.about)),
            'from a tag Model': await elementOf(Element.createFromModel(tags.news)),
            'from a content Entity': await elementOf(Element.createFromModel(await contentEntity(contents.about))),
            'from a tag Entity': await elementOf(Element.createFromModel(await tagEntity(tags.news))),
            'from the slug of a content': await elementOf(await Element.createFromSlug(await Slug.query().andWhere({ id: contents.about.getSlugId() }).one() as Slug)),
            'from the Entity slug of a tag': await elementOf(await Element.createFromSlug(await SlugEntity.query().andWhere({ id: tags.news.getSlugId() }).one() as Slug)),
            'from the Entity slug of an inactive content': await elementOf(await Element.createFromSlug(await SlugEntity.query().andWhere({ id: contents.inactive.getSlugId() }).one() as Slug)),
        };

        expect(given).toEqual(measured.elements);
        expect(measured.mapped.map(({ route }) => ({ route, given: Element.mapFromRoute(route) }))).toEqual(measured.mapped);
        expect(measured.routed.map(({ elementType }) => ({ elementType, given: Element.mapToRoute(elementType) }))).toEqual(measured.routed);
    });

    it('gives the host of a hostname and the value of a parameter', async () => {
        const hosts: Record<string, { id: number | string; name: string } | null> = {};

        for (const [label, hostname] of [['known', 'www.example.com'], ['unknown', 'nowhere.example.com'], ['inactive', 'off.example.com'], ['empty', '']]) {
            const given = await HostHelper.findByHostname(hostname);

            hosts[label] = given === null ? null : { id: given.getId() === 1 ? 1 : 'other', name: given.getName() };
        }

        const parameters = await Dcore.scope(async () => {
            const given: IMeasure['parameters'] = [];

            for (const { domain, name, languageId } of measured.parameters) {
                given.push({ domain, name, languageId, given: await ParameterHelper.get(domain, name, languageId) });
            }

            connection.statements = [];
            await ParameterHelper.get('SITE', 'TITLE');

            return { given, statementsOnceRead: connection.statements.filter((statement) => isData(statement) === true).length };
        });

        expect(hosts).toEqual(measured.hosts);
        expect(parameters.given).toEqual(measured.parameters);
        expect(parameters.statementsOnceRead).toBe(0);
    });

    it('gives the descriptors of the handlers of elements and of error routes', async () => {
        const factory = new HandlerDescriptorFactory(new MeasuredRouteProvider());

        /**
         * A descriptor by what it gives; its data by the class of each item, and the name, the path or the route it
         * stands for.
         */
        const descriptorOf = async (descriptor: HandlerDescriptor | null): Promise<IMeasuredDescriptor | null> => {
            let described: IMeasuredDescriptor | null = null;

            if (descriptor !== null) {
                described = {
                    class: descriptor.getClass(),
                    mode: descriptor.getMode(),
                    method: descriptor.getMethod(),
                    expects: descriptor.getExpects(),
                    data: null,
                    error: null,
                };

                try {
                    described.data = (await descriptor.getData() as unknown[]).map((item) => {
                        let named: string;

                        if (item instanceof Element) {
                            named = labels.get(item.toRoute()) as string;
                        } else if (item instanceof Slug) {
                            named = item.getPath();
                        } else {
                            named = (item as Content).getName() as string;
                        }

                        return [(item as object).constructor.name, named];
                    });
                } catch (caught: unknown) {
                    const error = caught as Error;

                    // `\RuntimeException` in the PHP is an `Error` here.
                    described.error = { class: error.constructor.name === 'Error' ? 'RuntimeException' : error.constructor.name, message: error.message };
                }
            }

            return described;
        };

        const entity = async (model: Content): Promise<ContentEntity> => await ContentEntity.query().andWhere({ id: model.getId() }).one() as ContentEntity;
        const given = {
            'simple': await descriptorOf(factory.simple('SitemapHandler', 'construct')),
            'simple with data': await descriptorOf(factory.simple('RobotsHandler', 'invoke', ['Content|Tag'], () => [contents.about])),
            'content with a page handler': await descriptorOf(await factory.fromElement(await entity(contents.about))),
            'content without a slug': await descriptorOf(await factory.fromElement(await entity(contents.noSlug))),
            'content or tag': await descriptorOf(await factory.fromElement(await entity(contents.contact))),
            'tag': await descriptorOf(await factory.fromElement(await TagEntity.query().andWhere({ id: tags.news.getId() }).one() as TagEntity)),
            'content on a tag handler': await descriptorOf(await factory.fromElement(await entity(contents.wrong))),
            'handler without expects': await descriptorOf(await factory.fromElement(await entity(contents.bare))),
            'type without a handler': await descriptorOf(await factory.fromElement(await entity(contents.hiddenSlug))),
            'content without a type': await descriptorOf(await factory.fromElement(await entity(contents.redirect))),
            'handler the provider does not know': await descriptorOf(await factory.fromElement(await entity(contents.unknown))),
            'error handler by its route': await descriptorOf(await factory.fromElement(await entity(contents.errorFr))),
            'error in fr': await descriptorOf(await factory.fromError('error-404', 'fr')),
            'error in en': await descriptorOf(await factory.fromError('error-404', 'en')),
            'error in de': await descriptorOf(await factory.fromError('error-404', 'de')),
            'error of a type for tags': await descriptorOf(await factory.fromError('error-tag', 'fr')),
            'error of a type without an element': await descriptorOf(await factory.fromError('error-empty', 'fr')),
            'error of no type': await descriptorOf(await factory.fromError('error-nowhere', 'fr')),
        };

        expect(given).toEqual(measured.descriptors);
    });

    it('builds the data of a descriptor once', async () => {
        let built = 0;
        const descriptor = new HandlerDescriptorFactory(new MeasuredRouteProvider()).simple('MdHandler', 'construct', [], () => {
            built++;

            return { path: 'about' };
        });

        expect(await descriptor.getData()).toEqual({ path: 'about' });
        expect(await descriptor.getData()).toEqual({ path: 'about' });
        expect(built).toBe(1);
    });

    it('carries on the descriptor what the type says of the language', async () => {
        const factory = new HandlerDescriptorFactory(new MeasuredRouteProvider());
        const about = async (): Promise<ContentEntity> => await ContentEntity.query().andWhere({ id: contents.about.getId() }).one() as ContentEntity;
        const forced = await factory.fromElement(await about());

        const page = await Type.query().andWhere({ handler: 'page' }).one() as Type;

        page.setNoLanguage(true);
        await page.save();

        const left = await factory.fromElement(await about());

        expect(forced?.isNoLanguage()).toBe(false);
        expect(left?.isNoLanguage()).toBe(true);
        expect(factory.simple('SitemapHandler', 'construct').isNoLanguage()).toBe(false);
    });
});
