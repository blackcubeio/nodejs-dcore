/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import type { ElasticSchema } from '@blackcube/active-record';
import { Content, Language } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, methods, properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave (`php-content.json`) for a content whose schema has a property `name`, as the model has: the
 * column, the property read by its name and the elastic values.
 */
interface IMeasure {
    nested: { name: string; property: string; values: Record<string, unknown> };
}

/**
 * `Models/ContentCest` of blackcube/dcore, case for case, on a real database.
 *
 * In `testElasticNestedObject` the schema has a property `name`, and so has the model: the elastic one is written
 * by `setElasticValue()` and read in `getElasticValues()`, where the PHP writes and reads `$content->name`.
 */
dbDescribe('ContentCest', () => {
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

    const createSchema = async (schema = '{"type":"object"}'): Promise<ElasticSchema> => await createElasticSchema(`content-schema-${randomUUID()}`, schema);

    const createContactSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-contact-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            email: {
                type: 'string',
                format: 'email',
                title: 'Email',
            },
            telephone: {
                type: 'string',
                pattern: '^[0-9]{10}$',
                title: 'Phone',
            },
        },
        required: ['email'],
    }));

    const createTextSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-text-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            title: {
                type: 'string',
                title: 'Titre',
            },
            text: {
                type: 'string',
                title: 'Contenu',
            },
        },
        required: ['title'],
    }));

    const createAddressSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-address-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            name: {
                type: 'string',
                title: 'Nom',
            },
            address: {
                type: 'object',
                properties: {
                    street: {
                        type: 'string',
                        title: 'Rue',
                    },
                    city: {
                        type: 'string',
                        title: 'Ville',
                    },
                    zipcode: {
                        type: 'string',
                        pattern: '^[0-9]{5}$',
                        title: 'Code postal',
                    },
                },
                required: ['city'],
            },
        },
        required: ['name'],
    }));

    /**
     * A new content with its name and its language, not saved yet.
     */
    const named = (name: string, language: Language): Content => {
        const content = new Content();

        content.setName(name);
        content.setLanguageId(language.getId());

        return content;
    };

    const one = async (id: number | null): Promise<Content> => await Content.query().andWhere({ id }).one() as Content;

    const path = (content: Content): string => properties(content).path as string;

    const level = (content: Content): number => properties(content).level as number;

    const names = (contents: Content[]): Array<string | null> => contents.map((content) => content.getName());

    /**
     * A date in seconds, as `getTimestamp()` gives it in the PHP.
     */
    const timestamp = (date: Date | null): number => Math.floor((date as Date).getTime() / 1000);

    it('testInsertAsRoot', async () => {
        const language = await createLanguage();
        const content = named('Root Content', language);

        await content.save();

        expect(content.getId()).not.toBeNull();
        expect(path(content)).toMatch(/^\d+$/);
        expect(level(content)).toBe(1);
        expect(content.getDateCreate()).not.toBeNull();
    });

    it('testMultipleRoots', async () => {
        const language = await createLanguage();
        const root1 = named('Root 1', language);

        await root1.save();

        const root2 = named('Root 2', language);

        await root2.save();

        expect(level(root1)).toBe(1);
        expect(level(root2)).toBe(1);
        expect(path(root2)).not.toBe(path(root1));
        expect(Number(path(root2))).toBe(Number(path(root1)) + 1);
    });

    it('testSaveInto', async () => {
        const language = await createLanguage();
        const parent = named('Parent', language);

        await parent.save();

        const child = named('Child', language);

        await child.saveInto(parent);

        expect(path(child)).toBe(`${path(parent)}.1`);
        expect(level(child)).toBe(2);
    });

    it('testWithElasticProperties', async () => {
        const language = await createLanguage();
        const schema = await createSchema(JSON.stringify({
            type: 'object',
            properties: {
                subtitle: { type: 'string' },
                description: { type: 'string' },
            },
        }));
        const content = named('Elastic Content', language);

        properties(content).elasticSchemaId = schema.getId();
        properties(content).subtitle = 'My Subtitle';
        properties(content).description = 'My Description';
        await content.save();

        const found = await one(content.getId());

        expect(properties(found).subtitle).toBe('My Subtitle');
        expect(properties(found).description).toBe('My Description');
    });

    it('testUpdate', async () => {
        const language = await createLanguage();
        const content = named('Original', language);

        await content.save();
        content.setName('Updated');
        await content.save();

        expect(content.getName()).toBe('Updated');
        expect(content.getDateUpdate()).not.toBeNull();
    });

    it('testDateCreateAndDateUpdateEvents', async () => {
        const language = await createLanguage();
        const content = named('Event Test', language);

        await content.save();

        expect(content.getDateCreate()).not.toBeNull();
        expect(content.getDateUpdate()).not.toBeNull();

        const dateCreateOnInsert = content.getDateCreate();
        const dateUpdateOnInsert = content.getDateUpdate();

        await new Promise((resolve) => {
            setTimeout(resolve, 100);
        });
        content.setName('Event Test Updated');
        await content.save();

        expect(timestamp(content.getDateCreate())).toBe(timestamp(dateCreateOnInsert));
        expect(timestamp(content.getDateUpdate())).toBeGreaterThanOrEqual(timestamp(dateUpdateOnInsert));

        const reloaded = await one(content.getId());

        expect(reloaded.getDateCreate()).not.toBeNull();
        expect(reloaded.getDateUpdate()).not.toBeNull();
        expect(timestamp(reloaded.getDateCreate())).toBe(timestamp(dateCreateOnInsert));
    });

    it('testDelete', async () => {
        const language = await createLanguage();
        const parent = named('Parent', language);

        await parent.save();

        const child = named('Child', language);

        await child.saveInto(parent);

        const childId = child.getId();

        await child.delete();

        expect(await Content.query().andWhere({ id: childId }).one()).toBeNull();
    });

    it('testTreeNavigation', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const child1 = named('Child 1', language);

        await child1.saveInto(root);

        const child2 = named('Child 2', language);

        await child2.saveInto(root);

        const children = await root.relativeQuery().children().all();

        expect(children).toHaveLength(2);

        const firstChild = await root.relativeQuery().children().one() as Content;

        expect(firstChild.getName()).toBe('Child 1');
    });

    it('testMultipleChildrenOrdering', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const childA = named('A', language);

        await childA.saveInto(root);

        const childB = named('B', language);

        await childB.saveInto(root);

        const childC = named('C', language);

        await childC.saveInto(root);

        const children = await root.relativeQuery().children().all() as Content[];

        expect(children).toHaveLength(3);
        expect(names(children)).toEqual(['A', 'B', 'C']);
        expect(path(childA)).toBe(`${path(root)}.1`);
        expect(path(childB)).toBe(`${path(root)}.2`);
        expect(path(childC)).toBe(`${path(root)}.3`);
    });

    it('testNavigationParent', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const child = named('Child', language);

        await child.saveInto(root);

        const parent = await child.relativeQuery().parent().one() as Content | null;

        expect(parent).not.toBeNull();
        expect((parent as Content).getName()).toBe('Root');
    });

    it('testNavigationAncestors', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const child = named('Child', language);

        await child.saveInto(root);

        const grandchild = named('Grandchild', language);

        await grandchild.saveInto(child);

        const ancestors = await grandchild.relativeQuery().parent().includeAncestors().all() as Content[];

        expect(ancestors).toHaveLength(2);
        expect(names(ancestors)).toEqual(['Root', 'Child']);
    });

    it('testNavigationDescendants', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const child = named('Child', language);

        await child.saveInto(root);

        const grandchild = named('Grandchild', language);

        await grandchild.saveInto(child);

        const descendants = await root.relativeQuery().children().includeDescendants().all() as Content[];

        expect(descendants).toHaveLength(2);
        expect(names(descendants)).toEqual(['Child', 'Grandchild']);
    });

    it('testMoveNodeWithSaveInto', async () => {
        const language = await createLanguage();
        const root1 = named('Root1', language);

        await root1.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root1);

        const root2 = named('Root2', language);

        await root2.save();
        await nodeA.saveInto(root2);
        await nodeA.refresh();

        expect(path(nodeA)).toBe(`${path(root2)}.1`);
        expect(level(nodeA)).toBe(2);

        const root1Children = await root1.relativeQuery().children().all();

        expect(root1Children).toHaveLength(0);

        const root2Children = await root2.relativeQuery().children().all() as Content[];

        expect(root2Children).toHaveLength(1);
        expect(root2Children[0].getName()).toBe('A');
    });

    it('testMoveNodeWithChildren', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root);

        const nodeA1 = named('A1', language);

        await nodeA1.saveInto(nodeA);

        const nodeB = named('B', language);

        await nodeB.saveInto(root);
        await nodeA.saveInto(nodeB);
        await nodeA.refresh();
        await nodeB.refresh();
        await nodeA1.refresh();

        expect(path(nodeA)).toBe(`${path(nodeB)}.1`);
        expect(path(nodeA1)).toBe(`${path(nodeA)}.1`);
    });

    it('testReorderWithSaveBefore', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root);

        const nodeB = named('B', language);

        await nodeB.saveInto(root);

        const nodeC = named('C', language);

        await nodeC.saveInto(root);
        await nodeB.saveBefore(nodeA);
        await nodeA.refresh();
        await nodeB.refresh();
        await nodeC.refresh();

        expect(path(nodeB)).toBe(`${path(root)}.1`);
        expect(path(nodeA)).toBe(`${path(root)}.2`);
        expect(path(nodeC)).toBe(`${path(root)}.3`);

        await nodeC.saveBefore(nodeA);
        await nodeA.refresh();
        await nodeB.refresh();
        await nodeC.refresh();

        expect(path(nodeB)).toBe(`${path(root)}.1`);
        expect(path(nodeC)).toBe(`${path(root)}.2`);
        expect(path(nodeA)).toBe(`${path(root)}.3`);

        const children = await root.relativeQuery().children().all() as Content[];

        expect(names(children)).toEqual(['B', 'C', 'A']);
    });

    it('testReorderWithSaveAfter', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root);

        const nodeB = named('B', language);

        await nodeB.saveInto(root);

        const nodeC = named('C', language);

        await nodeC.saveInto(root);
        await nodeA.saveAfter(nodeC);
        await nodeA.refresh();
        await nodeB.refresh();
        await nodeC.refresh();

        expect(path(nodeB)).toBe(`${path(root)}.1`);
        expect(path(nodeC)).toBe(`${path(root)}.2`);
        expect(path(nodeA)).toBe(`${path(root)}.3`);
    });

    it('testProtectedFieldsThrowException', async () => {
        const language = await createLanguage();
        const content = named('Test', language);

        await content.save();

        const found = await one(content.getId());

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
        const content = named('Test', language);

        await content.save();

        const found = await one(content.getId());

        expect(() => methods(found).setPath('999')).toThrow(Error);
        expect(() => methods(found).setLeft(999.0)).toThrow(Error);
        expect(() => methods(found).setRight(999.0)).toThrow(Error);
        expect(() => methods(found).setLevel(999)).toThrow(Error);
    });

    it('testDeleteClosesGap', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root);

        const nodeB = named('B', language);

        await nodeB.saveInto(root);

        const nodeC = named('C', language);

        await nodeC.saveInto(root);
        await nodeB.delete();
        await nodeA.refresh();
        await nodeC.refresh();

        expect(path(nodeA)).toBe(`${path(root)}.1`);
        expect(path(nodeC)).toBe(`${path(root)}.2`);

        const children = await root.relativeQuery().children().all();

        expect(children).toHaveLength(2);
    });

    it('testDeleteWithChildrenClosesGap', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root);

        const nodeA1 = named('A1', language);

        await nodeA1.saveInto(nodeA);

        const nodeB = named('B', language);

        await nodeB.saveInto(root);
        await nodeA.delete();
        await nodeB.refresh();

        expect(path(nodeB)).toBe(`${path(root)}.1`);

        const children = await root.relativeQuery().children().all() as Content[];

        expect(children).toHaveLength(1);
        expect(children[0].getName()).toBe('B');
    });

    it('testSiblingsNavigation', async () => {
        const language = await createLanguage();
        const root = named('Root', language);

        await root.save();

        const nodeA = named('A', language);

        await nodeA.saveInto(root);

        const nodeB = named('B', language);

        await nodeB.saveInto(root);

        const nodeC = named('C', language);

        await nodeC.saveInto(root);

        const nextSibling = await nodeA.relativeQuery().siblings().next().one() as Content | null;

        expect(nextSibling).not.toBeNull();
        expect((nextSibling as Content).getName()).toBe('B');

        const prevSibling = await nodeC.relativeQuery().siblings().previous().one() as Content | null;

        expect(prevSibling).not.toBeNull();
        expect((prevSibling as Content).getName()).toBe('B');

        const allSiblings = await nodeB.relativeQuery().siblings().all();

        expect(allSiblings).toHaveLength(2);
    });

    it('testElasticAssociateSchema', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Test Content', language);

        properties(content).elasticSchemaId = schema.getId();
        await content.save();

        const found = await Content.query().andWhere({ id: content.getId() }).one() as Content | null;

        expect(found).not.toBeNull();
        expect(properties(found as Content).elasticSchemaId).toBe(schema.getId());
    });

    it('testElasticDynamicProperties', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Dynamic Props', language);

        properties(content).elasticSchemaId = schema.getId();
        properties(content).email = 'test@example.com';
        properties(content).telephone = '0123456789';
        await content.save();

        const found = await one(content.getId());

        expect(properties(found).email).toBe('test@example.com');
        expect(properties(found).telephone).toBe('0123456789');
    });

    it('testElasticNestedObject', async () => {
        const language = await createLanguage();
        const schema = await createAddressSchema();
        const content = named('Nested Object', language);

        properties(content).elasticSchemaId = schema.getId();
        // `name` is a property of the model: the elastic property of that name is written by `setElasticValue()`.
        content.setElasticValue('name', 'John Doe');
        properties(content).address = {
            street: '123 Main St',
            city: 'Paris',
            zipcode: '75001',
        };
        await content.save();

        const found = await one(content.getId());
        const address = properties(found).address as Record<string, unknown>;

        expect(found.getElasticValues().name).toBe('John Doe');
        expect(address).toBeInstanceOf(Object);
        expect(address.city).toBe('Paris');
        expect(address.zipcode).toBe('75001');
    });

    it('testElasticGetValues', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Get Values', language);

        properties(content).elasticSchemaId = schema.getId();
        properties(content).email = 'values@example.com';
        properties(content).telephone = '0987654321';
        await content.save();

        const found = await one(content.getId());
        const values = found.getElasticValues();

        expect(values).toHaveProperty('email');
        expect(values).toHaveProperty('telephone');
        expect(values.email).toBe('values@example.com');
        expect(values.telephone).toBe('0987654321');
    });

    it('testElasticSchemaChangeResetsProperties', async () => {
        const language = await createLanguage();
        const schemaContact = await createContactSchema();
        const schemaText = await createTextSchema();
        const content = named('Schema Change', language);

        properties(content).elasticSchemaId = schemaContact.getId();
        properties(content).email = 'test@example.com';
        await content.save();

        const contentId = content.getId();
        const found = await one(contentId);

        properties(found).elasticSchemaId = schemaText.getId();
        await found.save();
        await Content.clearSchemaCache();

        const reloaded = await one(contentId);

        properties(reloaded).title = 'New Title';
        properties(reloaded).text = 'New Text';
        await reloaded.save();

        const last = await one(contentId);

        expect(properties(last).title).toBe('New Title');
        expect(properties(last).text).toBe('New Text');
        expect(properties(last).elasticSchemaId).toBe(schemaText.getId());
    });

    it('testElasticProtectedExtrasColumn', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Protected', language);

        properties(content).elasticSchemaId = schema.getId();
        properties(content).email = 'protected@example.com';
        await content.save();

        const found = await one(content.getId());

        expect(() => {
            properties(found)._extras = '{"hacked": true}';
        }).toThrow(Error);
    });

    it('testElasticPersistence', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Persistence Test', language);

        properties(content).elasticSchemaId = schema.getId();
        properties(content).email = 'persist@example.com';
        properties(content).telephone = '0123456789';
        await content.save();

        const id = content.getId();

        await Content.clearSchemaCache();

        const reloaded = await one(id);

        expect(properties(reloaded).email).toBe('persist@example.com');
        expect(properties(reloaded).telephone).toBe('0123456789');
    });

    it('testElasticUnknownPropertyThrows', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Unknown Prop', language);

        properties(content).elasticSchemaId = schema.getId();
        await content.save();

        const found = await one(content.getId());

        expect(() => {
            properties(found).unknownElasticProperty = 'value';
        }).toThrow();
    });

    it('testElasticNullSchemaAllowsNoExtras', async () => {
        const language = await createLanguage();
        const content = named('No Schema', language);

        await content.save();

        const found = await one(content.getId());

        expect(properties(found).elasticSchemaId).toBeNull();
        expect(() => {
            properties(found).someProperty = 'value';
        }).toThrow();
    });

    it('testElasticUpdateProperties', async () => {
        const language = await createLanguage();
        const schema = await createContactSchema();
        const content = named('Update Props', language);

        properties(content).elasticSchemaId = schema.getId();
        properties(content).email = 'original@example.com';
        properties(content).telephone = '1111111111';
        await content.save();

        const found = await one(content.getId());

        properties(found).email = 'updated@example.com';
        properties(found).telephone = '2222222222';
        await found.save();

        const reloaded = await one(content.getId());

        expect(properties(reloaded).email).toBe('updated@example.com');
        expect(properties(reloaded).telephone).toBe('2222222222');
    });

    /**
     * Not a case of `ContentCest`: the content of `testElasticNestedObject`, read again, against what the PHP gives
     * for it (`php-content.json`) — the column, the property of the schema and the elastic values.
     */
    it('gives a property of the schema named as one of the model what the PHP gives', async () => {
        const measure = await fixture<IMeasure>('php-content.json');
        const language = await createLanguage();
        const schema = await createAddressSchema();
        const content = named('Nested Object', language);

        properties(content).elasticSchemaId = schema.getId();
        content.setElasticValue('name', 'John Doe');
        properties(content).address = {
            street: '123 Main St',
            city: 'Paris',
            zipcode: '75001',
        };
        await content.save();

        const found = await one(content.getId());
        const values = found.getElasticValues();

        expect({ name: found.getName(), property: values.name, values }).toEqual(measure.nested);
    });
});
