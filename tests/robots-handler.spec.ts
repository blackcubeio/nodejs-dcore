/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Host } from '../src/entities/index';
import { ElasticSchema, GlobalXeo } from '../src/models/index';
import { RobotsService } from '../src/services/xeo/robots-service';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, type IMeasuredSeo, useSeoFiles } from './support/seo-site';

const ROBOTS_CONTENT = 'User-agent: *\nDisallow: /admin\nDisallow: /api\nSitemap: https://localhost/sitemap.xml';

/**
 * `Models/RobotsHandlerCest` of blackcube/dcore, case for case, on a real database; then the site of the measure
 * (`php-seo.json`), whose hosts give the robots.txt the PHP gave.
 */
dbDescribe('RobotsHandlerCest', () => {
    useDcoreTables();

    const files = useSeoFiles();
    const robotsService = new RobotsService();

    const wildcardHost = async (): Promise<Host> => await Host.query().andWhere({ id: 1 }).one() as Host;

    const createRobotsGlobalXeo = async (active: boolean): Promise<void> => {
        const schema = await ElasticSchema.query().andWhere({ name: 'RawData' }).one() as ElasticSchema;

        await new GlobalXeo().readTableSchema();

        let globalXeo = await GlobalXeo.query().andWhere({ hostId: 1, name: 'Robots' }).one() as GlobalXeo | null;

        if (globalXeo === null) {
            globalXeo = new GlobalXeo();
            globalXeo.setHostId(1);
            globalXeo.setName('Robots');
            globalXeo.setKind('Robots');
            properties(globalXeo).elasticSchemaId = schema.getId();
        }

        globalXeo.setActive(active);
        properties(globalXeo).rawData = ROBOTS_CONTENT;
        await globalXeo.save();
    };

    it('testNoGlobalXeoReturnsNull', async () => {
        const result = await robotsService.generate(await wildcardHost());

        expect(result).toBeNull();
    });

    it('testInactiveGlobalXeoReturnsNull', async () => {
        await createRobotsGlobalXeo(false);

        const result = await robotsService.generate(await wildcardHost());

        expect(result).toBeNull();
    });

    it('testActiveGlobalXeoReturnsContent', async () => {
        await createRobotsGlobalXeo(true);

        const result = await robotsService.generate(await wildcardHost());

        expect(result).not.toBeNull();
        expect(typeof result).toBe('string');
    });

    it('testBodyContainsDirectives', async () => {
        await createRobotsGlobalXeo(true);

        const result = await robotsService.generate(await wildcardHost());

        expect(result).not.toBeNull();
        expect(result).toContain('User-agent:');
        expect(result).toContain('Disallow: /admin');
        expect(result).toContain('Disallow: /api');
        expect(result).toContain('Sitemap:');
    });

    it('gives for each host the robots.txt the PHP gives', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');
        const site = await buildSeoSite(files, measured);
        const exampleHost = await Host.query().andWhere({ id: site.exampleHostId }).one() as Host;

        expect({
            wildcard: await robotsService.generate(await wildcardHost()),
            example: await robotsService.generate(exampleHost),
        }).toEqual(measured.robots);
    });
});
