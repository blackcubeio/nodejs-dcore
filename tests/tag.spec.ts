/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import type { ElasticSchema } from '@blackcube/active-record';
import { Tag } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, methods, properties } from './support/elastic-helper';

/**
 * `Models/TagCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('TagCest', () => {
    useDcoreTables();

    const createSchema = async (schema = '{"type":"object"}'): Promise<ElasticSchema> => await createElasticSchema(`tag-schema-${randomUUID()}`, schema);

    const createMetaSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-meta-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            color: {
                type: 'string',
                title: 'Color',
            },
            icon: {
                type: 'string',
                title: 'Icon',
            },
            priority: {
                type: 'integer',
                title: 'Priority',
            },
        },
    }));

    const createSeoSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-seo-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            metaTitle: {
                type: 'string',
                title: 'Meta Title',
            },
            metaDescription: {
                type: 'string',
                title: 'Meta Description',
            },
        },
        required: ['metaTitle'],
    }));

    /**
     * A new tag with its name, not saved yet.
     */
    const named = (name: string): Tag => {
        const tag = new Tag();

        tag.setName(name);

        return tag;
    };

    const one = async (id: number | null): Promise<Tag> => await Tag.query().andWhere({ id }).one() as Tag;

    const path = (tag: Tag): string => properties(tag).path as string;

    const level = (tag: Tag): number => properties(tag).level as number;

    const names = (tags: Tag[]): string[] => tags.map((tag) => tag.getName());

    it('testInsertAsRoot', async () => {
        const tag = named('Category');

        await tag.save();

        expect(tag.getId()).not.toBeNull();
        expect(path(tag)).toMatch(/^\d+$/);
        expect(level(tag)).toBe(1);
        expect(tag.getDateCreate()).not.toBeNull();
    });

    it('testMultipleCategories', async () => {
        const cat1 = named('Category 1');

        await cat1.save();

        const cat2 = named('Category 2');

        await cat2.save();

        expect(level(cat1)).toBe(1);
        expect(level(cat2)).toBe(1);
        expect(path(cat2)).not.toBe(path(cat1));
        expect(Number(path(cat2))).toBe(Number(path(cat1)) + 1);
    });

    it('testSaveInto', async () => {
        const category = named('Category');

        await category.save();

        const subTag = named('Sub-Tag');

        await subTag.saveInto(category);

        expect(path(subTag)).toBe(`${path(category)}.1`);
        expect(level(subTag)).toBe(2);
    });

    it('testWithElasticProperties', async () => {
        const schema = await createSchema(JSON.stringify({
            type: 'object',
            properties: {
                color: { type: 'string' },
                icon: { type: 'string' },
            },
        }));
        const tag = named('Colored Tag');

        properties(tag).elasticSchemaId = schema.getId();
        properties(tag).color = '#FF0000';
        properties(tag).icon = 'star';
        await tag.save();

        const found = await one(tag.getId());

        expect(properties(found).color).toBe('#FF0000');
        expect(properties(found).icon).toBe('star');
    });

    it('testUpdate', async () => {
        const tag = named('Original');

        await tag.save();
        tag.setName('Updated');
        await tag.save();

        expect(tag.getName()).toBe('Updated');
        expect(tag.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const category = named('Category');

        await category.save();

        const subTag = named('Sub-Tag');

        await subTag.saveInto(category);

        const subTagId = subTag.getId();

        await subTag.delete();

        expect(await Tag.query().andWhere({ id: subTagId }).one()).toBeNull();
    });

    it('testTreeNavigation', async () => {
        const category = named('Category');

        await category.save();

        const tag1 = named('Tag 1');

        await tag1.saveInto(category);

        const tag2 = named('Tag 2');

        await tag2.saveInto(category);

        const children = await category.relativeQuery().children().all();

        expect(children).toHaveLength(2);

        const firstTag = await category.relativeQuery().children().one() as Tag;

        expect(firstTag.getName()).toBe('Tag 1');
    });

    it('testMultipleChildrenOrdering', async () => {
        const root = named('Root');

        await root.save();

        const tagA = named('A');

        await tagA.saveInto(root);

        const tagB = named('B');

        await tagB.saveInto(root);

        const tagC = named('C');

        await tagC.saveInto(root);

        const children = await root.relativeQuery().children().all() as Tag[];

        expect(children).toHaveLength(3);
        expect(names(children)).toEqual(['A', 'B', 'C']);
        expect(path(tagA)).toBe(`${path(root)}.1`);
        expect(path(tagB)).toBe(`${path(root)}.2`);
        expect(path(tagC)).toBe(`${path(root)}.3`);
    });

    it('testNavigationParent', async () => {
        const root = named('Root');

        await root.save();

        const child = named('Child');

        await child.saveInto(root);

        const parent = await child.relativeQuery().parent().one() as Tag | null;

        expect(parent).not.toBeNull();
        expect((parent as Tag).getName()).toBe('Root');
    });

    it('testNavigationAncestors', async () => {
        const root = named('Root');

        await root.save();

        const child = named('Child');

        await child.saveInto(root);

        const grandchild = named('Grandchild');

        await grandchild.saveInto(child);

        const ancestors = await grandchild.relativeQuery().parent().includeAncestors().all() as Tag[];

        expect(ancestors).toHaveLength(2);
        expect(names(ancestors)).toEqual(['Root', 'Child']);
    });

    it('testNavigationDescendants', async () => {
        const root = named('Root');

        await root.save();

        const child = named('Child');

        await child.saveInto(root);

        const grandchild = named('Grandchild');

        await grandchild.saveInto(child);

        const descendants = await root.relativeQuery().children().includeDescendants().all() as Tag[];

        expect(descendants).toHaveLength(2);
        expect(names(descendants)).toEqual(['Child', 'Grandchild']);
    });

    it('testMoveNodeWithSaveInto', async () => {
        const cat1 = named('Cat1');

        await cat1.save();

        const tagA = named('A');

        await tagA.saveInto(cat1);

        const cat2 = named('Cat2');

        await cat2.save();
        await tagA.saveInto(cat2);
        await tagA.refresh();

        expect(path(tagA)).toBe(`${path(cat2)}.1`);
        expect(level(tagA)).toBe(2);

        const cat1Children = await cat1.relativeQuery().children().all();

        expect(cat1Children).toHaveLength(0);

        const cat2Children = await cat2.relativeQuery().children().all() as Tag[];

        expect(cat2Children).toHaveLength(1);
        expect(cat2Children[0].getName()).toBe('A');
    });

    it('testMoveNodeWithChildren', async () => {
        const root = named('Root');

        await root.save();

        const tagA = named('A');

        await tagA.saveInto(root);

        const tagA1 = named('A1');

        await tagA1.saveInto(tagA);

        const tagB = named('B');

        await tagB.saveInto(root);
        await tagA.saveInto(tagB);
        await tagA.refresh();
        await tagB.refresh();
        await tagA1.refresh();

        expect(path(tagA)).toBe(`${path(tagB)}.1`);
        expect(path(tagA1)).toBe(`${path(tagA)}.1`);
    });

    it('testReorderWithSaveBefore', async () => {
        const root = named('Root');

        await root.save();

        const tagA = named('A');

        await tagA.saveInto(root);

        const tagB = named('B');

        await tagB.saveInto(root);

        const tagC = named('C');

        await tagC.saveInto(root);
        await tagB.saveBefore(tagA);
        await tagA.refresh();
        await tagB.refresh();
        await tagC.refresh();

        expect(path(tagB)).toBe(`${path(root)}.1`);
        expect(path(tagA)).toBe(`${path(root)}.2`);
        expect(path(tagC)).toBe(`${path(root)}.3`);

        await tagC.saveBefore(tagA);
        await tagA.refresh();
        await tagB.refresh();
        await tagC.refresh();

        expect(path(tagB)).toBe(`${path(root)}.1`);
        expect(path(tagC)).toBe(`${path(root)}.2`);
        expect(path(tagA)).toBe(`${path(root)}.3`);

        const children = await root.relativeQuery().children().all() as Tag[];

        expect(names(children)).toEqual(['B', 'C', 'A']);
    });

    it('testReorderWithSaveAfter', async () => {
        const root = named('Root');

        await root.save();

        const tagA = named('A');

        await tagA.saveInto(root);

        const tagB = named('B');

        await tagB.saveInto(root);

        const tagC = named('C');

        await tagC.saveInto(root);
        await tagA.saveAfter(tagC);
        await tagA.refresh();
        await tagB.refresh();
        await tagC.refresh();

        expect(path(tagB)).toBe(`${path(root)}.1`);
        expect(path(tagC)).toBe(`${path(root)}.2`);
        expect(path(tagA)).toBe(`${path(root)}.3`);
    });

    it('testProtectedFieldsThrowException', async () => {
        const tag = named('Test');

        await tag.save();

        const found = await one(tag.getId());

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
        const tag = named('Test');

        await tag.save();

        const found = await one(tag.getId());

        expect(() => methods(found).setPath('999')).toThrow(Error);
        expect(() => methods(found).setLeft(999.0)).toThrow(Error);
        expect(() => methods(found).setRight(999.0)).toThrow(Error);
        expect(() => methods(found).setLevel(999)).toThrow(Error);
    });

    it('testDeleteClosesGap', async () => {
        const root = named('Root');

        await root.save();

        const tagA = named('A');

        await tagA.saveInto(root);

        const tagB = named('B');

        await tagB.saveInto(root);

        const tagC = named('C');

        await tagC.saveInto(root);
        await tagB.delete();
        await tagA.refresh();
        await tagC.refresh();

        expect(path(tagA)).toBe(`${path(root)}.1`);
        expect(path(tagC)).toBe(`${path(root)}.2`);

        const children = await root.relativeQuery().children().all();

        expect(children).toHaveLength(2);
    });

    it('testSiblingsNavigation', async () => {
        const root = named('Root');

        await root.save();

        const tagA = named('A');

        await tagA.saveInto(root);

        const tagB = named('B');

        await tagB.saveInto(root);

        const tagC = named('C');

        await tagC.saveInto(root);

        const nextSibling = await tagA.relativeQuery().siblings().next().one() as Tag | null;

        expect(nextSibling).not.toBeNull();
        expect((nextSibling as Tag).getName()).toBe('B');

        const prevSibling = await tagC.relativeQuery().siblings().previous().one() as Tag | null;

        expect(prevSibling).not.toBeNull();
        expect((prevSibling as Tag).getName()).toBe('B');

        const allSiblings = await tagB.relativeQuery().siblings().all();

        expect(allSiblings).toHaveLength(2);
    });

    it('testElasticAssociateSchema', async () => {
        const schema = await createMetaSchema();
        const tag = named('Test Tag');

        properties(tag).elasticSchemaId = schema.getId();
        await tag.save();

        const found = await Tag.query().andWhere({ id: tag.getId() }).one() as Tag | null;

        expect(found).not.toBeNull();
        expect(properties(found as Tag).elasticSchemaId).toBe(schema.getId());
    });

    it('testElasticDynamicProperties', async () => {
        const schema = await createMetaSchema();
        const tag = named('Dynamic Props');

        properties(tag).elasticSchemaId = schema.getId();
        properties(tag).color = '#FF0000';
        properties(tag).icon = 'star';
        properties(tag).priority = 10;
        await tag.save();

        const found = await one(tag.getId());

        expect(properties(found).color).toBe('#FF0000');
        expect(properties(found).icon).toBe('star');
        expect(properties(found).priority).toBe(10);
    });

    it('testElasticGetValues', async () => {
        const schema = await createMetaSchema();
        const tag = named('Get Values');

        properties(tag).elasticSchemaId = schema.getId();
        properties(tag).color = '#00FF00';
        properties(tag).icon = 'heart';
        properties(tag).priority = 5;
        await tag.save();

        const found = await one(tag.getId());
        const values = found.getElasticValues();

        expect(values).toHaveProperty('color');
        expect(values).toHaveProperty('icon');
        expect(values).toHaveProperty('priority');
        expect(values.color).toBe('#00FF00');
        expect(values.icon).toBe('heart');
        expect(values.priority).toBe(5);
    });

    it('testElasticSchemaChangeResetsProperties', async () => {
        const schemaMeta = await createMetaSchema();
        const schemaSeo = await createSeoSchema();
        const tag = named('Schema Change');

        properties(tag).elasticSchemaId = schemaMeta.getId();
        properties(tag).color = '#0000FF';
        await tag.save();

        const tagId = tag.getId();
        const found = await one(tagId);

        properties(found).elasticSchemaId = schemaSeo.getId();
        await found.save();
        await Tag.clearSchemaCache();

        const reloaded = await one(tagId);

        properties(reloaded).metaTitle = 'SEO Title';
        properties(reloaded).metaDescription = 'SEO Description';
        await reloaded.save();

        const last = await one(tagId);

        expect(properties(last).metaTitle).toBe('SEO Title');
        expect(properties(last).metaDescription).toBe('SEO Description');
        expect(properties(last).elasticSchemaId).toBe(schemaSeo.getId());
    });

    it('testElasticProtectedExtrasColumn', async () => {
        const schema = await createMetaSchema();
        const tag = named('Protected');

        properties(tag).elasticSchemaId = schema.getId();
        properties(tag).color = '#FFFFFF';
        await tag.save();

        const found = await one(tag.getId());

        expect(() => {
            properties(found)._extras = '{"hacked": true}';
        }).toThrow(Error);
    });

    it('testElasticPersistence', async () => {
        const schema = await createMetaSchema();
        const tag = named('Persistence Test');

        properties(tag).elasticSchemaId = schema.getId();
        properties(tag).color = '#123456';
        properties(tag).icon = 'check';
        properties(tag).priority = 99;
        await tag.save();

        const id = tag.getId();

        await Tag.clearSchemaCache();

        const reloaded = await one(id);

        expect(properties(reloaded).color).toBe('#123456');
        expect(properties(reloaded).icon).toBe('check');
        expect(properties(reloaded).priority).toBe(99);
    });

    it('testElasticUnknownPropertyThrows', async () => {
        const schema = await createMetaSchema();
        const tag = named('Unknown Prop');

        properties(tag).elasticSchemaId = schema.getId();
        await tag.save();

        const found = await one(tag.getId());

        expect(() => {
            properties(found).unknownElasticProperty = 'value';
        }).toThrow();
    });

    it('testElasticNullSchemaAllowsNoExtras', async () => {
        const tag = named('No Schema');

        await tag.save();

        const found = await one(tag.getId());

        expect(properties(found).elasticSchemaId).toBeNull();
        expect(() => {
            properties(found).someProperty = 'value';
        }).toThrow();
    });

    it('testElasticUpdateProperties', async () => {
        const schema = await createMetaSchema();
        const tag = named('Update Props');

        properties(tag).elasticSchemaId = schema.getId();
        properties(tag).color = '#111111';
        properties(tag).icon = 'old';
        await tag.save();

        const found = await one(tag.getId());

        properties(found).color = '#222222';
        properties(found).icon = 'new';
        await found.save();

        const reloaded = await one(tag.getId());

        expect(properties(reloaded).color).toBe('#222222');
        expect(properties(reloaded).icon).toBe('new');
    });
});
