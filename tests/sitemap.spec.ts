/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Sitemap, Slug } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/SitemapCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('SitemapCest', () => {
    useDcoreTables();

    const createSlug = async (): Promise<Slug> => {
        const slug = new Slug();

        slug.setPath('/sitemap-test');
        await slug.save();

        return slug;
    };

    it('testInsert', async () => {
        const slug = await createSlug();
        const sitemap = new Sitemap();

        sitemap.setSlugId(slug.getId() as number);
        await sitemap.save();

        expect(sitemap.getId()).not.toBeNull();
        expect(sitemap.getFrequency()).toBe('daily');
        expect(sitemap.getPriority()).toBe(0.5);
        expect(sitemap.getDateCreate()).not.toBeNull();
    });

    it('testCustomValues', async () => {
        const slug = await createSlug();
        const sitemap = new Sitemap();

        sitemap.setSlugId(slug.getId() as number);
        sitemap.setFrequency('weekly');
        sitemap.setPriority(0.8);
        sitemap.setActive(true);
        await sitemap.save();

        const found = await Sitemap.query().andWhere({ id: sitemap.getId() }).one();

        expect(found?.getFrequency()).toBe('weekly');
        expect(found?.getPriority()).toBe(0.8);
        expect(found?.isActive()).toBe(true);
    });

    it('testUpdate', async () => {
        const slug = await createSlug();
        const sitemap = new Sitemap();

        sitemap.setSlugId(slug.getId() as number);
        await sitemap.save();
        sitemap.setFrequency('monthly');
        sitemap.setPriority(1.0);
        await sitemap.save();

        expect(sitemap.getFrequency()).toBe('monthly');
        expect(sitemap.getPriority()).toBe(1.0);
        expect(sitemap.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const slug = await createSlug();
        const sitemap = new Sitemap();

        sitemap.setSlugId(slug.getId() as number);
        await sitemap.save();

        const id = sitemap.getId();

        await sitemap.delete();

        expect(await Sitemap.query().andWhere({ id }).one()).toBeNull();
    });
});
