/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import type { ElasticSchema } from '@blackcube/active-record';
import { Bloc } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, properties } from './support/elastic-helper';

/**
 * `Models/BlocCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('BlocCest', () => {
    useDcoreTables();

    const createSchema = async (schema = '{"type":"object"}'): Promise<ElasticSchema> => await createElasticSchema(`test-schema-${randomUUID()}`, schema);

    const createBlocContentSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-bloc-content-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            title: {
                type: 'string',
                title: 'Titre',
            },
            content: {
                type: 'string',
                title: 'Contenu',
            },
            position: {
                type: 'integer',
                title: 'Position',
            },
        },
        required: ['title'],
    }));

    const createBlocMediaSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-bloc-media-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            url: {
                type: 'string',
                format: 'uri',
                title: 'URL',
            },
            alt: {
                type: 'string',
                title: 'Texte alternatif',
            },
            width: {
                type: 'integer',
                title: 'Largeur',
            },
            height: {
                type: 'integer',
                title: 'Hauteur',
            },
        },
    }));

    const createBlocNestedSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-bloc-nested-${randomUUID()}`, JSON.stringify({
        type: 'object',
        properties: {
            image: {
                type: 'object',
                title: 'Image',
                properties: {
                    src: {
                        type: 'string',
                        title: 'Source',
                    },
                    alt: {
                        type: 'string',
                        title: 'Alt',
                    },
                },
            },
            link: {
                type: 'object',
                title: 'Lien',
                properties: {
                    href: {
                        type: 'string',
                        title: 'URL',
                    },
                    target: {
                        type: 'string',
                        title: 'Target',
                    },
                },
            },
        },
    }));

    const one = async (id: number | null): Promise<Bloc> => await Bloc.query().andWhere({ id }).one() as Bloc;

    it('testInsert', async () => {
        const schema = await createSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        bloc.setActive(true);
        await bloc.save();

        expect(bloc.getId()).not.toBeNull();
        expect(bloc.isActive()).toBe(true);
        expect(bloc.getDateCreate()).not.toBeNull();
    });

    it('testWithElasticProperties', async () => {
        const schema = await createSchema(JSON.stringify({
            type: 'object',
            properties: {
                title: { type: 'string' },
                content: { type: 'string' },
            },
        }));
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        properties(bloc).title = 'Hello';
        properties(bloc).content = 'World';
        await bloc.save();

        const found = await one(bloc.getId());

        expect(properties(found).title).toBe('Hello');
        expect(properties(found).content).toBe('World');
    });

    it('testUpdate', async () => {
        const schema = await createSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        await bloc.save();
        bloc.setActive(true);
        await bloc.save();

        expect(bloc.isActive()).toBe(true);
        expect(bloc.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const schema = await createSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        await bloc.save();

        const id = bloc.getId();

        await bloc.delete();

        expect(await Bloc.query().andWhere({ id }).one()).toBeNull();
    });

    it('testElasticAssociateSchema', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        bloc.setActive(true);
        await bloc.save();

        expect(properties(bloc).elasticSchemaId).toBe(schema.getId());

        const found = await one(bloc.getId());

        expect(properties(found).elasticSchemaId).toBe(schema.getId());
    });

    it('testElasticDynamicProperties', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        properties(bloc).title = 'My Bloc';
        properties(bloc).content = 'Bloc content';
        properties(bloc).position = 1;
        await bloc.save();

        expect(properties(bloc).title).toBe('My Bloc');
        expect(properties(bloc).content).toBe('Bloc content');
        expect(properties(bloc).position).toBe(1);

        const found = await one(bloc.getId());

        expect(properties(found).title).toBe('My Bloc');
        expect(properties(found).content).toBe('Bloc content');
        expect(properties(found).position).toBe(1);
    });

    it('testElasticNestedObject', async () => {
        const schema = await createBlocNestedSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        properties(bloc).image = {
            src: '/img/photo.jpg',
            alt: 'Photo',
        };
        // `link` is a method of every model: the elastic property of that name is written by `set()` and read by `get()`.
        bloc.set('link', {
            href: 'https://example.com',
            target: '_blank',
        });
        await bloc.save();

        expect(properties(bloc).image).toEqual({
            src: '/img/photo.jpg',
            alt: 'Photo',
        });
        expect(bloc.get('link')).toEqual({
            href: 'https://example.com',
            target: '_blank',
        });

        const found = await one(bloc.getId());

        expect(properties(found).image).toEqual({
            src: '/img/photo.jpg',
            alt: 'Photo',
        });
        expect(found.get('link')).toEqual({
            href: 'https://example.com',
            target: '_blank',
        });
    });

    it('testElasticGetValues', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        properties(bloc).title = 'Test Values';
        properties(bloc).content = 'Some content';
        properties(bloc).position = 5;
        await bloc.save();

        const values = bloc.getElasticValues();

        expect(values).toBeInstanceOf(Object);
        expect(values.title).toBe('Test Values');
        expect(values.content).toBe('Some content');
        expect(values.position).toBe(5);
    });

    it('testElasticSchemaChangeResetsProperties', async () => {
        const contentSchema = await createBlocContentSchema();
        const mediaSchema = await createBlocMediaSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = contentSchema.getId();
        properties(bloc).title = 'Old Title';
        properties(bloc).content = 'Old Content';
        await bloc.save();

        const blocId = bloc.getId();

        properties(bloc).elasticSchemaId = mediaSchema.getId();
        await bloc.save();
        await Bloc.clearSchemaCache();

        const reloaded = await one(blocId);

        properties(reloaded).url = 'https://example.com/image.jpg';
        properties(reloaded).alt = 'An image';
        await reloaded.save();

        const found = await one(blocId);

        expect(properties(found).url).toBe('https://example.com/image.jpg');
        expect(properties(found).alt).toBe('An image');
    });

    it('testElasticProtectedExtrasColumn', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        properties(bloc).title = 'Test';
        await bloc.save();

        expect(() => {
            properties(bloc)._extras = '{"hacked": true}';
        }).toThrow(Error);
    });

    it('testElasticPersistence', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        bloc.setActive(true);
        properties(bloc).title = 'Persistent Bloc';
        properties(bloc).content = 'This should persist';
        properties(bloc).position = 10;
        await bloc.save();

        const blocId = bloc.getId();

        await Bloc.clearSchemaCache();

        const found = await one(blocId);

        expect(found).not.toBeNull();
        expect(properties(found).title).toBe('Persistent Bloc');
        expect(properties(found).content).toBe('This should persist');
        expect(properties(found).position).toBe(10);
        expect(found.isActive()).toBe(true);
    });

    it('testElasticUnknownPropertyThrows', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        await bloc.save();

        expect(() => {
            properties(bloc).unknownField = 'value';
        }).toThrow();
    });

    it('testElasticNullSchemaAllowsNoExtras', async () => {
        const emptySchema = await createSchema('{"type":"object","properties":{}}');
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = emptySchema.getId();
        bloc.setActive(true);
        await bloc.save();

        expect(() => {
            properties(bloc).anyProperty = 'value';
        }).toThrow();
    });

    it('testElasticUpdateProperties', async () => {
        const schema = await createBlocContentSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        properties(bloc).title = 'Initial Title';
        properties(bloc).content = 'Initial Content';
        properties(bloc).position = 1;
        await bloc.save();

        const blocId = bloc.getId();
        const found = await one(blocId);

        properties(found).title = 'Updated Title';
        properties(found).position = 2;
        await found.save();

        const updated = await one(blocId);

        expect(properties(updated).title).toBe('Updated Title');
        expect(properties(updated).content).toBe('Initial Content');
        expect(properties(updated).position).toBe(2);
    });
});
