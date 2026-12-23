/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConnectionProvider } from '@blackcube/active-record';
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { Connection, type IStatementResult, type Param, SortDirection } from '@blackcube/query';
import { EmptyDataReader } from '../src/data/empty-data-reader';
import { PreparedDataReader } from '../src/data/prepared-data-reader';
import { Dcore } from '../src/dcore';
import type { IPreviewContext, IPreviewData } from '../src/interfaces/preview.interfaces';
import type { IScopedQuery } from '../src/interfaces/query.interfaces';
import { ElasticHazeltreeQuery } from '../src/models/elastic-hazeltree-query';
import { ElasticQuery } from '../src/models/elastic-query';
import { HazeltreeQuery } from '../src/models/hazeltree-query';
import { ScopableQuery } from '../src/models/scopable-query';
import { ActiveScope } from '../src/models/scopes/active-scope';
import { AtDateScope } from '../src/models/scopes/at-date-scope';
import { AvailableScope } from '../src/models/scopes/available-scope';
import { CacheScope } from '../src/models/scopes/cache-scope';
import { LanguageScope } from '../src/models/scopes/language-scope';
import { PublishableScope } from '../src/models/scopes/publishable-scope';
import { dbDescribe } from './support/database-helper';
import { fixture } from './support/fixture-helper';
import { Dated, DatedNode, ElasticDated, ElasticNode, Flagged, Node, Plain, SCOPE_TABLES } from './support/scope-models';

const DATE = '2026-02-01 08:00:00';

/**
 * What the PHP gave for a query: the class `ScopableQuery::createFor()` gave it, its SQL built twice, and the state
 * its scopes share.
 */
interface IMeasuredQuery {
    class: string;
    sql: string;
    sqlAgain: string;
    state: Record<string, unknown>;
}

/**
 * A connection that counts the statements it sends to the server.
 */
class CountingConnection extends Connection {
    sent = 0;

    override async send(sql: string, params: Record<string, Param> = {}): Promise<IStatementResult> {
        this.sent += 1;

        return await super.send(sql, params);
    }
}

/**
 * A preview context that holds its data.
 */
class FixedContext implements IPreviewContext {
    constructor(
        private readonly data: IPreviewData | null,
    ) {
    }

    getData(): IPreviewData | null {
        return this.data;
    }

    getJwt(): string | null {
        return null;
    }
}

/**
 * The queries the PHP was measured on, by name: the same scopes called on the same models.
 */
