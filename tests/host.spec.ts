/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Host } from '../src/models/host';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/HostCest` of blackcube/dcore, case for case, on a real database. The tables are the ones the migrations
 * of the PHP create, dropped and created again before each case.
 */
dbDescribe('HostCest', () => {
    useDcoreTables();

    it('testInsert', async () => {
        const host = new Host();

        host.setName('Test Host');
        host.setActive(true);
        await host.save();

        expect(host.getId()).not.toBeNull();
        expect(host.getId()).toBeGreaterThan(1);
        expect(host.getDateCreate()).not.toBeNull();
        expect(host.getDateUpdate()).not.toBeNull();
    });

    it('testUpdate', async () => {
        const host = new Host();

        host.setName('Original Name');
        host.setActive(true);
        await host.save();

        const id = host.getId();
        const dateCreateBefore = host.getDateCreate() as Date;
        const dateUpdateBefore = host.getDateUpdate() as Date;

        host.setName('Updated Name');
        await host.save();

        const reloaded = await Host.query().andWhere({ id }).one();

        expect(dateUpdateBefore).not.toBeNull();
        expect(host.getName()).toBe('Updated Name');
        expect(host.getDateUpdate()).not.toBeNull();
        expect((host.getDateUpdate() as Date).getTime()).toBeGreaterThanOrEqual(dateUpdateBefore.getTime());
        expect(reloaded).not.toBeNull();
        expect(reloaded?.getName()).toBe('Updated Name');
        expect(Math.floor((reloaded?.getDateCreate() as Date).getTime() / 1000)).toBe(Math.floor(dateCreateBefore.getTime() / 1000));
        expect(reloaded?.getDateUpdate()).not.toBeNull();
    });

    it('testSearch', async () => {
        const host = new Host();

        host.setName('Searchable Host');
        host.setActive(true);
        await host.save();

        const found = await Host.query().andWhere({ id: host.getId() }).one();

        expect(found).not.toBeNull();
        expect(found?.getName()).toBe('Searchable Host');
        expect(found?.isActive()).toBe(true);
        expect(found?.getDateCreate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const host = new Host();

        host.setName('To Delete');
        host.setActive(true);
        await host.save();

        const id = host.getId();

        await host.delete();

        expect(await Host.query().andWhere({ id }).one()).toBeNull();
    });

    it('testWildcardHostExists', async () => {
        const wildcard = await Host.query().andWhere({ id: 1 }).one();

        expect(wildcard).not.toBeNull();
        expect(wildcard?.getName()).toBe('*');
        expect(wildcard?.isActive()).toBe(true);
    });

    it('testQuery', async () => {
        const countBefore = await Host.query().andWhere(['!=', 'id', 1]).count();
        const host1 = new Host();
        const host2 = new Host();

        host1.setName('Active Host unique');
        host1.setActive(true);
        await host1.save();
        host2.setName('Inactive Host unique');
        host2.setActive(false);
        await host2.save();

        const activeHost = await Host.query().andWhere({ name: 'Active Host unique' }).one();
        const countAfter = await Host.query().andWhere(['!=', 'id', 1]).count();

        expect(activeHost).not.toBeNull();
        expect(activeHost?.isActive()).toBe(true);
        expect(countAfter).toBe(Number(countBefore) + 2);
    });
});
