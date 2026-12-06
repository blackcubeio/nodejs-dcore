/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Dcore } from '../src/dcore';
import { ElasticMdService } from '../src/services/elastic-md-service';
import { LlmsService } from '../src/services/xeo/llms-service';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, type IMeasuredSeo, useSeoFiles } from './support/seo-site';

/**
 * LlmsService has no Cest: the site of the measure (`php-seo.json`) is written on a real database, and gives the
 * llms.txt and the llms-full.txt the PHP gave, byte for byte, for each language asked.
 */
dbDescribe('LlmsService', () => {
    useDcoreTables();

    const files = useSeoFiles();

    const LANGUAGES: Array<[string, string | null]> = [['none', null], ['fr', 'fr'], ['en', 'en'], ['de', 'de']];

    it('gives null without a root', async () => {
        const llms = new LlmsService(new ElasticMdService());

        expect(await llms.generate('https', 'www.site.test')).toBeNull();
        expect(await llms.generateFull('https', 'www.site.test', 'fr')).toBeNull();
    });

    it('gives the llms.txt and the llms-full.txt the PHP gives', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');

        await buildSeoSite(files, measured);

        const llms = new LlmsService(new ElasticMdService());
        const given: Record<string, string | null> = {};
        const givenFull: Record<string, string | null> = {};

        await Dcore.scope(async () => {
            for (const [name, languageId] of LANGUAGES) {
                given[name] = await llms.generate('https', 'www.site.test', languageId);
                givenFull[name] = await llms.generateFull('https', 'www.site.test', languageId);
            }
        });

        expect(Object.keys(given)).toEqual(Object.keys(measured.llms));

        for (const name of Object.keys(measured.llms)) {
            expect([name, given[name]]).toEqual([name, measured.llms[name]]);
            expect([name, givenFull[name]]).toEqual([name, measured.llmsFull[name]]);
        }
    });
});
