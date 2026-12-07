/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Dcore } from '../src/dcore';
import { ElasticSchema, GlobalXeo, Slug, Xeo } from '../src/models/index';
import { JsonLdBuilder } from '../src/services/json-ld-builder';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, cachedFiles, type IMeasuredSeo, useSeoFiles } from './support/seo-site';

/**
 * `Models/JsonLdBuilderCest` of blackcube/dcore, case for case, on a real database; then the site of the measure
 * (`php-seo.json`), whose slugs give the JSON-LD the PHP gave.
 */
dbDescribe('JsonLdBuilderCest', () => {
    useDcoreTables();

    const files = useSeoFiles();

    const createGlobalXeo = async (kind: string, organizationType: string | null): Promise<void> => {
        const schema = await ElasticSchema.query().andWhere({ name: kind }).one() as ElasticSchema;
        const globalXeo = new GlobalXeo();

        await globalXeo.readTableSchema();
        globalXeo.setHostId(1);
        globalXeo.setName('Blackcube');
        globalXeo.setKind(kind);
        properties(globalXeo).elasticSchemaId = schema.getId();
        globalXeo.setActive(true);
        if (organizationType !== null) {
            properties(globalXeo).organizationType = organizationType;
        }
        await globalXeo.save();
    };

    const createSlug = async (): Promise<Slug> => {
        const slug = new Slug();

        slug.setPath('/jsonld-test');
        await slug.save();

        return slug;
    };

    const createActiveXeo = async (slugId: number): Promise<void> => {
        const xeo = new Xeo();

        xeo.setSlugId(slugId);
        xeo.setTitle('JSON-LD');
        xeo.setActive(true);
        await xeo.save();
    };

    it('testOrganizationAndWebSiteCarryNameAndUrl', async () => {
        await createGlobalXeo('Organization', 'Organization');
        await createGlobalXeo('WebSite', null);

        const slug = await createSlug();

        await createActiveXeo(slug.getId() as number);

        const jsonLds = await new JsonLdBuilder().build(slug.getId() as number, 'example.test') as Array<{ '@graph': Array<Record<string, unknown>> }>;

        expect(jsonLds).not.toHaveLength(0);

        let organization: Record<string, unknown> | null = null;
        let webSite: Record<string, unknown> | null = null;

        for (const node of jsonLds[0]['@graph']) {
            if (node['@type'] === 'Organization') {
                organization = node;
            }
            if (node['@type'] === 'WebSite') {
                webSite = node;
            }
        }

        expect(organization).not.toBeNull();
        expect((organization as Record<string, unknown>).name).toBe('Blackcube');
        expect((organization as Record<string, unknown>).url).toBe('https://example.test');
        expect(webSite).not.toBeNull();
        expect((webSite as Record<string, unknown>).name).toBe('Blackcube');
        expect((webSite as Record<string, unknown>).url).toBe('https://example.test');
    });

    it('gives for each slug the JSON-LD the PHP gives, member after member', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');
        const site = await buildSeoSite(files, measured);
        const builder = new JsonLdBuilder();
        const given: Record<string, string> = {};
        const expected: Record<string, string> = {};

        await Dcore.scope(async () => {
            for (const [name, slug] of Object.entries(site.slugs)) {
                given[name] = JSON.stringify(await builder.build(slug.getId() as number, 'request.test'));
            }
            given.missing = JSON.stringify(await builder.build(999999999, 'request.test'));
        });

        // The PHP wrote its JSON with escaped slashes and escaped characters: both are read, and written again here.
        for (const [name, jsonLd] of Object.entries(measured.jsonLd)) {
            expected[name] = JSON.stringify(JSON.parse(jsonLd));
        }

        expect(Object.keys(given)).toEqual(Object.keys(measured.jsonLd));
        expect(given).toEqual(expected);

        // The pictures of the graph are files of the cache, under the names the PHP gave them.
        const pictures = new Set<string>();

        for (const jsonLd of Object.values(expected)) {
            for (const match of jsonLd.matchAll(/\/cache\/([^"]+)/g)) {
                pictures.add(match[1]);
            }
        }

        expect(pictures.size).toBe(4);
        expect(await cachedFiles(files)).toEqual([...pictures].sort());
    });
});
