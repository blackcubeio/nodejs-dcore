/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { DOMParser } from '@xmldom/xmldom';
import { Host } from '../src/entities/index';
import { Content, Sitemap, Slug, Tag } from '../src/models/index';
import { SitemapService } from '../src/services/xeo/sitemap-service';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, type IMeasuredSeo, useSeoFiles } from './support/seo-site';

/**
 * `Models/SitemapHandlerCest` of blackcube/dcore, case for case, on a real database; then the site of the measure
 * (`php-seo.json`), whose sitemap.xml is the one the PHP gave, for each raw sitemap its GlobalXeo was given.
 */
dbDescribe('SitemapHandlerCest', () => {
    useDcoreTables();

    const files = useSeoFiles();
    const sitemapService = new SitemapService();

    const wildcardHost = async (): Promise<Host> => await Host.query().andWhere({ id: 1 }).one() as Host;

    const createWithSlug = async <TElement extends Content | Tag>(element: TElement, path: string, name: string): Promise<TElement> => {
        const slug = new Slug();

        slug.setHostId(1);
        slug.setPath(path);
        slug.setActive(true);
        await slug.save();

        const sitemap = new Sitemap();

        sitemap.setSlugId(slug.getId() as number);
        sitemap.setActive(true);
        await sitemap.save();

        element.setName(name);
        element.setSlugId(slug.getId());
        element.setActive(true);
        await element.save();

        return element;
    };

    it('testEmptyReturnsNull', async () => {
        const result = await sitemapService.generate(await wildcardHost(), 'localhost', 'https');

        expect(result).toBeNull();
    });

    it('testContentAppearsInSitemap', async () => {
        await createWithSlug(new Content(), 'mon-article', 'Mon Article');

        const result = await sitemapService.generate(await wildcardHost(), 'localhost', 'https');

        expect(result).not.toBeNull();
        expect(result).toContain('<urlset');
        expect(result).toContain('mon-article');
        expect(result).toContain('<loc>');
    });

    it('testTagAppearsInSitemap', async () => {
        await createWithSlug(new Tag(), 'my-category', 'My Category');

        const result = await sitemapService.generate(await wildcardHost(), 'localhost', 'https');

        expect(result).not.toBeNull();
        expect(result).toContain('my-category');
    });

    it('testInactiveContentAbsentFromSitemap', async () => {
        const slug = new Slug();

        slug.setHostId(1);
        slug.setPath('inactive-page');
        slug.setActive(true);
        await slug.save();

        const content = new Content();

        content.setName('Inactive');
        content.setSlugId(slug.getId());
        content.setActive(false);
        await content.save();

        const result = await sitemapService.generate(await wildcardHost(), 'localhost', 'https');

        if (result !== null) {
            expect(result).not.toContain('inactive-page');
        } else {
            expect(result).toBeNull();
        }
    });

    it('testValidXmlStructure', async () => {
        await createWithSlug(new Content(), 'page-a', 'Page A');
        await createWithSlug(new Content(), 'page-b', 'Page B');

        const result = await sitemapService.generate(await wildcardHost(), 'localhost', 'https');

        expect(result).not.toBeNull();

        const signalled: string[] = [];
        const xml = new DOMParser({ onError: (_level, message) => signalled.push(message) }).parseFromString(result as string, 'text/xml');

        expect(signalled).toEqual([]);
        expect(xml.getElementsByTagName('url').length).toBeGreaterThanOrEqual(2);
    });

    it('gives the sitemap.xml the PHP gives, for each raw sitemap', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');
        const site = await buildSeoSite(files, measured);
        const exampleHost = await Host.query().andWhere({ id: site.exampleHostId }).one() as Host;
        const given: Record<string, string | null> = {};

        given.cms = await sitemapService.generate(await wildcardHost(), 'www.site.test', 'https');
        given.example = await sitemapService.generate(exampleHost, 'www.site.test', 'http');

        for (const [name, rawSitemap] of Object.entries(measured.rawSitemaps)) {
            properties(site.sitemapXeo).rawData = rawSitemap;
            await site.sitemapXeo.save();
            given[name] = await sitemapService.generate(await wildcardHost(), 'www.site.test', 'https');
        }

        expect(Object.keys(given)).toEqual(Object.keys(measured.sitemap));
        expect(Object.keys(measured.rawSitemaps)).toHaveLength(11);

        for (const name of Object.keys(measured.sitemap)) {
            expect([name, given[name]]).toEqual([name, measured.sitemap[name]]);
        }
    });
});
