/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type AbstractActiveRecord, ConnectionProvider, type IModelSource, MagicActiveRecord, MemoryCache } from '@blackcube/active-record';
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { Connection, Expression, type IStatementResult, type Param, SortDirection } from '@blackcube/query';
import { Dcore } from '../src/dcore';
import { ResetQueryCacheOnWrite } from '../src/decorators/reset-query-cache-on-write';
import { ReusableDependency } from '../src/helpers/reusable-dependency';
import type { IScopedQuery } from '../src/interfaces/query.interfaces';
import { ScopableQuery } from '../src/models/scopable-query';
import { dbDescribe } from './support/database-helper';
import { fixture } from './support/fixture-helper';

const ITEMS = '{{%nodeDcoreCacheItems}}';

const OTHERS = '{{%nodeDcoreCacheOthers}}';

/**
 * What the PHP gave for a step of the sequence: its result, the statements it sent and the keys it wrote.
 */
interface IMeasuredStep {
    name: string;
    result: unknown;
    statements: string[];
    keys: string[];
}

/**
 * A connection that keeps the statements it sends to the server, each with its values in it.
 */
class RecordingConnection extends Connection {
    statements: string[] = [];

    override async send(sql: string, params: Record<string, Param> = {}): Promise<IStatementResult> {
        this.statements.push(this.createCommand(sql, params).getRawSql());

        return await super.send(sql, params);
    }
}

/**
 * A cache in memory that keeps the keys written in it.
 */
class RecordingCache extends MemoryCache {
    keys: string[] = [];

    override async set(key: string, value: unknown, ttl: number | null = null): Promise<void> {
        this.keys.push(key);

        await super.set(key, value, ttl);
    }
}

/**
 * The model of the measure: a Model of dcore in small, with the reset of the cache on its writes.
 */
@ResetQueryCacheOnWrite()
class Item extends MagicActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected dateUpdate: Date | null = null;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    getName(): string {
        return this.name;
    }

    setDateUpdate(dateUpdate: Date | null): void {
        this.dateUpdate = dateUpdate;
    }

    setName(name: string): void {
        this.name = name;
    }

    override tableName(): string {
        return ITEMS;
    }
}

/**
 * Whether a statement reads or writes the rows of the tables of the measure: the ones that read the schema of a
 * table are not compared, the PHP and the port do not read it at the same time.
 */
function isData(statement: string): boolean {
    return statement.startsWith('SHOW ') === false && statement.toUpperCase().includes('INFORMATION_SCHEMA') === false;
}

/**
 * The cache of the queries, on a real database. `php-query-cache.json` holds what the PHP gave for a sequence of
 * calls in one request: what each call gave, the statements it sent and the keys it wrote. The same sequence is
 * played here in one scope, and the three are compared — the keys but for the prefix of the port.
 */
