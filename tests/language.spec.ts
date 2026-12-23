/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Language } from '../src/models/language';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/LanguageCest` of blackcube/dcore, case for case, on a real database. The languages the migrations write
 * are there before each case: `fr` is the main one.
 */
dbDescribe('LanguageCest', () => {
    useDcoreTables();

    it('testInsert', async () => {
        const language = new Language();

        language.setId('pt');
        language.setName('Português');
        language.setMain(true);
        language.setActive(true);
        await language.save();

        expect(language.getId()).toBe('pt');
        expect(language.getDateCreate()).not.toBeNull();
        expect(language.getDateUpdate()).not.toBeNull();
    });

    it('testUpdate', async () => {
        const language = new Language();

        language.setId('nl');
        language.setName('Nederlands');
        language.setMain(false);
        language.setActive(true);
        await language.save();
        language.setName('Dutch');
        await language.save();

        expect(language.getName()).toBe('Dutch');
        expect(language.getDateUpdate()).not.toBeNull();
    });

    it('testSearch', async () => {
        const french = await Language.query().andWhere({ id: 'fr' }).one();

        expect(french).not.toBeNull();
        expect(french?.getName()).toBe('Français');
        expect(french?.isActive()).toBe(true);
        expect(french?.isMain()).toBe(true);
    });

    it('testDelete', async () => {
        const language = new Language();

        language.setId('ja');
        language.setName('Japanese');
        await language.save();
        await language.delete();

        expect(await Language.query().andWhere({ id: 'ja' }).one()).toBeNull();
    });

    it('testQuery', async () => {
        const countBefore = await Language.query().andWhere({ active: true }).count();
        const french = await Language.query().andWhere({ id: 'fr' }).andWhere({ active: true }).one();

        expect(french).not.toBeNull();
        expect(french?.getName()).toBe('Français');
        expect(Number(countBefore)).toBeGreaterThanOrEqual(1);
    });
});
