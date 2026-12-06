/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPhpTruthy, phpTrim } from '@blackcube/php-js-toolkit';
import { SortDirection } from '@blackcube/query';
import { Dcore } from '../dcore';
import { Content, GlobalXeo, Host, Slug } from '../entities/index';
import { JsonLdKind } from '../enums/json-ld-kind.enums';
import { ContentHelper } from '../helpers/content-helper';
import type { IJsonLdBuilder } from '../interfaces/json-ld.interfaces';
import type { BaseAuthor } from '../models/base-author';
import type { BaseElasticSchema } from '../models/base-elastic-schema';
import type { BaseGlobalXeo } from '../models/base-global-xeo';
import type { BaseHost } from '../models/base-host';
import type { BaseSlug } from '../models/base-slug';
import type { BaseXeo } from '../models/base-xeo';
import type { BaseXeoBloc } from '../models/base-xeo-bloc';
import type { Bloc } from '../models/index';

type IJsonLdNode = Record<string, unknown>;

type IElasticValues = Record<string, unknown>;

/**
 * The global Xeo entries, by kind then by host.
 */
type IGlobalXeos = Map<string, Map<number, BaseGlobalXeo>>;

/**
 * Builds the JSON-LD blocks of a slug from its Xeo blocs and the global Xeo data of its host
 * (`Blackcube\Dcore\Services\JsonLdBuilder`).
 *
 * The global Xeo entries are read once for an HTTP request — once for the scope opened by `Dcore.scope()`: the PHP
 * keeps them in a static property. Outside any scope they are read at each build.
 */
export class JsonLdBuilder implements IJsonLdBuilder {
    /** The key the global Xeo entries are kept under, in the memory of a scope. */
    static readonly MEMORY_KEY = 'dcore.globalXeos';

    /**
     * The base URL of the host is given from one method to the next: the PHP keeps it in a property of the builder,
     * which serves one HTTP request; here one builder serves several at the same time.
     */
    async build(slugId: number, host: string): Promise<IJsonLdNode[]> {
        let jsonLds: IJsonLdNode[] = [];
        const slug = await Slug.query().andWhere({ id: slugId }).one() as BaseSlug | null;
        const xeoModel = (await slug?.getXeoQuery().one() ?? null) as BaseXeo | null;

        if (slug !== null && xeoModel !== null && xeoModel.isActive() === true) {
            const hostId = slug.getHostId();
            let hostModel: BaseHost | null = null;
            let baseUrl: string;

            if (hostId > 1) {
                hostModel = await Host.query().andWhere({ id: hostId }).one() as BaseHost | null;
                baseUrl = `https://${hostModel?.getName() ?? host}`;
            } else {
                baseUrl = `https://${host}`;
            }

            const element = await slug.getElement();
            const language = element instanceof Content ? element.getLanguageId() : null;

            const globalXeos = await this.readGlobalXeos();
            const organization = this.getGlobalXeo(globalXeos, JsonLdKind.ORGANIZATION, hostId);
            const orgData = organization?.getElasticValues() ?? null;
            const orgName = organization?.getName() ?? null;
            const webSite = this.getGlobalXeo(globalXeos, JsonLdKind.WEB_SITE, hostId);
            const webSiteData = webSite?.getElasticValues() ?? null;
            const webSiteName = webSite?.getName() ?? null;

            const xeoBlocs = await this.readXeoBlocs(xeoModel);

            const graph: IJsonLdNode[] = [];

            if (orgData !== null) {
                graph.push(await this.buildOrganization(baseUrl, orgData, orgName));
            }

            if (webSiteData !== null) {
                graph.push(this.buildWebSite(baseUrl, webSiteData, webSiteName, hostModel, language));
            }

            const authors: BaseAuthor[] = [];

            if (element !== null) {
                const authorsQuery = (element as unknown as Content).getAuthorsQuery();

                for await (const author of authorsQuery.each()) {
                    authors.push(author as BaseAuthor);
                }
            }

            const heroData = (xeoBlocs.get('Hero') ?? [])[0] ?? null;

            graph.push(await this.buildType(baseUrl, heroData, xeoModel, webSiteData, language, authors));

            const faqBlocs = xeoBlocs.get('FAQ') ?? [];

            if (faqBlocs.length > 0) {
                graph.push(this.buildFaq(faqBlocs));
            }

            for (const bloc of xeoBlocs.get('Image') ?? []) {
                graph.push(await this.buildImage(baseUrl, bloc));
            }

            for (const bloc of xeoBlocs.get('Video') ?? []) {
                graph.push(this.buildVideo(bloc));
            }

            if (graph.length > 0) {
                jsonLds = [{
                    '@context': 'https://schema.org',
                    '@graph': graph,
                }];
            }
        }

        return jsonLds;
    }

