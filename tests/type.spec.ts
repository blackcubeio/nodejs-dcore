/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Type } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/TypeCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('TypeCest', () => {
    useDcoreTables();

    it('testInsert', async () => {
        const type = new Type();

        type.setName('page');
        type.setHandler('site/view');
        await type.save();

        expect(type.getId()).not.toBeNull();
        expect(type.isContentAllowed()).toBe(true);
        expect(type.isTagAllowed()).toBe(true);
        expect(type.isNoLanguage()).toBe(false);
        expect(type.getDateCreate()).not.toBeNull();
    });

    it('testNoLanguage', async () => {
        const type = new Type();

        type.setName('language redirection');
        type.setNoLanguage(true);
        await type.save();

        const stored = await Type.query().andWhere({ id: type.getId() }).one() as Type;

        expect(stored.isNoLanguage()).toBe(true);
    });

    it('testUpdate', async () => {
        const type = new Type();

        type.setName('article');
        await type.save();
        type.setContentAllowed(false);
        type.setTagAllowed(false);
        await type.save();

        expect(type.isContentAllowed()).toBe(false);
        expect(type.isTagAllowed()).toBe(false);
        expect(type.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const type = new Type();

        type.setName('deletable');
        await type.save();

        const id = type.getId();

        await type.delete();

        expect(await Type.query().andWhere({ id }).one()).toBeNull();
    });
});