const CASES: Record<string, () => IScopedQuery> = {
    'plain': () => Plain.query(),
    'plain active': () => Plain.query().active(),
    'plain language': () => Plain.query().language({ languageId: 'fr' }),
    'plain available': () => Plain.query().available(),
    'plain publishable': () => Plain.query().publishable(),

    'flagged': () => Flagged.query(),
    'flagged active': () => Flagged.query().active(),
    'flagged inactive': () => Flagged.query().active({ active: false }),
    'flagged language': () => Flagged.query().language({ languageId: 'fr' }),
    'flagged language without value': () => Flagged.query().language(),
    'flagged available': () => Flagged.query().available(),
    'flagged unavailable': () => Flagged.query().available({ available: false }),
    'flagged publishable': () => Flagged.query().publishable(),
    'flagged not publishable': () => Flagged.query().publishable({ publishable: false }),
    'flagged atDate': () => Flagged.query().atDate({ date: DATE }),
    'flagged atDate without value': () => Flagged.query().atDate(),

    'dated available': () => Dated.query().available(),
    'dated unavailable': () => Dated.query().available({ available: false }),
    'dated atDate available': () => Dated.query().atDate({ date: DATE }).available(),
    'dated atDate unavailable': () => Dated.query().atDate({ date: DATE }).available({ available: false }),
    'dated available then atDate': () => Dated.query().available().atDate({ date: DATE }),
    'dated publishable': () => Dated.query().publishable(),
    'dated not publishable': () => Dated.query().publishable({ publishable: false }),
    'dated active language': () => Dated.query().active().language({ languageId: 'fr' }),
    'dated alias available': () => Dated.query().alias('d').available(),
    'dated available twice': () => Dated.query().available().available(),
    'dated where available': () => Dated.query().andWhere({ name: 'home' }).available().orderBy({ name: SortDirection.ASC }),
    'dated cache': () => Dated.query().cache({ ttl: 3600 }),
    'dated cache without ttl': () => Dated.query().cache(),
    'dated publishable cache': () => Dated.query().publishable().cache({ ttl: 3600 }),
    'dated deferred': () => Dated.query().setState('deferPublishable', true),

    'node active': () => Node.query().active(),
    'node available': () => Node.query().available(),
    'node publishable': () => Node.query().publishable(),
    'node not publishable': () => Node.query().publishable({ publishable: false }),
    'node alias publishable': () => Node.query().alias('n').publishable(),
    'node deferred': () => Node.query().setState('deferPublishable', true),

    'datedNode available': () => DatedNode.query().available(),
    'datedNode publishable': () => DatedNode.query().publishable(),
    'datedNode not publishable': () => DatedNode.query().publishable({ publishable: false }),
    'datedNode atDate publishable': () => DatedNode.query().atDate({ date: DATE }).publishable(),
    'datedNode alias publishable': () => DatedNode.query().alias('c').publishable(),
    'datedNode publishable active language': () => DatedNode.query().publishable().active().language({ languageId: 'fr' }),
    'datedNode publishable available': () => DatedNode.query().publishable().available(),
    'datedNode deferred': () => DatedNode.query().setState('deferPublishable', true),

    'elastic available': () => ElasticDated.query().available(),
    'elastic publishable': () => ElasticDated.query().publishable(),
    'elastic property available': () => ElasticDated.query().andWhere({ color: 'red' }).available(),

    'elasticNode publishable': () => ElasticNode.query().publishable(),
    'elasticNode not publishable': () => ElasticNode.query().publishable({ publishable: false }),
    'elasticNode property publishable': () => ElasticNode.query().andWhere({ color: 'red' }).publishable(),
    'elasticNode atDate publishable': () => ElasticNode.query().atDate({ date: DATE }).publishable(),
};

/**
 * The preview data of each state the PHP was measured in.
 */
const PREVIEWS: Record<string, IPreviewData | null> = {
    off: null,
    on: { active: true },
    simulated: { active: true, simulateDate: '2026-03-01 10:00:00' },
};

/**
 * The queries of dcore and their six scopes, on a real database. `php-scopes.json` holds what the PHP gave for 52
 * queries on seven kinds of models — with or without the active flag, the dates, a tree, elastic properties — in
 * three states of the preview: off, on, on with a simulated date. The same queries are built here, on tables of the
 * same names and columns, and their SQL is compared with the one of the PHP, character for character.
 */