    protected async buildAuthor(baseUrl: string, author: BaseAuthor): Promise<IJsonLdNode | null> {
        let person: IJsonLdNode | null = null;
        const name = phpTrim(`${author.getFirstname()} ${author.getLastname()}`);

        if (name !== '') {
            person = {
                '@type': 'Person',
                name,
            };

            if (isPhpTruthy(author.getJobTitle()) === true) {
                person.jobTitle = author.getJobTitle();
            }
            if (isPhpTruthy(author.getWorksFor()) === true) {
                person.worksFor = {
                    '@type': 'Organization',
                    name: author.getWorksFor(),
                };
            }
            if (isPhpTruthy(author.getKnowsAbout()) === true) {
                const items = this.extractLines(author.getKnowsAbout() as string);

                if (items.length > 0) {
                    person.knowsAbout = items;
                }
            }
            if (isPhpTruthy(author.getUrl()) === true) {
                person.url = author.getUrl();
            }

            const image = await this.imageUrl(baseUrl, author.getImage(), 96);

            if (image !== null) {
                person.image = image;
            }

            const sameAs = author.getSameAs();

            if (sameAs !== null) {
                const urls = this.extractLines(sameAs);

                if (urls.length > 0) {
                    person.sameAs = urls;
                }
            }
        }

        return person;
    }

    protected buildFaq(faqBlocs: IElasticValues[]): IJsonLdNode {
        const questions: IJsonLdNode[] = [];

        for (const faq of faqBlocs) {
            if (isPhpTruthy(faq.name) === true) {
                const question: IJsonLdNode = {
                    '@type': 'Question',
                    name: ContentHelper.cleanTitle(faq.name as string),
                };

                if (isPhpTruthy(faq.acceptedAnswer) === true) {
                    question.acceptedAnswer = {
                        '@type': 'Answer',
                        text: ContentHelper.cleanTitle(faq.acceptedAnswer as string),
                    };
                }

                questions.push(question);
            }
        }

        return {
            '@type': 'FAQPage',
            mainEntity: questions,
        };
    }

    protected async buildImage(baseUrl: string, data: IElasticValues): Promise<IJsonLdNode> {
        const img: IJsonLdNode = {
            '@type': 'ImageObject',
        };

        if (isPhpTruthy(data.name) === true) {
            img.name = ContentHelper.cleanTitle(data.name as string);
        }
        if (isPhpTruthy(data.caption) === true) {
            img.caption = ContentHelper.cleanTitle(data.caption as string);
        }

        const contentUrl = await this.imageUrl(baseUrl, (data.contentUrl ?? null) as string | null);

        if (contentUrl !== null) {
            img.contentUrl = contentUrl;
        }

        return img;
    }

