/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, InvalidConfigError } from '@blackcube/active-record';
import * as Entities from '../src/entities/index';
import { ModelKind } from '../src/enums/model-kind.enums';
import type { IKinded } from '../src/interfaces/model.interfaces';
import type { IScopedQuery } from '../src/interfaces/query.interfaces';
import * as Models from '../src/models/index';
import { Registry } from '../src/registry';
import { dbDescribe } from './support/database-helper';
import { TABLE_PREFIX, useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave for a query: the kind and the class of its records, its class, its SQL and the state of its
 * scopes.
 */
interface IMeasuredQuery {
    kind: string;
    class: string;
    query: string;
    sql: string;
    state: Record<string, unknown>;
}

/**
 * What the PHP gave for a kind: the query of each class, and the query of the relations of a few records.
 */
interface IMeasuredKind {
    queries: Record<string, IMeasuredQuery>;
    relations: Record<string, IMeasuredQuery>;
}

type IRecord = AbstractActiveRecord & IKinded;

type IRecordClass = (new () => IRecord) & { query(): IScopedQuery };

/**
 * The rows the records the relations are read from are filled with: the ones of the measure.
 */
const ROWS: Record<string, Record<string, unknown>> = {
    Slug: { id: 5, hostId: 2, path: '/a' },
    Sitemap: { id: 7, slugId: 5 },
    Xeo: { id: 8, slugId: 5 },
    Type: { id: 3, name: 'page' },
    TypeElasticSchema: { typeId: 3, elasticSchemaId: 4 },
    ElasticSchema: { id: 4, name: 'hero' },
    SchemaSchema: { regularElasticSchemaId: 4, xeoElasticSchemaId: 17 },
    Author: { id: 9, firstname: 'A', lastname: 'B' },
    XeoBloc: { xeoId: 8, blocId: 6 },
    Bloc: { id: 6, elasticSchemaId: 4 },
    GlobalXeo: { hostId: 2, kind: 'Organization', elasticSchemaId: 17 },
    Menu: { id: 10, hostId: 2, languageId: 'fr' },
    LlmMenu: { id: 11, contentId: 12, tagId: 13 },
    ContentBloc: { contentId: 12, blocId: 6 },
    ContentTag: { contentId: 12, tagId: 13 },
    ContentAuthor: { contentId: 12, authorId: 9 },
    TagBloc: { tagId: 13, blocId: 6 },
    TagAuthor: { tagId: 13, authorId: 9 },
};

/**
 * The relations to the models that are not ported yet: their classes are not registered.
 */
const PENDING = [
    'Bloc.contents',
    'Bloc.tags',
    'ContentAuthor.content',
    'ContentBloc.content',
    'ContentTag.content',
    'ContentTag.tag',
    'LlmMenu.content',
    'LlmMenu.tag',
    'TagAuthor.tag',
    'TagBloc.tag',
];

/**
 * The Models and the Entities, on a real database. `php-kinds.json` holds what the PHP gave, each kind measured in
 * a process of its own: for the 23 classes ported so far, their query — an Entity is publishable and cached for an
 * hour —, and for the relations of a few records, the kind of the records the relation gives and its SQL — read
 * from an Entity, a relation gives Entities and is publishable.
 */
dbDescribe('the Models and the Entities of dcore', () => {
    useDcoreTables();

    const described = (query: IScopedQuery): IMeasuredQuery => {
        const model = query.getModel() as IRecord;

        return {
            kind: model.isEntityKind() === true ? 'Entities' : 'Models',
            class: model.constructor.name,
            query: query.constructor.name,
            sql: query.createCommand().getRawSql().replaceAll(TABLE_PREFIX, ''),
            state: {
                cacheEnabled: query.getState('cacheEnabled'),
                cacheTtl: query.getState('cacheTtl'),
                deferPublishable: query.getState('deferPublishable'),
            },
        };
    };

    it.each([
        ['Models', Models as unknown as Record<string, IRecordClass>],
        ['Entities', Entities as unknown as Record<string, IRecordClass>],
    ])('gives the %s the queries and the relations the PHP gives them', async (kind, classes) => {
        const measured = (await fixture<Record<string, IMeasuredKind>>('php-kinds.json'))[kind];
        const queries: Record<string, IMeasuredQuery> = {};
        const relations: Record<string, IMeasuredQuery> = {};
        const expectedRelations = Object.fromEntries(Object.entries(measured.relations).filter(([name]) => PENDING.includes(name) === false));

        for (const name of Object.keys(measured.queries)) {
            await new classes[name]().readTableSchema();
            queries[name] = described(classes[name].query());
        }

        for (const relation of Object.keys(expectedRelations)) {
            const [name, relationName] = relation.split('.');
            const record = new classes[name]();

            record.populateRecord(ROWS[name]);

            const query = record.relationQuery(relationName) as IScopedQuery;

            // A relation that goes through another reads the models in between before it is built.
            await query.beforeExecution();
            relations[relation] = described(query);
        }

        expect(Object.keys(measured.queries)).toHaveLength(23);
        expect(Object.keys(expectedRelations)).toHaveLength(32);
        expect(queries).toEqual(measured.queries);
        expect(relations).toEqual(expectedRelations);
    });

    it('gives a class by its kind and its name, and refuses a name it does not know', () => {
        expect(Registry.get(ModelKind.MODEL, 'Slug')).toBe(Models.Slug);
        expect(Registry.get(ModelKind.ENTITY, 'Slug')).toBe(Entities.Slug);
        expect(Registry.sameKind(new Models.Slug(), 'Host')).toBe(Models.Host);
        expect(Registry.sameKind(new Entities.Slug(), 'Host')).toBe(Entities.Host);
        expect(new Entities.Slug()).toBeInstanceOf(Models.Slug);
        expect(() => Registry.get(ModelKind.MODEL, 'Unknown')).toThrow(InvalidConfigError);
    });
});
