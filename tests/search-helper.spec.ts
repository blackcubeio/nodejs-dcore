/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ConnectionProvider, ElasticSchemaCache } from '@blackcube/active-record';
import { Dcore } from '../src/dcore';
import { ElasticSchemaKind } from '../src/enums/elastic-schema-kind.enums';
import { SearchHelper } from '../src/helpers/search-helper';
import { Bloc, Content, ElasticSchema, Tag } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { TABLE_PREFIX, useDcoreTables } from './support/dcore-tables';
import { properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave for a search: the names and the relevance of the rows of each query, in their order, and the
 * names of the models the two default queries give.
 */
interface IMeasuredSearch {
    'search': string;
    'content, Entity': Array<[string, string]>;
    'content, Model': Array<[string, string]>;
    'tag, Entity': Array<[string, string]>;
    'tag, Model': Array<[string, string]>;
    'contents': string[];
    'tags': string[];
}

/**
 * What the PHP gave (`php-search.json`) for the SearchHelper of dcore: the schemas it wrote (name, kind, active,
 * schema), the statements of the four queries and the searches.
 */
interface IMeasure {
    schemas: Array<[string, string, boolean, string]>;
    sql: Record<string, string>;
    searches: IMeasuredSearch[];
}

/**
 * `Models/SearchHelperCest` of blackcube/dcore, case for case, on a real database, then the statements and the rows
 * the PHP gave for the same rows.
 */
dbDescribe('SearchHelperCest', () => {
    useDcoreTables();

    let pageSchemaId: number;
    let blocSchemaId: number;
    let fileSchemaId: number;

    const createSchema = async (name: string, kind: string, schema: string, active = true): Promise<ElasticSchema> => {
        const elasticSchema = new ElasticSchema();

        elasticSchema.setName(name);
        elasticSchema.setKind(kind);
        elasticSchema.setActive(active);
        elasticSchema.setSchema(schema);
        await elasticSchema.save();

        return elasticSchema;
    };

    /**
     * Read the schemas again: in the PHP a model reads them when it needs them, here reading them is a promise.
     */
    const readSchemas = async (): Promise<void> => {
        await ElasticSchemaCache.clearSchemaCache();
        await ElasticSchemaCache.preloadAllSchemas();
    };

    const ensureSchemas = async (): Promise<void> => {
        const pageSchema = await createSchema('test-page-search', ElasticSchemaKind.PAGE, JSON.stringify({
            type: 'object',
            properties: {
                title: { type: 'string', title: 'Title' },
                description: { type: 'string', format: 'wysiwyg', title: 'Description' },
            },
        }));
        const blocSchema = await createSchema('test-bloc-search', ElasticSchemaKind.BLOC, JSON.stringify({
            type: 'object',
            properties: {
                blocTitle: { type: 'string', title: 'Bloc Title' },
                blocBody: { type: 'string', format: 'textarea', title: 'Bloc Body' },
            },
        }));
        const fileSchema = await createSchema('test-file-search', ElasticSchemaKind.PAGE, JSON.stringify({
            type: 'object',
            properties: {
                image: { type: 'string', format: 'file', fileType: 'png,jpg', title: 'Image' },
                caption: { type: 'string', title: 'Caption' },
            },
        }));

        pageSchemaId = pageSchema.getId() as number;
        blocSchemaId = blocSchema.getId() as number;
        fileSchemaId = fileSchema.getId() as number;
        await readSchemas();
    };

    const createContent = async (name = 'Test Content'): Promise<Content> => {
        const content = new Content();

        content.setName(name);
        await content.save();

        return content;
    };

    const createTag = async (name = 'Test Tag'): Promise<Tag> => {
        const tag = new Tag();

        tag.setName(name);
        await tag.save();

        return tag;
    };

    /**
     * An element with elastic properties: the schema first, then its properties.
     */
    const fill = async <T extends Content | Tag>(element: T, name: string, schemaId: number, values: Record<string, unknown>): Promise<T> => {
        element.setName(name);
        properties(element).elasticSchemaId = schemaId;
        Object.assign(properties(element), values);
        await element.save();

        return element;
    };

    const createBloc = async (schemaId: number, values: Record<string, unknown>): Promise<Bloc> => {
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schemaId;
        Object.assign(properties(bloc), values);
        await bloc.save();

        return bloc;
    };

    const contents = async (search: string, modelClass?: typeof Content): Promise<Content[]> => await (await SearchHelper.contentQuery(search, modelClass)).all() as Content[];

    const tags = async (search: string, modelClass?: typeof Tag): Promise<Tag[]> => await (await SearchHelper.tagQuery(search, modelClass)).all() as Tag[];

    it('testContentQueryFindsByName', async () => {
        await ensureSchemas();

        const content = await createContent('Blackcube Unicorn Article');

        await createContent('Other Content');

        const results = await contents('Unicorn');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content.getId());
    });

    it('gives the relevance on the record, and does not take it for a property', async () => {
        const content = await createContent('Zebulon Unicorn');
        const [found] = await contents('Zebulon');

        expect(found.getId()).toBe(content.getId());
        expect(Number((found as unknown as { relevance: unknown }).relevance)).toBe(1);
        expect(Object.keys(found.oldValues())).toContain('relevance');
        expect(Object.keys(found.propertyValues())).not.toContain('relevance');
    });

    it('testContentQueryFindsByElasticTextField', async () => {
        await ensureSchemas();

        const content = await fill(new Content(), 'Plain Name', pageSchemaId, { title: 'Zephyr Quantum Title', description: 'Some description' });

        await createContent('Unrelated Content');

        const results = await contents('Zephyr Quantum');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content.getId());
    });

    it('testContentQueryFindsByWysiwygField', async () => {
        await ensureSchemas();

        const content = await fill(new Content(), 'Plain Name', pageSchemaId, { title: 'Normal Title', description: '<p>Nebula Prism paragraph</p>' });
        const results = await contents('Nebula Prism');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content.getId());
    });

    it('testContentQueryFindsByBlocElasticField', async () => {
        await ensureSchemas();

        const content = await createContent('Parent Content');
        const bloc = await createBloc(blocSchemaId, { blocTitle: 'Vortex Helix Heading', blocBody: 'Regular body text' });

        await content.attachBloc(bloc);

        const results = await contents('Vortex Helix');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content.getId());
    });

    it('testContentQueryDoesNotMatchFileFields', async () => {
        await ensureSchemas();
        await fill(new Content(), 'File Content', fileSchemaId, { image: '/uploads/photon-crystal.jpg', caption: 'Photon Crystal Caption' });

        expect(await contents('photon-crystal.jpg')).toHaveLength(0);
        expect(await contents('Photon Crystal Caption')).toHaveLength(1);
    });

    it('testContentQueryReturnsEmptyForNoMatch', async () => {
        await ensureSchemas();
        await createContent('Existing Content');

        expect(await contents('Xylophone Platypus')).toHaveLength(0);
    });

    it('testContentQueryFindsByNameAndElasticCombined', async () => {
        await ensureSchemas();

        const contentByName = await createContent('Aurora Borealis Page');
        const contentByElastic = await fill(new Content(), 'Plain Page', pageSchemaId, { title: 'Aurora Borealis Title', description: 'Something else' });

        await createContent('Unrelated');

        const results = await contents('Aurora Borealis');
        const ids = results.map((result) => result.getId());

        expect(results).toHaveLength(2);
        expect(ids).toContain(contentByName.getId());
        expect(ids).toContain(contentByElastic.getId());
    });

    it('testContentQueryDefaultUsesEntityScope', async () => {
        await ensureSchemas();

        const visible = new Content();

        visible.setName('Aiguillage visible page');
        visible.setActive(true);
        await visible.save();

        const hidden = new Content();

        hidden.setName('Aiguillage hidden page');
        hidden.setActive(false);
        await hidden.save();

        const entityIds = (await contents('Aiguillage')).map((result) => result.getId());

        expect(entityIds).toContain(visible.getId());
        expect(entityIds).not.toContain(hidden.getId());

        const modelIds = (await contents('Aiguillage', Content)).map((result) => result.getId());

        expect(modelIds).toContain(visible.getId());
        expect(modelIds).toContain(hidden.getId());
    });

    it('testTagQueryFindsByName', async () => {
        await ensureSchemas();

        const tag = await createTag('Obsidian Falcon Tag');

        await createTag('Other Tag');

        const results = await tags('Obsidian Falcon');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(tag.getId());
    });

    it('testTagQueryFindsByElasticTextField', async () => {
        await ensureSchemas();

        const tag = await fill(new Tag(), 'Plain Tag', pageSchemaId, { title: 'Crimson Meridian Heading', description: 'Some tag description' });

        await createTag('Unrelated Tag');

        const results = await tags('Crimson Meridian');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(tag.getId());
    });

    it('testTagQueryFindsByBlocElasticField', async () => {
        await ensureSchemas();

        const tag = await createTag('Parent Tag');
        const bloc = await createBloc(blocSchemaId, { blocTitle: 'Sapphire Vertex Title', blocBody: 'Regular body' });

        await tag.attachBloc(bloc);

        const results = await tags('Sapphire Vertex');

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(tag.getId());
    });

    it('testTagQueryReturnsEmptyForNoMatch', async () => {
        await ensureSchemas();
        await createTag('Existing Tag');

        expect(await tags('Xylophone Platypus')).toHaveLength(0);
    });

    it('testTagQueryDefaultUsesEntityScope', async () => {
        await ensureSchemas();

        const visible = new Tag();

        visible.setName('TagSwitch visible');
        visible.setActive(true);
        await visible.save();

        const hidden = new Tag();

        hidden.setName('TagSwitch hidden');
        hidden.setActive(false);
        await hidden.save();

        const entityIds = (await tags('TagSwitch')).map((result) => result.getId());

        expect(entityIds).toContain(visible.getId());
        expect(entityIds).not.toContain(hidden.getId());

        const modelIds = (await tags('TagSwitch', Tag)).map((result) => result.getId());

        expect(modelIds).toContain(visible.getId());
        expect(modelIds).toContain(hidden.getId());
    });

    it('testContentAndTagQueriesAreIndependent', async () => {
        await ensureSchemas();

        const content = await fill(new Content(), 'Titanium Oxide Content', pageSchemaId, { title: 'Titanium Oxide Title', description: 'Content desc' });
        const tag = await fill(new Tag(), 'Titanium Oxide Tag', pageSchemaId, { title: 'Titanium Oxide Tag Title', description: 'Tag desc' });
        const contentResults = await contents('Titanium Oxide');
        const tagResults = await tags('Titanium Oxide');

        expect(contentResults).toHaveLength(1);
        expect(tagResults).toHaveLength(1);
        expect(contentResults[0].getId()).toBe(content.getId());
        expect(tagResults[0].getId()).toBe(tag.getId());
    });

    it('gives the statements and the rows the PHP gives', async () => {
        const measured = await fixture<IMeasure>('php-search.json');
        const schemas = new Map<string, number>();

        // The schemas the tables already hold are set aside, as the measure did: the fields searched are its own.
        await ConnectionProvider.get().createCommand(`UPDATE \`${TABLE_PREFIX}elasticSchemas\` SET \`active\` = 0`).execute();

        for (const [name, kind, active, schema] of measured.schemas) {
            schemas.set(name, (await createSchema(name, kind, schema, active)).getId() as number);
        }

        await readSchemas();

        const element = async <T extends Content | Tag>(created: T, name: string, schema: string | null = null, values: Record<string, unknown> = {}, active = true): Promise<T> => {
            created.setName(name);
            created.setActive(active);

            if (schema !== null) {
                properties(created).elasticSchemaId = schemas.get(schema);
                Object.assign(properties(created), values);
            }

            await created.save();

            return created;
        };

        for (const modelClass of [Content, Tag]) {
            await element(new modelClass(), 'Lumen once');
            await element(new modelClass(), 'Lumen and lumen again');
            await element(new modelClass(), 'Plain title holder', 'measured-page', { title: 'A LUMEN title', description: '<p>lumen, Lumen and lUmEn</p>' });

            const inBlocs = await element(new modelClass(), 'Plain bloc holder');

            await inBlocs.attachBloc(await createBloc(schemas.get('measured-bloc') as number, { blocTitle: 'lumen heading', blocBody: 'lumen\nlumen' }));
            await inBlocs.attachBloc(await createBloc(schemas.get('measured-bloc') as number, { blocTitle: 'nothing', blocBody: 'lumenlumen' }));
            await element(new modelClass(), 'Plain file holder', 'measured-file', { image: '/uploads/lumen.jpg', caption: 'no match here' });
            await element(new modelClass(), 'Plain common holder', 'measured-common', { note: 'lumen in a common schema', count: 3, when: '2026-01-01' });
            await element(new modelClass(), 'Lumen hidden', null, {}, false);
            await element(new modelClass(), '100% of_it\'s \\here');
            await element(new modelClass(), 'Nothing to find');
        }

        const queries = async (search: string): Promise<Record<string, Awaited<ReturnType<typeof SearchHelper.contentQuery>> | Awaited<ReturnType<typeof SearchHelper.tagQuery>>>> => ({
            'content, Entity': await SearchHelper.contentQuery(search),
            'content, Model': await SearchHelper.contentQuery(search, Content),
            'tag, Entity': await SearchHelper.tagQuery(search),
            'tag, Model': await SearchHelper.tagQuery(search, Tag),
        });

        const sql: Record<string, string> = {};

        for (const [name, query] of Object.entries(await queries('Lumen'))) {
            sql[name] = query.createCommand().getRawSql().replaceAll(TABLE_PREFIX, '');
        }

        expect(sql).toEqual(measured.sql);

        const searches: IMeasuredSearch[] = [];

        for (const { search } of measured.searches) {
            const rows: Record<string, Array<[string, string]>> = {};

            for (const [name, query] of Object.entries(await queries(search))) {
                rows[name] = (await query.createCommand().queryAll()).map((row) => [String(row.name), String(row.relevance)]);
            }

            searches.push({
                search,
                ...rows,
                contents: (await contents(search)).map((content) => content.getName()),
                tags: (await tags(search)).map((tag) => tag.getName()),
            } as IMeasuredSearch);
        }

        expect(searches).toEqual(measured.searches);
    });

    it('reads the searchable fields once for a scope, as the static variable of the PHP does for a request', async () => {
        await ensureSchemas();
        await fill(new Content(), 'Plain Name', pageSchemaId, { title: 'Normal Title', description: 'Some description' });

        const late = JSON.stringify({ type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, tardy: { type: 'string' } } });
        const sqlOf = async (): Promise<string> => (await SearchHelper.contentQuery('Normal')).createCommand().getRawSql();

        await Dcore.scope(async () => {
            const before = await sqlOf();

            await createSchema('late-page-search', ElasticSchemaKind.PAGE, late);

            expect(before).not.toContain('$.tardy');
            expect(await sqlOf()).toBe(before);
        });

        expect(await sqlOf()).toContain('$.tardy');
    });
});