    protected async buildOrganization(baseUrl: string, data: IElasticValues, name: string | null): Promise<IJsonLdNode> {
        const org: IJsonLdNode = {
            '@type': data.organizationType ?? 'Organization',
        };

        if (isPhpTruthy(name) === true) {
            org.name = name;
        }
        org.url = baseUrl;

        const logo = await this.imageUrl(baseUrl, (data.logo ?? null) as string | null);

        if (logo !== null) {
            org.logo = logo;
        }
        if (isPhpTruthy(data.email) === true) {
            org.email = data.email;
        }
        if (isPhpTruthy(data.telephone) === true) {
            org.telephone = data.telephone;
        }

        const address: IJsonLdNode = {};
        const addressFields = [
            'streetAddress',
            'postalCode',
            'addressLocality',
            'addressRegion',
            'addressCountry',
        ];

        for (const addressField of addressFields) {
            if (isPhpTruthy(data[addressField]) === true) {
                address[addressField] = data[addressField];
            }
        }
        if (Object.keys(address).length > 0) {
            org.address = { '@type': 'PostalAddress', ...address };
        }

        if (isPhpTruthy(data.vatID) === true) {
            org.vatID = data.vatID;
        }
        if (isPhpTruthy(data.iso6523Code) === true) {
            org.iso6523Code = data.iso6523Code;
        }

        if (isPhpTruthy(data.sameAs) === true) {
            const urls = this.extractLines(data.sameAs as string);

            if (urls.length > 0) {
                org.sameAs = urls;
            }
        }

        if (isPhpTruthy(data.contactType) === true) {
            const contact: IJsonLdNode = {
                '@type': 'ContactPoint',
                contactType: data.contactType,
            };

            if (isPhpTruthy(data.telephone) === true) {
                contact.telephone = data.telephone;
            }
            if (isPhpTruthy(data.email) === true) {
                contact.email = data.email;
            }
            org.contactPoint = contact;
        }

        if (isPhpTruthy(data.foundingDate) === true) {
            org.foundingDate = data.foundingDate;
        }
        if (isPhpTruthy(data.numberOfEmployees) === true) {
            org.numberOfEmployees = {
                '@type': 'QuantitativeValue',
                value: data.numberOfEmployees,
            };
        }

        return org;
    }

    protected async buildType(
        baseUrl: string,
        heroData: IElasticValues | null,
        xeoModel: BaseXeo,
        webSiteData: IElasticValues | null,
        language: string | null,
        authors: BaseAuthor[] = [],
    ): Promise<IJsonLdNode> {
        const type: IJsonLdNode = {
            '@type': xeoModel.getJsonldType(),
        };

        const name = (heroData?.title ?? heroData?.name ?? xeoModel.getTitle()) as string | null;

        if (isPhpTruthy(name) === true) {
            type.name = ContentHelper.cleanTitle(name as string);
        }

        const headline = (heroData?.overline ?? name) as string | null;

        if (isPhpTruthy(headline) === true) {
            type.headline = ContentHelper.cleanTitle(headline as string);
        }

        const description = (heroData?.description ?? xeoModel.getDescription()) as string | null;

        if (isPhpTruthy(description) === true) {
            type.description = ContentHelper.cleanTitle(description as string);
        }

        const image = await this.imageUrl(baseUrl, (heroData?.image ?? xeoModel.getImage()) as string | null, 1200);

        if (image !== null) {
            type.image = image;
        }

        const inLanguage = language ?? webSiteData?.inLanguage ?? null;

        if (isPhpTruthy(inLanguage) === true) {
            type.inLanguage = inLanguage;
        }

        const authorNodes: IJsonLdNode[] = [];

        for (const author of authors) {
            const authorNode = await this.buildAuthor(baseUrl, author);

            if (authorNode !== null) {
                authorNodes.push(authorNode);
            }
        }
        if (authorNodes.length === 1) {
            type.author = authorNodes[0];
        } else if (authorNodes.length > 1) {
            type.author = authorNodes;
        }

        if (xeoModel.isSpeakable() === true) {
            type.speakable = {
                '@type': 'SpeakableSpecification',
                cssSelector: [
                    'article',
                    'h1',
                    'h2',
                ],
            };
        }

        const keywordLines = xeoModel.getKeywords();

        if (keywordLines !== null) {
            const keywords = this.extractLines(keywordLines);

            if (keywords.length > 0) {
                type.keywords = keywords;
            }
        }

        type.isAccessibleForFree = xeoModel.isAccessibleForFree();

        return type;
    }

    protected buildVideo(data: IElasticValues): IJsonLdNode {
        const vid: IJsonLdNode = {
            '@type': 'VideoObject',
        };

        if (isPhpTruthy(data.name) === true) {
            vid.name = ContentHelper.cleanTitle(data.name as string);
        }
        if (isPhpTruthy(data.description) === true) {
            vid.description = ContentHelper.cleanTitle(data.description as string);
        }
        if (isPhpTruthy(data.contentUrl) === true) {
            vid.contentUrl = data.contentUrl;
        }

        return vid;
    }