dbDescribe('the cache of the queries of dcore', () => {
    let connection: RecordingConnection;
    let fileProvider: FileProvider;
    let directory: string;
    let cache: RecordingCache;

    const names = async (query: IScopedQuery<Item>): Promise<string[]> => (await query.all() as Item[]).map((item) => item.getName());
    const name = async (query: IScopedQuery<Item>): Promise<string | null> => (await query.one())?.getName() ?? null;
    const activeNames = async (): Promise<string[]> => await names(Item.query().cache({ ttl: 3600 }).active().orderBy({ id: SortDirection.ASC }));
    const both = (): ReusableDependency => new ReusableDependency('dcore.dep.both', ITEMS, OTHERS);

    const STEPS: Record<string, () => Promise<unknown>> = {
        'one': async () => await name(Item.query().cache({ ttl: 3600 }).andWhere({ id: 1 })),
        'one again': async () => await name(Item.query().cache({ ttl: 3600 }).andWhere({ id: 1 })),
        'another one': async () => await name(Item.query().cache({ ttl: 3600 }).andWhere({ id: 2 })),
        'all': activeNames,
        'all again': activeNames,
        'scalar': async () => await Item.query().cache().select(new Expression('COUNT(*)')).scalar(),
        'scalar again': async () => await Item.query().cache().select(new Expression('COUNT(*)')).scalar(),
        'one without the scope': async () => await name(Item.query().andWhere({ id: 1 })),
        'no row': async () => await name(Item.query().cache().andWhere({ id: 99 })),
        'no row again': async () => await name(Item.query().cache().andWhere({ id: 99 })),
        'no rows': async () => await names(Item.query().cache().andWhere({ id: 99 })),
        'no rows again': async () => await names(Item.query().cache().andWhere({ id: 99 })),
        'emulated one': async () => await name(Item.query().cache().emulateExecution()),
        'emulated all': async () => await names(Item.query().cache().emulateExecution()),
        'emulated scalar': async () => await Item.query().cache().emulateExecution().scalar(),
        'write through the model': async () => {
            const item = await Item.query().andWhere({ id: 2 }).one() as Item;

            item.setName('b2');
            item.setDateUpdate(new Date('2026-02-01T11:00:00Z'));
            await item.save();

            return item.getName();
        },
        'all after the write': activeNames,
        'all after the write again': activeNames,
        'write beside the model': async () => await connection.createCommand(`UPDATE ${ITEMS} SET [[name]] = 'a9', [[dateUpdate]] = '2026-03-01 09:00:00' WHERE [[id]] = 1`).execute(),
        'all, stale': activeNames,
        'reset': async () => {
            ReusableDependency.resetReusableData();

            return await Promise.resolve(null);
        },
        'all after the reset': activeNames,
        'two tables': async () => await name(Item.query().cache({ ttl: 60, dependency: both() }).andWhere({ id: 3 })),
        'two tables again': async () => await name(Item.query().cache({ ttl: 60, dependency: both() }).andWhere({ id: 3 })),
        'without a cache': async () => await name(Item.query().cache({ ttl: 3600 }).andWhere({ id: 3 })),
        'without a cache again': async () => await name(Item.query().cache({ ttl: 3600 }).andWhere({ id: 3 })),
    };

    const played = async (stepNames: string[]): Promise<IMeasuredStep[]> => {
        const steps: IMeasuredStep[] = [];

        for (const stepName of stepNames) {
            connection.statements = [];
            cache.keys = [];

            const result = await STEPS[stepName]();

            steps.push({ name: stepName, result, statements: connection.statements.filter(isData), keys: [...cache.keys] });
        }

        return steps;
    };

    beforeAll(async () => {
        connection = new RecordingConnection({ url: process.env.DB_URL as string, tablePrefix: process.env.DB_TABLE_PREFIX ?? '' });
        directory = await mkdtemp(join(tmpdir(), 'node-dcore-cache-'));
        fileProvider = new FileProvider({
            filesystems: {
                '@blfs': { type: FilesystemType.LOCAL, path: join(directory, 'files') },
                '@bltmp': { type: FilesystemType.LOCAL, path: join(directory, 'tmp') },
            },
        });
    });

    beforeEach(async () => {
        const statements = [
            `DROP TABLE IF EXISTS ${ITEMS}`,
            `DROP TABLE IF EXISTS ${OTHERS}`,
            `CREATE TABLE ${ITEMS} ([[id]] INT PRIMARY KEY AUTO_INCREMENT, [[name]] VARCHAR(255) NOT NULL, [[active]] BIT(1) NOT NULL DEFAULT b'1', [[dateUpdate]] DATETIME NULL)`,
            `CREATE TABLE ${OTHERS} ([[id]] INT PRIMARY KEY AUTO_INCREMENT, [[dateUpdate]] DATETIME NULL)`,
            `INSERT INTO ${ITEMS} ([[name]], [[active]], [[dateUpdate]]) VALUES ('a', 1, '2026-01-01 10:00:00'), ('b', 1, '2026-01-02 10:00:00'), ('c', 0, '2026-01-03 10:00:00')`,
            `INSERT INTO ${OTHERS} ([[dateUpdate]]) VALUES ('2026-01-05 10:00:00')`,
        ];

        for (const sql of statements) {
            await connection.createCommand(sql).execute();
        }

        connection.getSchema().refresh();
        cache = new RecordingCache();
        Dcore.configure({ connection, fileProvider, cache });
        await new Item().readTableSchema();
    });

    afterAll(async () => {
        await connection.createCommand(`DROP TABLE IF EXISTS ${ITEMS}`).execute();
        await connection.createCommand(`DROP TABLE IF EXISTS ${OTHERS}`).execute();
        Dcore.clear();
        ConnectionProvider.clear();
        await connection.close();
        await rm(directory, { recursive: true, force: true });
    });

    it('gives, sends and keeps what the PHP does, call after call in one request', async () => {
        const measured = await fixture<IMeasuredStep[]>('php-query-cache.json');
        const cached = measured.filter((step) => step.name.startsWith('without a cache') === false);
        const uncached = measured.filter((step) => step.name.startsWith('without a cache') === true);
        // An integer the server gives is a number here, where PDO gives its digits in a string (`@blackcube/query`).
        const expected = (steps: IMeasuredStep[]): IMeasuredStep[] => steps.map((step) => ({
            ...step,
            result: step.name.startsWith('scalar') === true ? Number(step.result) : step.result,
            statements: step.statements.filter(isData),
            keys: step.keys.map((key) => `${Dcore.DEFAULT_CACHE_PREFIX}${key}`),
        }));

        const given = await Dcore.scope(async () => await played(cached.map((step) => step.name)));

        Dcore.configure({ connection, fileProvider });

        const givenWithout = await Dcore.scope(async () => await played(uncached.map((step) => step.name)));

        expect(measured).toHaveLength(26);
        expect(given).toEqual(expected(cached));
        expect(givenWithout).toEqual(expected(uncached));
    });

    it('keeps a result under the table, the method and the raw SQL, behind the prefix it is given', async () => {
        Dcore.configure({ connection, fileProvider, cache, cachePrefix: 'site.' });

        await Dcore.scope(async () => {
            await name(Item.query().cache().andWhere({ id: 1 }));
            await name(Item.query().cache().andWhere({ id: 1 }));
            await names(Item.query().cache().andWhere({ id: 1 }));
            await name(Item.query().cache().andWhere({ id: 2 }));
        });

        expect(cache.keys).toHaveLength(3);
        expect(new Set(cache.keys).size).toBe(3);
        expect(cache.keys.every((key) => /^site\.dcore\.nodeDcoreCacheItems\.[0-9a-f]{40}$/.test(key))).toBe(true);
    });

    it('reads the dependency of a table at each call outside any scope', async () => {
        await name(Item.query().cache().andWhere({ id: 1 }));
        connection.statements = [];
        await name(Item.query().cache().andWhere({ id: 1 }));

        expect(connection.statements.filter(isData)).toEqual(['SELECT MAX(`dateUpdate`) FROM `nodeDcoreCacheItems`']);
    });
});
