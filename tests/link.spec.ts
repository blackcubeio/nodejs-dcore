/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Content, Host, Language, Slug } from '../src/models/index';
import { Link } from '../src/models/link';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave for a link: its href, whether it holds a template, its relations and its attributes.
 */
interface IMeasuredLink {
    href: string;
    templated: boolean;
    rels: string[];
    attributes: Record<string, unknown>;
}

/**
 * What the PHP gave (`php-link.json`): 19 links, and the link of 7 slugs filled from a row.
 */
interface IMeasure {
    links: Record<string, IMeasuredLink>;
    slugs: Record<string, { row: Record<string, unknown>; link: IMeasuredLink }>;
}

function described(link: Link): IMeasuredLink {
    return { href: link.getHref(), templated: link.isTemplated(), rels: link.getRels(), attributes: link.getAttributes() };
}

const BASE = new Link('canonical', '//{host}/about/team');

/**
 * The links of the measure, by name: each built as the PHP built it.
 */
const LINKS: Record<string, () => Link> = {
    'empty': () => new Link(),
    'path behind the host': () => new Link('', '//{host}/about/team'),
    'with a relation': () => BASE,
    'relation zero': () => new Link('0', '/a'),
    'absolute': () => new Link('', 'https://www.blackcube.io/new'),
    'host given': () => BASE.withTemplate('host', 'www.example.com'),
    'unknown template': () => BASE.withTemplate('lang', 'fr'),
    'other template': () => new Link('', '//{host}/{lang}/a').withTemplate('lang', 'fr'),
    'both templates': () => new Link('', '//{host}/{lang}/a').withTemplate('lang', 'fr').withTemplate('host', 'h'),
    'same token twice': () => new Link('', '/{lang}/{lang}').withTemplate('lang', 'fr'),
    'closing brace alone': () => new Link('', '/a}b'),
    'href replaced': () => BASE.withHref('/other'),
    'relations added': () => BASE.withRel('alternate').withRel('canonical').withRel('next'),
    'relation removed': () => BASE.withRel('alternate').withoutRel('canonical'),
    'unknown relation removed': () => BASE.withoutRel('next'),
    'attributes': () => BASE.withAttribute('hreflang', 'fr').withAttribute('title', 'Team').withAttribute('templated', true),
    'attribute replaced': () => BASE.withAttribute('hreflang', 'fr').withAttribute('hreflang', 'en'),
    'attribute removed': () => BASE.withAttribute('hreflang', 'fr').withAttribute('title', 'Team').withoutAttribute('hreflang'),
    'the first one, after all': () => BASE,
};

describe('Link', () => {
    it('gives for each link what the PHP gives, and leaves the link it is made from as it was', async () => {
        const measure = await fixture<IMeasure>('php-link.json');
        const given = Object.fromEntries(Object.entries(LINKS).map(([name, built]) => [name, described(built())]));

        expect(Object.keys(measure.links)).toHaveLength(19);
        expect(given).toEqual(measure.links);
    });
});

dbDescribe('the link of a slug', () => {
    useDcoreTables();

    it('gives for each slug the link the PHP gives', async () => {
        const measure = await fixture<IMeasure>('php-link.json');
        const given: Record<string, IMeasuredLink> = {};
        const expected: Record<string, IMeasuredLink> = {};

        await new Slug().readTableSchema();

        for (const [name, measured] of Object.entries(measure.slugs)) {
            const slug = new Slug();

            slug.populateRecord(measured.row);
            given[name] = described(await slug.getLink());
            expected[name] = measured.link;
        }

        expect(Object.keys(measure.slugs)).toHaveLength(7);
        expect(given).toEqual(expected);
    });
});

/**
 * What the PHP gave (`php-content.json`) for the link of three contents: without a slug, with a slug served
 * everywhere, with a slug served on one host.
 */
interface IContentMeasure {
    links: Record<string, IMeasuredLink | null>;
}

/**
 * `LinkTrait` of blackcube/dcore on real rows: the link of a content is the one of its slug, with the language of
 * the content as `hrefLang`.
 */
dbDescribe('the link of a content', () => {
    useDcoreTables();

    const createLanguage = async (): Promise<Language> => {
        let language = await Language.query().andWhere({ id: 'fr' }).one() as Language | null;

        if (language === null) {
            language = new Language();
            language.setId('fr');
            language.setName('Français');
            language.setActive(true);
            language.setMain(true);
            await language.save();
        }

        return language;
    };

    const createSlug = async (path: string, hostId: number): Promise<Slug> => {
        const slug = new Slug();

        slug.setHostId(hostId);
        slug.setPath(path);
        await slug.save();

        return slug;
    };

    const createContent = async (name: string, language: Language, slug: Slug | null): Promise<Content> => {
        const content = new Content();

        content.setName(name);
        content.setLanguageId(language.getId());
        content.setSlugId(slug === null ? null : slug.getId());
        await content.save();

        return content;
    };

    it('gives for each content the link the PHP gives', async () => {
        const measure = await fixture<IContentMeasure>('php-content.json');
        const language = await createLanguage();
        const host = new Host();

        host.setName('www.example.com');
        host.setActive(true);
        await host.save();

        const withoutSlug = await createContent('No slug', language, null);
        const everywhere = await createContent('Everywhere', language, await createSlug('/about/team', 1));
        const onHost = await createContent('On a host', language, await createSlug('/contact', host.getId() as number));
        const given: Record<string, IMeasuredLink | null> = {};

        for (const [name, content] of Object.entries({ 'without a slug': withoutSlug, 'everywhere': everywhere, 'on a host': onHost })) {
            const link = await content.getLink();

            given[name] = link === null ? null : described(link);
        }

        expect(Object.keys(measure.links)).toHaveLength(3);
        expect(given).toEqual(measure.links);
    });
});
