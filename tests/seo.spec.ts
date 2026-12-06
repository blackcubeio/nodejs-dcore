/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Dcore } from '../src/dcore';
import { Xeo as XeoHelper } from '../src/helpers/xeo';
import { Slug, Xeo } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, type IMeasuredSeo, type IMeasuredXeo, useSeoFiles } from './support/seo-site';

/**
 * `Models/SeoCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('SeoCest', () => {
    useDcoreTables();

    const createSlug = async (): Promise<Slug> => {
        const slug = new Slug();

        slug.setPath('/seo-test');
        await slug.save();

        return slug;
    };

    it('testInsert', async () => {
        const slug = await createSlug();
        const seo = new Xeo();

        seo.setSlugId(slug.getId() as number);
        seo.setTitle('Page Title');
        seo.setDescription('Page description');
        await seo.save();

        expect(seo.getId()).not.toBeNull();
        expect(seo.getDateCreate()).not.toBeNull();
    });

    it('testFullSeo', async () => {
        const slug = await createSlug();
        const seo = new Xeo();

        seo.setSlugId(slug.getId() as number);
        seo.setTitle('Full SEO');
        seo.setImage('/images/og.jpg');
        seo.setDescription('Full description');
        seo.setNoindex(true);
        seo.setNofollow(true);
        seo.setOg(true);
        seo.setOgType('article');
        seo.setTwitter(true);
        seo.setTwitterCard('summary_large_image');
        seo.setActive(true);
        await seo.save();

        const found = await Xeo.query().andWhere({ id: seo.getId() }).one() as Xeo;

        expect(found.isNoindex()).toBe(true);
        expect(found.isNofollow()).toBe(true);
        expect(found.isOg()).toBe(true);
        expect(found.getOgType()).toBe('article');
        expect(found.isTwitter()).toBe(true);
        expect(found.getTwitterCard()).toBe('summary_large_image');
    });

    it('testUpdate', async () => {
        const slug = await createSlug();
        const seo = new Xeo();

        seo.setSlugId(slug.getId() as number);
        seo.setTitle('Original');
        await seo.save();

        seo.setTitle('Updated');
        await seo.save();

        expect(seo.getTitle()).toBe('Updated');
        expect(seo.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const slug = await createSlug();
        const seo = new Xeo();

        seo.setSlugId(slug.getId() as number);
        await seo.save();

        const id = seo.getId();

        await seo.delete();

        expect(await Xeo.query().andWhere({ id }).one()).toBeNull();
    });
});

/**
 * The Xeo helper has no Cest: the site of the measure (`php-seo.json`) is written on a real database, and each of
 * its slugs gives what the PHP gave.
 */
dbDescribe('Xeo', () => {
    useDcoreTables();

    const files = useSeoFiles();

    const describeXeo = (xeo: XeoHelper | null): IMeasuredXeo | null => {
        let described: IMeasuredXeo | null = null;

        if (xeo !== null) {
            described = {
                language: xeo.language,
                alternates: xeo.alternates.map((alternate) => [alternate.language, alternate.link.getHref()]),
                canonicalLink: xeo.canonicalLink === null ? null : xeo.canonicalLink.getHref(),
                title: xeo.title,
                description: xeo.description,
                image: xeo.image,
                noIndex: xeo.noIndex,
                noFollow: xeo.noFollow,
                keywords: xeo.keywords,
                jsonLds: xeo.jsonLds,
                twitter: xeo.twitter === null ? null : xeo.twitter.type,
                og: xeo.og === null ? null : xeo.og.type,
            };
        }

        return described;
    };

    it('gives for each slug what the PHP gives', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');
        const site = await buildSeoSite(files, measured);
        const given: Record<string, IMeasuredXeo | null> = {};

        await Dcore.scope(async () => {
            for (const [name, slug] of Object.entries(site.slugs)) {
                given[name] = describeXeo(await XeoHelper.from(slug.getId() as number));
            }
            given.missing = describeXeo(await XeoHelper.from(999999999));
            given.content = describeXeo(await XeoHelper.from(site.contents.aboutEn));
            given.tag = describeXeo(await XeoHelper.from(site.tags.bare));
        });

        expect(Object.keys(given)).toEqual(Object.keys(measured.xeo));
        expect(given).toEqual(measured.xeo);
    });
});
