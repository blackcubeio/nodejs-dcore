/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Dcore } from '../src/dcore';
import { Host } from '../src/entities/index';
import { ElasticMdService } from '../src/services/elastic-md-service';
import { MdService } from '../src/services/xeo/md-service';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, cachedFiles, type IMeasuredSeo, useSeoFiles } from './support/seo-site';

/**
 * ElasticMdService and MdService have no Cest: the site of the measure (`php-seo.json`) is written on a real
 * database, and its pages give the markdown the PHP gave, byte for byte.
 */
dbDescribe('ElasticMdService', () => {
    useDcoreTables();

    const files = useSeoFiles();

    const PATHS: Record<string, string> = {
        '/': 'home',
        '/a-propos': 'about',
        about: 'aboutEn',
        '/about': 'slashed',
        '/contact': 'contactOnWildcard',
        '/inactive': 'inactive',
        '/slug-off': 'slugOff',
        '/missing': 'missing',
        '/bare': 'bare',
        '/tags/news': 'news',
    };

    it('gives for each page the markdown the PHP gives', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');
        const site = await buildSeoSite(files, measured);
        const elasticMd = new ElasticMdService();
        const md = new MdService(elasticMd);
        const wildcard = await Host.query().andWhere({ id: 1 }).one() as Host;
        const exampleHost = await Host.query().andWhere({ id: site.exampleHostId }).one() as Host;
        const given: Record<string, string | null> = {};

        await Dcore.scope(async () => {
            for (const [path, name] of Object.entries(PATHS)) {
                given[name] = await md.generate(wildcard, 'www.site.test', path, 'https');
            }
            given.contact = await md.generate(exampleHost, 'www.example.com', '/contact', 'http');
            given.model = await elasticMd.renderMarkdown(site.contents.home, 'http', 'localhost:8080');
        });

        expect(Object.keys(given)).toEqual(Object.keys(measured.markdown));

        for (const name of Object.keys(measured.markdown)) {
            expect([name, given[name]]).toEqual([name, measured.markdown[name]]);
        }

        // The pictures of the pages are files of the cache, under the names the PHP gave them.
        const pictures = new Set<string>();

        for (const markdown of Object.values(measured.markdown)) {
            for (const match of (markdown ?? '').matchAll(/\/cache\/([^)]+)/g)) {
                pictures.add(match[1]);
            }
        }

        expect(pictures.size).toBe(3);
        expect(await cachedFiles(files)).toEqual([...pictures].sort());
    });
});