dbDescribe('the queries of dcore and their scopes', () => {
    let connection: CountingConnection;
    let fileProvider: FileProvider;
    let directory: string;
    let measured: Record<string, Record<string, IMeasuredQuery>>;

    beforeAll(async () => {
        connection = new CountingConnection({ url: process.env.DB_URL as string, tablePrefix: process.env.DB_TABLE_PREFIX ?? '' });
        ConnectionProvider.set(connection);
        directory = await mkdtemp(join(tmpdir(), 'node-dcore-scopes-'));
        fileProvider = new FileProvider({
            filesystems: {
                '@blfs': { type: FilesystemType.LOCAL, path: join(directory, 'files') },
                '@bltmp': { type: FilesystemType.LOCAL, path: join(directory, 'tmp') },
            },
        });
        measured = await fixture<Record<string, Record<string, IMeasuredQuery>>>('php-scopes.json');

        for (const [table, columns] of Object.entries(SCOPE_TABLES)) {
            await connection.createCommand(`DROP TABLE IF EXISTS ${table}`).execute();
            await connection.createCommand(`CREATE TABLE ${table} (${columns})`).execute();
        }

        connection.getSchema().refresh();

        for (const model of [new Plain(), new Flagged(), new Dated(), new Node(), new DatedNode(), new ElasticDated(), new ElasticNode()]) {
            await model.readTableSchema();
        }
    });

    beforeEach(() => {
        Dcore.clear();
        ConnectionProvider.set(connection);
    });

    afterAll(async () => {
        for (const table of Object.keys(SCOPE_TABLES)) {
            await connection.createCommand(`DROP TABLE IF EXISTS ${table}`).execute();
        }

        Dcore.clear();
        ConnectionProvider.clear();
        await connection.close();
        await rm(directory, { recursive: true, force: true });
    });

    it.each(Object.keys(PREVIEWS))('writes the SQL of the PHP with the preview %s', (mode) => {
        const given: Record<string, IMeasuredQuery> = {};

        if (PREVIEWS[mode] !== null) {
            Dcore.configure({ connection, fileProvider, previewContext: new FixedContext(PREVIEWS[mode]) });
        }

        for (const [name, built] of Object.entries(CASES)) {
            const query = built();

            given[name] = {
                class: query.constructor.name,
                sql: query.createCommand().getRawSql(),
                sqlAgain: query.createCommand().getRawSql(),
                state: {
                    referenceDate: query.getState('referenceDate'),
                    cacheEnabled: query.getState('cacheEnabled'),
                    cacheTtl: query.getState('cacheTtl'),
                    deferPublishable: query.getState('deferPublishable'),
                },
            };
        }

        expect(Object.keys(measured[mode])).toHaveLength(52);
        expect(Object.keys(given)).toEqual(Object.keys(measured[mode]));
        expect(given).toEqual(measured[mode]);
    });

    it('gives each model the class of query of its capabilities, from its class or from a model', () => {
        expect(ScopableQuery.createFor(Plain)).toBeInstanceOf(ScopableQuery);
        expect(ScopableQuery.createFor(new Dated())).toBeInstanceOf(ScopableQuery);
        expect(ScopableQuery.createFor(Node)).toBeInstanceOf(HazeltreeQuery);
        expect(ScopableQuery.createFor(new ElasticDated())).toBeInstanceOf(ElasticQuery);
        expect(ScopableQuery.createFor(ElasticNode)).toBeInstanceOf(ElasticHazeltreeQuery);
        expect(ScopableQuery.createFor(new ElasticNode()).getModel()).toBeInstanceOf(ElasticNode);
    });

    it('gives the six scopes to a query it creates, and none to a query built alone', () => {
        const scopes = [ActiveScope, LanguageScope, AtDateScope, AvailableScope, PublishableScope, CacheScope];
        const created = [ScopableQuery.create(Plain), ElasticQuery.create(ElasticDated), HazeltreeQuery.create(Node), ElasticHazeltreeQuery.create(ElasticNode)];
        const alone = new ElasticQuery(ElasticDated);

        expect(created.map((query) => scopes.map((scope) => query.hasScope(scope)))).toEqual([
            [true, true, true, true, true, true],
            [true, true, true, true, true, true],
            [true, true, true, true, true, true],
            [true, true, true, true, true, true],
        ]);
        expect(scopes.map((scope) => alone.hasScope(scope))).toEqual([false, false, false, false, false, false]);
    });

    it('reads the models of each() by batches, and sends nothing for a query that emulates its execution', async () => {
        await connection.createCommand('DELETE FROM {{%nodeDcoreScopeFlagged}}').execute();
        await connection.createCommand("INSERT INTO {{%nodeDcoreScopeFlagged}} ([[name]], [[active]]) VALUES ('a', 1), ('b', 1), ('c', 0)").execute();

        const names: string[] = [];
        const reader = Flagged.query().active().orderBy({ name: SortDirection.ASC }).each(1);

        for await (const model of reader) {
            names.push(String(model.get('name')));
        }

        const sentBefore = connection.sent;
        const emulated = Flagged.query().emulateExecution().each();
        const none: unknown[] = [];

        for await (const model of emulated) {
            none.push(model);
        }

        expect(reader).toBeInstanceOf(PreparedDataReader);
        expect(names).toEqual(['a', 'b']);
        expect(emulated).toBeInstanceOf(EmptyDataReader);
        expect(none).toEqual([]);
        expect(await emulated.count()).toBe(0);
        expect(connection.sent).toBe(sentBefore);
    });
});
