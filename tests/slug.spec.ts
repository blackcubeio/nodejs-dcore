/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Host, Slug } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/SlugCest` of blackcube/dcore, case for case, on a real database, then the link of a slug.
 */
dbDescribe('SlugCest', () => {
    useDcoreTables();

    it('testInsert', async () => {
        const slug = new Slug();

        slug.setPath('/test-page');
        slug.setActive(true);
        await slug.save();

        expect(slug.getId()).not.toBeNull();
        expect(slug.getHostId()).toBe(1);
        expect(slug.getDateCreate()).not.toBeNull();
    });

    it('testUpdate', async () => {
        const slug = new Slug();

        slug.setPath('/original');
        await slug.save();
        slug.setPath('/updated');
        await slug.save();

        expect(slug.getPath()).toBe('/updated');
        expect(slug.getDateUpdate()).not.toBeNull();
    });

    it('testRedirect', async () => {
        const slug = new Slug();

        slug.setPath('/old-page');
        slug.setTargetUrl('/new-page');
        slug.setHttpCode(301);
        await slug.save();

        const found = await Slug.query().andWhere({ id: slug.getId() }).one();

        expect(found?.getTargetUrl()).toBe('/new-page');
        expect(found?.getHttpCode()).toBe(301);
    });

    it('testDelete', async () => {
        const slug = new Slug();

        slug.setPath('/to-delete');
        await slug.save();

        const id = slug.getId();

        await slug.delete();

        expect(await Slug.query().andWhere({ id }).one()).toBeNull();
    });

    it('testUniqueHostPath', async () => {
        const slug1 = new Slug();
        const slug2 = new Slug();

        slug1.setPath('/unique-path');
        await slug1.save();
        slug2.setPath('/unique-path');

        await expect(slug2.save()).rejects.toThrow();
    });

    it('gives the link of a slug: its path behind the host, the name of its host, or the URL it redirects to', async () => {
        const host = new Host();
        const everywhere = new Slug();
        const onOneHost = new Slug();
        const redirection = new Slug();

        host.setName('www.example.com');
        await host.save();
        everywhere.setPath('/about/team');
        await everywhere.save();
        onOneHost.setPath('contact');
        onOneHost.setHostId(host.getId() as number);
        await onOneHost.save();
        redirection.setPath('/old');
        redirection.setTargetUrl('https://www.blackcube.io/new');
        redirection.setHttpCode(301);
        await redirection.save();

        const links = [await everywhere.getLink(), await onOneHost.getLink(), await redirection.getLink()];

        expect(links.map((link) => [link.getHref(), link.isTemplated(), link.getRels()])).toEqual([
            ['/about/team', true, []],
            ['//www.example.com/contact', false, []],
            ['https://www.blackcube.io/new', false, []],
        ]);
        expect((await everywhere.getLink()).withTemplate('host', 'blackcube.io').getHref()).toBe('//blackcube.io/about/team');
    });
});
