/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ContentTranslationGroup } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/ContentTranslationGroupCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('ContentTranslationGroupCest', () => {
    useDcoreTables();

    it('testInsert', async () => {
        const group = new ContentTranslationGroup();

        await group.save();

        expect(group.getId()).not.toBeNull();
        expect(group.getDateCreate()).not.toBeNull();
        expect(group.getDateUpdate()).not.toBeNull();
    });

    it('testUpdate', async () => {
        const group = new ContentTranslationGroup();

        await group.save();

        const id = group.getId();

        await group.save();

        const reloaded = await ContentTranslationGroup.query().andWhere({ id }).one() as ContentTranslationGroup;

        expect(reloaded.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const group = new ContentTranslationGroup();

        await group.save();

        const id = group.getId();

        await group.delete();

        expect(await ContentTranslationGroup.query().andWhere({ id }).one()).toBeNull();
    });
});
