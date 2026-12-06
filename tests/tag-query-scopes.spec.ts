/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Tag } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/TagQueryScopesCest` of blackcube/dcore, case for case, on a real database: the scopes `active()`,
 * `available()`, `atDate()` and `publishable()` on Tag, which has no publication window.
 */
dbDescribe('TagQueryScopesCest', () => {
    useDcoreTables();

    /**
     * A tag saved as a root, or into its parent.
     */
    const createTag = async (name: string, active: boolean, parent: Tag | null = null): Promise<Tag> => {
        const tag = new Tag();

        tag.setName(name);
        tag.setActive(active);

        if (parent === null) {
            await tag.save();
        } else {
            await tag.saveInto(parent);
        }

        return tag;
    };

    const ids = (tags: Tag[]): Array<number | null> => tags.map((tag) => tag.getId());

    it('testActiveFiltersOnlyActiveRecords', async () => {
        const active = await createTag('Active', true);
        const inactive = await createTag('Inactive', false);
        const results = await Tag.query().andWhere({ id: ids([active, inactive]) }).active().all() as Tag[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(active.getId());
    });

    it('testActiveDoesNotCheckAncestors', async () => {
        const parent = await createTag('Parent Inactive', false);
        const child = await createTag('Child Active', true, parent);
        const results = await Tag.query().andWhere({ id: ids([parent, child]) }).active().all() as Tag[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(child.getId());
    });

    it('testAvailableEqualsActiveForTag', async () => {
        const active = await createTag('Active', true);
        const inactive = await createTag('Inactive', false);
        const results = await Tag.query().andWhere({ id: ids([active, inactive]) }).available().all() as Tag[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(active.getId());
    });

    it('testAtDateHasNoEffectForTag', async () => {
        const tag1 = await createTag('Tag 1', true);
        const tag2 = await createTag('Tag 2', true);
        const results = await Tag.query().andWhere({ id: ids([tag1, tag2]) }).atDate({ date: '2025-06-15' }).all();

        expect(results).toHaveLength(2);
    });

    it('testPublishableSingleActive', async () => {
        const tag = await createTag('Publishable', true);
        const results = await Tag.query().andWhere({ id: ids([tag]) }).publishable().all() as Tag[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(tag.getId());
    });

    it('testPublishableInactiveExcluded', async () => {
        const tag = await createTag('Inactive', false);
        const results = await Tag.query().andWhere({ id: ids([tag]) }).publishable().all();

        expect(results).toHaveLength(0);
    });

    it('testPublishableInactiveParentBlocksChild', async () => {
        const parent = await createTag('Parent Inactive', false);
        const child = await createTag('Child Active', true, parent);
        const results = await Tag.query().andWhere({ id: ids([parent, child]) }).publishable().all();

        expect(results).toHaveLength(0);
    });

    it('testPublishableValidChain', async () => {
        const grandparent = await createTag('Grandparent', true);
        const parent = await createTag('Parent', true, grandparent);
        const child = await createTag('Child', true, parent);
        const results = await Tag.query().andWhere({ id: ids([grandparent, parent, child]) }).publishable().all();

        expect(results).toHaveLength(3);
    });

    it('testPublishableRootNoAncestors', async () => {
        const tag = await createTag('Root', true);
        const results = await Tag.query().andWhere({ id: ids([tag]) }).publishable().all();

        expect(results).toHaveLength(1);
    });

    it('testPublishableInactiveGrandparentBlocks', async () => {
        const grandparent = await createTag('Grandparent Inactive', false);
        const parent = await createTag('Parent Active', true, grandparent);
        const child = await createTag('Child Active', true, parent);
        const results = await Tag.query().andWhere({ id: ids([grandparent, parent, child]) }).publishable().all();

        expect(results).toHaveLength(0);
    });
});
