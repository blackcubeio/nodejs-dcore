/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { AbstractScopableQuery } from '@blackcube/active-record';
import { Element } from '../src/helpers/element';
import { Content, Slug, Tag, Type } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/ElementHelperCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('ElementHelperCest', () => {
    useDcoreTables();

    let content: Content;
    let tag: Tag;
    let slugContent: Slug;
    let slugTag: Slug;

    const slug = async (path: string): Promise<Slug> => {
        const saved = new Slug();

        saved.setHostId(1);
        saved.setPath(path);
        saved.setActive(true);
        await saved.save();

        return saved;
    };

    /**
     * The rows of the Cest: a type, a content and a tag of that type, each with its slug.
     */
    const ensureTestData = async (): Promise<void> => {
        const type = new Type();

        type.setName('Test Type');
        type.setHandler('test');
        await type.save();

        slugContent = await slug('test-content');
        content = new Content();
        content.setName('Test Content');
        content.setSlugId(slugContent.getId());
        content.setTypeId(type.getId());
        content.setActive(true);
        await content.save();

        slugTag = await slug('test-tag');
        tag = new Tag();
        tag.setName('Test Tag');
        tag.setSlugId(slugTag.getId());
        tag.setTypeId(type.getId());
        tag.setActive(true);
        await tag.save();
    };

    it('createFromRouteLoadsContent', async () => {
        await ensureTestData();

        const element = Element.createFromRoute(`dcore-c-${content.getId()}`) as Element;
        const model = await element.getModel() as Content;

        expect(model).toBeInstanceOf(Content);
        expect(model.getId()).toBe(content.getId());
        expect(model.getName()).toBe('Test Content');
    });

    it('createFromRouteLoadsTag', async () => {
        await ensureTestData();

        const element = Element.createFromRoute(`dcore-t-${tag.getId()}`) as Element;
        const model = await element.getModel() as Tag;

        expect(model).toBeInstanceOf(Tag);
        expect(model.getId()).toBe(tag.getId());
        expect(model.getName()).toBe('Test Tag');
    });

    it('createFromRouteReturnsNullModelForNonExistent', async () => {
        const element = Element.createFromRoute('dcore-c-999999') as Element;

        expect(await element.getModel()).toBeNull();
    });

    it('createFromRouteReturnsNullForInvalid', () => {
        expect(Element.createFromRoute('invalid-route')).toBeNull();
    });

    it('createFromModelContent', async () => {
        await ensureTestData();

        const element = Element.createFromModel(content);

        expect(element.getType()).toBe('content');
        expect(element.getId()).toBe(content.getId());
        expect(await element.getModel()).toBe(content);
    });

    it('createFromModelTag', async () => {
        await ensureTestData();

        const element = Element.createFromModel(tag);

        expect(element.getType()).toBe('tag');
        expect(element.getId()).toBe(tag.getId());
        expect(await element.getModel()).toBe(tag);
    });

    it('createFromSlugContent', async () => {
        await ensureTestData();

        const element = await Element.createFromSlug(slugContent);

        expect(element).not.toBeNull();
        expect(element?.getType()).toBe('content');
        expect(element?.getId()).toBe(content.getId());
    });

    it('createFromSlugTag', async () => {
        await ensureTestData();

        const element = await Element.createFromSlug(slugTag);

        expect(element).not.toBeNull();
        expect(element?.getType()).toBe('tag');
        expect(element?.getId()).toBe(tag.getId());
    });

    it('createFromSlugOrphan', async () => {
        const orphan = await slug('orphan');

        expect(await Element.createFromSlug(orphan)).toBeNull();
    });

    it('getModelQueryReturnsScopedQuery', async () => {
        await ensureTestData();

        const element = Element.createFromRoute(`dcore-c-${content.getId()}`) as Element;
        const query = await element.getModelQuery();

        // `ScopableQuery` in the PHP is what every query of dcore is: here a query with the six scopes.
        expect(query).toBeInstanceOf(AbstractScopableQuery);
        expect(typeof query?.publishable).toBe('function');

        const model = await query?.one() as Content;

        expect(model).toBeInstanceOf(Content);
        expect(model.getId()).toBe(content.getId());
    });

    it('roundTripContent', async () => {
        await ensureTestData();

        const route = Element.createFromModel(content).toRoute();
        const loaded = await (Element.createFromRoute(route) as Element).getModel() as Content;

        expect(loaded).toBeInstanceOf(Content);
        expect(loaded.getId()).toBe(content.getId());
    });

    it('roundTripTag', async () => {
        await ensureTestData();

        const route = Element.createFromModel(tag).toRoute();
        const loaded = await (Element.createFromRoute(route) as Element).getModel() as Tag;

        expect(loaded).toBeInstanceOf(Tag);
        expect(loaded.getId()).toBe(tag.getId());
    });
});
