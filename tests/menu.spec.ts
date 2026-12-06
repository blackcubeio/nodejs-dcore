/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Language, Menu } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { methods, properties } from './support/elastic-helper';

/**
 * `Models/MenuCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('MenuCest', () => {
    useDcoreTables();

    const createLanguage = async (): Promise<Language> => {
        let language = await Language.query().andWhere({ id: 'fr' }).one() as Language | null;

        if (language === null) {
            language = new Language();
            language.setId('fr');
            language.setName('Français');
            language.setActive(true);
            language.setMain(true);
            await language.save();
        }

        return language;
    };

    /**
     * A new entry with its name and its language, not saved yet.
     */
    const named = (name: string, language: Language): Menu => {
        const menu = new Menu();

        menu.setName(name);
        menu.setLanguageId(language.getId() as string);

        return menu;
    };

    const one = async (id: number | null): Promise<Menu> => await Menu.query().andWhere({ id }).one() as Menu;

    const path = (menu: Menu): string => properties(menu).path as string;

    const level = (menu: Menu): number => properties(menu).level as number;

    const names = (menus: Menu[]): string[] => menus.map((menu) => menu.getName());

    it('testInsertAsRoot', async () => {
        const language = await createLanguage();
        const menu = named('Main Menu', language);

        await menu.save();

        expect(menu.getId()).not.toBeNull();
        expect(path(menu)).toMatch(/^\d+$/);
        expect(level(menu)).toBe(1);
        expect(menu.getDateCreate()).not.toBeNull();
    });

    it('testMultipleRoots', async () => {
        const language = await createLanguage();
        const menu1 = named('Main Menu', language);

        await menu1.save();

        const menu2 = named('Footer Menu', language);

        await menu2.save();

        expect(level(menu1)).toBe(1);
        expect(level(menu2)).toBe(1);
        expect(path(menu2)).not.toBe(path(menu1));
        expect(Number(path(menu2))).toBe(Number(path(menu1)) + 1);
    });

    it('testSaveInto', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main Menu', language);

        await mainMenu.save();

        const subItem = named('Products', language);

        await subItem.saveInto(mainMenu);

        expect(path(subItem)).toBe(`${path(mainMenu)}.1`);
        expect(level(subItem)).toBe(2);
    });

    it('testMenuWithRoute', async () => {
        const language = await createLanguage();
        const menu = named('Products', language);

        menu.setRoute('/products');
        menu.setQueryString('category=all');
        await menu.save();

        const found = await one(menu.getId());

        expect(found.getRoute()).toBe('/products');
        expect(found.getQueryString()).toBe('category=all');
    });

    it('testUpdate', async () => {
        const language = await createLanguage();
        const menu = named('Original', language);

        await menu.save();
        menu.setName('Updated');
        await menu.save();

        expect(menu.getName()).toBe('Updated');
        expect(menu.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main Menu', language);

        await mainMenu.save();

        const subItem = named('Products', language);

        await subItem.saveInto(mainMenu);

        const subItemId = subItem.getId();

        await subItem.delete();

        expect(await Menu.query().andWhere({ id: subItemId }).one()).toBeNull();
    });

    it('testTreeNavigation', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main Menu', language);

        await mainMenu.save();

        const item1 = named('Home', language);

        await item1.saveInto(mainMenu);

        const item2 = named('Products', language);

        await item2.saveInto(mainMenu);

        const children = await mainMenu.relativeQuery().children().all();

        expect(children).toHaveLength(2);

        const firstItem = await mainMenu.relativeQuery().children().one() as Menu;

        expect(firstItem.getName()).toBe('Home');
    });

    it('testMenuHierarchy', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const products = named('Products', language);

        await products.saveInto(mainMenu);

        const phones = named('Phones', language);

        await phones.saveInto(products);

        const iphone = named('iPhone', language);

        await iphone.saveInto(phones);

        expect(level(mainMenu)).toBe(1);
        expect(path(products)).toBe(`${path(mainMenu)}.1`);
        expect(path(phones)).toBe(`${path(products)}.1`);
        expect(path(iphone)).toBe(`${path(phones)}.1`);
        expect(level(iphone)).toBe(4);
    });

    it('testMultipleChildrenOrdering', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const itemB = named('B', language);

        await itemB.saveInto(mainMenu);

        const itemC = named('C', language);

        await itemC.saveInto(mainMenu);

        const children = await mainMenu.relativeQuery().children().all() as Menu[];

        expect(children).toHaveLength(3);
        expect(names(children)).toEqual(['A', 'B', 'C']);
        expect(path(itemA)).toBe(`${path(mainMenu)}.1`);
        expect(path(itemB)).toBe(`${path(mainMenu)}.2`);
        expect(path(itemC)).toBe(`${path(mainMenu)}.3`);
    });

    it('testNavigationParent', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const item = named('Item', language);

        await item.saveInto(mainMenu);

        const parent = await item.relativeQuery().parent().one() as Menu | null;

        expect(parent).not.toBeNull();
        expect((parent as Menu).getName()).toBe('Main');
    });

    it('testNavigationAncestors', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const subMenu = named('SubMenu', language);

        await subMenu.saveInto(mainMenu);

        const item = named('Item', language);

        await item.saveInto(subMenu);

        const ancestors = await item.relativeQuery().parent().includeAncestors().all() as Menu[];

        expect(ancestors).toHaveLength(2);
        expect(names(ancestors)).toEqual(['Main', 'SubMenu']);
    });

    it('testNavigationDescendants', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const subMenu = named('SubMenu', language);

        await subMenu.saveInto(mainMenu);

        const item = named('Item', language);

        await item.saveInto(subMenu);

        const descendants = await mainMenu.relativeQuery().children().includeDescendants().all() as Menu[];

        expect(descendants).toHaveLength(2);
        expect(names(descendants)).toEqual(['SubMenu', 'Item']);
    });

    it('testMoveNodeWithSaveInto', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const footerMenu = named('Footer', language);

        await footerMenu.save();
        await itemA.saveInto(footerMenu);
        await itemA.refresh();

        expect(path(itemA)).toBe(`${path(footerMenu)}.1`);
        expect(level(itemA)).toBe(2);

        const mainChildren = await mainMenu.relativeQuery().children().all();

        expect(mainChildren).toHaveLength(0);

        const footerChildren = await footerMenu.relativeQuery().children().all() as Menu[];

        expect(footerChildren).toHaveLength(1);
        expect(footerChildren[0].getName()).toBe('A');
    });

    it('testMoveNodeWithChildren', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const itemA1 = named('A1', language);

        await itemA1.saveInto(itemA);

        const itemB = named('B', language);

        await itemB.saveInto(mainMenu);
        await itemA.saveInto(itemB);
        await itemA.refresh();
        await itemB.refresh();
        await itemA1.refresh();

        expect(path(itemA)).toBe(`${path(itemB)}.1`);
        expect(path(itemA1)).toBe(`${path(itemA)}.1`);
    });

    it('testReorderWithSaveBefore', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const itemB = named('B', language);

        await itemB.saveInto(mainMenu);

        const itemC = named('C', language);

        await itemC.saveInto(mainMenu);
        await itemB.saveBefore(itemA);
        await itemA.refresh();
        await itemB.refresh();
        await itemC.refresh();

        expect(path(itemB)).toBe(`${path(mainMenu)}.1`);
        expect(path(itemA)).toBe(`${path(mainMenu)}.2`);
        expect(path(itemC)).toBe(`${path(mainMenu)}.3`);

        await itemC.saveBefore(itemA);
        await itemA.refresh();
        await itemB.refresh();
        await itemC.refresh();

        expect(path(itemB)).toBe(`${path(mainMenu)}.1`);
        expect(path(itemC)).toBe(`${path(mainMenu)}.2`);
        expect(path(itemA)).toBe(`${path(mainMenu)}.3`);

        const children = await mainMenu.relativeQuery().children().all() as Menu[];

        expect(names(children)).toEqual(['B', 'C', 'A']);
    });

    it('testReorderWithSaveAfter', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const itemB = named('B', language);

        await itemB.saveInto(mainMenu);

        const itemC = named('C', language);

        await itemC.saveInto(mainMenu);
        await itemA.saveAfter(itemC);
        await itemA.refresh();
        await itemB.refresh();
        await itemC.refresh();

        expect(path(itemB)).toBe(`${path(mainMenu)}.1`);
        expect(path(itemC)).toBe(`${path(mainMenu)}.2`);
        expect(path(itemA)).toBe(`${path(mainMenu)}.3`);
    });

    it('testProtectedFieldsThrowException', async () => {
        const language = await createLanguage();
        const menu = named('Test', language);

        await menu.save();

        const found = await one(menu.getId());

        expect(() => {
            properties(found).path = '999';
        }).toThrow(Error);
        expect(() => {
            properties(found).left = 999.0;
        }).toThrow(Error);
        expect(() => {
            properties(found).right = 999.0;
        }).toThrow(Error);
        expect(() => {
            properties(found).level = 999;
        }).toThrow(Error);
    });

    it('testProtectedFieldsViaSetterThrowException', async () => {
        const language = await createLanguage();
        const menu = named('Test', language);

        await menu.save();

        const found = await one(menu.getId());

        expect(() => methods(found).setPath('999')).toThrow(Error);
        expect(() => methods(found).setLeft(999.0)).toThrow(Error);
        expect(() => methods(found).setRight(999.0)).toThrow(Error);
        expect(() => methods(found).setLevel(999)).toThrow(Error);
    });

    it('testDeleteClosesGap', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const itemB = named('B', language);

        await itemB.saveInto(mainMenu);

        const itemC = named('C', language);

        await itemC.saveInto(mainMenu);
        await itemB.delete();
        await itemA.refresh();
        await itemC.refresh();

        expect(path(itemA)).toBe(`${path(mainMenu)}.1`);
        expect(path(itemC)).toBe(`${path(mainMenu)}.2`);

        const children = await mainMenu.relativeQuery().children().all();

        expect(children).toHaveLength(2);
    });

    it('testSiblingsNavigation', async () => {
        const language = await createLanguage();
        const mainMenu = named('Main', language);

        await mainMenu.save();

        const itemA = named('A', language);

        await itemA.saveInto(mainMenu);

        const itemB = named('B', language);

        await itemB.saveInto(mainMenu);

        const itemC = named('C', language);

        await itemC.saveInto(mainMenu);

        const nextSibling = await itemA.relativeQuery().siblings().next().one() as Menu | null;

        expect(nextSibling).not.toBeNull();
        expect((nextSibling as Menu).getName()).toBe('B');

        const prevSibling = await itemC.relativeQuery().siblings().previous().one() as Menu | null;

        expect(prevSibling).not.toBeNull();
        expect((prevSibling as Menu).getName()).toBe('B');

        const allSiblings = await itemB.relativeQuery().siblings().all();

        expect(allSiblings).toHaveLength(2);
    });
});