    /**
     * The name of the site is the label of the WebSite entry, nowhere else;
     * its url is the base URL of the host.
     */
    protected buildWebSite(baseUrl: string, data: IElasticValues, name: string | null, hostModel: BaseHost | null, language: string | null): IJsonLdNode {
        const ws: IJsonLdNode = {
            '@type': 'WebSite',
        };

        if (isPhpTruthy(name) === true) {
            ws.name = name;
        }
        ws.url = baseUrl;

        if (hostModel !== null) {
            if (hostModel.getSiteAlternateName() !== null) {
                ws.alternateName = hostModel.getSiteAlternateName();
            }
            if (hostModel.getSiteDescription() !== null) {
                ws.description = hostModel.getSiteDescription();
            }
        }

        const inLanguage = data.inLanguage ?? language;

        if (isPhpTruthy(inLanguage) === true) {
            ws.inLanguage = inLanguage;
        }

        if (isPhpTruthy(data.hasSearchAction) === true && isPhpTruthy(data.searchTarget) === true) {
            ws.potentialAction = {
                '@type': 'SearchAction',
                target: {
                    '@type': 'EntryPoint',
                    urlTemplate: data.searchTarget,
                },
                'query-input': 'required name=search_term_string',
            };
        }

        return ws;
    }

    /**
     * Non-empty trimmed lines of a multi-line value, as a list.
     */
    protected extractLines(value: string): string[] {
        const lines: string[] = [];

        for (const line of value.split('\n')) {
            const trimmed = phpTrim(line);

            if (isPhpTruthy(trimmed) === true) {
                lines.push(trimmed);
            }
        }

        return lines;
    }

    /**
     * GlobalXeo entry of a kind for the host, with fallback to hostId=1.
     */
    protected getGlobalXeo(globalXeos: IGlobalXeos, kind: JsonLdKind, hostId: number): BaseGlobalXeo | null {
        const hosts = globalXeos.get(kind) ?? null;

        return hosts?.get(hostId) ?? hosts?.get(1) ?? null;
    }

    protected async imageUrl(baseUrl: string, path: string | null, width: number | null = null): Promise<string | null> {
        let imageUrl: string | null = null;

        if (path !== null && path !== '') {
            let file = Dcore.cacheFile().from(path);

            if (width !== null) {
                file = file.scale(width);
            }

            const url = await file.getUrl();

            if (url !== '') {
                if (url.startsWith('/') === true) {
                    imageUrl = `${baseUrl}${url}`;
                } else {
                    imageUrl = url;
                }
            }
        }

        return imageUrl;
    }

    /**
     * The global Xeo entries, by kind then by host: the ones of the scope, read when it has none yet.
     */
    protected async readGlobalXeos(): Promise<IGlobalXeos> {
        const memory = Dcore.memory();
        let globalXeos = (memory?.get(JsonLdBuilder.MEMORY_KEY) ?? null) as IGlobalXeos | null;

        if (globalXeos === null) {
            globalXeos = new Map<string, Map<number, BaseGlobalXeo>>();

            const globalXeosQuery = GlobalXeo.query();

            for await (const globalXeo of globalXeosQuery.each()) {
                const entry = globalXeo as unknown as BaseGlobalXeo;
                const hosts = globalXeos.get(entry.getKind()) ?? new Map<number, BaseGlobalXeo>();

                hosts.set(entry.getHostId(), entry);
                globalXeos.set(entry.getKind(), hosts);
            }

            memory?.set(JsonLdBuilder.MEMORY_KEY, globalXeos);
        }

        return globalXeos;
    }

    /**
     * The Xeo blocs grouped by schema name: schema name => [elastic values, ...]. A bloc that is not active, or
     * whose schema is gone, is left out.
     */
    protected async readXeoBlocs(xeoModel: BaseXeo): Promise<Map<string, IElasticValues[]>> {
        const grouped = new Map<string, IElasticValues[]>();
        const xeoBlocsQuery = xeoModel.getXeoBlocsQuery().orderBy({ order: SortDirection.ASC });

        for await (const xeoBlocPivot of xeoBlocsQuery.each()) {
            const bloc = await (xeoBlocPivot as BaseXeoBloc).getBlocQuery().one() as Bloc | null;
            const schema = bloc !== null && bloc.isActive() === true
                ? await bloc.getElasticSchemaQuery().one() as BaseElasticSchema | null
                : null;

            if (bloc !== null && schema !== null) {
                const values = grouped.get(schema.getName()) ?? [];

                values.push(bloc.getElasticValues());
                grouped.set(schema.getName(), values);
            }
        }

        return grouped;
    }
}
