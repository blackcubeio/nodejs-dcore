/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { ConnectionProvider, InvalidConfigError, MemoryCache } from '@blackcube/active-record';
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import type { Connection } from '@blackcube/query';
import { DependencyCache } from '../src/cache/dependency-cache';
import { Dcore } from '../src/dcore';
import { ElasticSchemaKind } from '../src/enums/elastic-schema-kind.enums';
import { JsonLdKind } from '../src/enums/json-ld-kind.enums';
import { ModelKind } from '../src/enums/model-kind.enums';
import type { ICacheDependency } from '../src/interfaces/cache.interfaces';
import type { ILogger } from '../src/interfaces/dcore.interfaces';
import type { IPreviewContext, IPreviewData } from '../src/interfaces/preview.interfaces';
import { PreviewManager } from '../src/services/preview-manager';
import { dbDescribe, testConnection } from './support/database-helper';
import { fixture } from './support/fixture-helper';

/**
 * A step of a measured sequence on the cache: a value is read or computed under a key — with what the callable
 * gives, for how long, and the name of its dependency —, a dependency is given its data, or a key is removed.
 */
type IStep = ['getOrSet', string, unknown, number | null, string | null] | ['dependency', string, unknown] | ['remove', string];

/**
 * What the PHP gave for a sequence: for each `getOrSet`, the value and whether the callable was called.
 */
interface IMeasuredSequence {
    name: string;
    steps: IStep[];
    results: Array<{ value: unknown; called: boolean } | null>;
}

/**
 * What the PHP gave for the data of a preview context.
 */
interface IMeasuredPreview {
    name: string;
    data: IPreviewData | null;
    active: boolean[];
    simulateDate: string | null;
    reads: number;
}

interface IMeasure {
    cache: IMeasuredSequence[];
    preview: IMeasuredPreview[];
}

/**
 * A preview context that holds its data and counts how many times it is read.
 */
class CountingContext implements IPreviewContext {
    reads = 0;

    constructor(
        private readonly data: IPreviewData | null,
    ) {
    }

    getData(): IPreviewData | null {
        this.reads += 1;

        return this.data;
    }

    getJwt(): string | null {
        return null;
    }
}

/**
 * A dependency whose data is the one kept under its name.
 */
class NamedDependency implements ICacheDependency {
    constructor(
        private readonly current: Map<string, unknown>,
        private readonly name: string,
    ) {
    }

    async generateDependencyData(): Promise<unknown> {
        return await Promise.resolve(this.current.get(this.name) ?? null);
    }
}

/**
 * A logger that keeps what it is told.
 */
class KeepingLogger implements ILogger {
    readonly told: Array<[level: string, message: string, context: Record<string, unknown> | null]> = [];

    error(message: string, context: Record<string, unknown> | null = null): void {
        this.told.push(['error', message, context]);
    }

    log(message: string, context: Record<string, unknown> | null = null): void {
        this.told.push(['log', message, context]);
    }

    warn(message: string, context: Record<string, unknown> | null = null): void {
        this.told.push(['warn', message, context]);
    }
}

describe('enums', () => {
    it('hold the values of the PHP', () => {
        expect(Object.values(ModelKind)).toEqual(['model', 'entity']);
        expect(Object.values(ElasticSchemaKind)).toEqual(['common', 'page', 'bloc', 'xeo']);
        expect(Object.values(JsonLdKind)).toEqual(['Organization', 'Robots', 'WebSite']);
    });
});

/**
 * `php-foundation.json` holds what the PHP gave: `Yiisoft\Cache\Cache` over an `ArrayCache` for 19 sequences of
 * calls, and `Blackcube\Dcore\Services\PreviewManager` for the data of 12 preview contexts.
 */
describe('DependencyCache', () => {
    let measure: IMeasure;

    const played = async (steps: IStep[]): Promise<IMeasuredSequence['results']> => {
        const cache = new DependencyCache(new MemoryCache());
        const current = new Map<string, unknown>();
        const results: IMeasuredSequence['results'] = [];

        for (const step of steps) {
            if (step[0] === 'dependency') {
                current.set(step[1], step[2]);
                results.push(null);
            } else if (step[0] === 'remove') {
                await cache.remove(step[1]);
                results.push(null);
            } else {
                let called = false;
                const value = await cache.getOrSet(
                    step[1],
                    async () => {
                        called = true;

                        return await Promise.resolve(step[2]);
                    },
                    step[3],
                    step[4] === null ? null : new NamedDependency(current, step[4]),
                );

                results.push({ value, called });
            }
        }

        return results;
    };

    beforeAll(async () => {
        measure = await fixture<IMeasure>('php-foundation.json');
    });

    it('gives for each sequence of calls what the cache of the PHP gives', async () => {
        const given: Record<string, unknown> = {};
        const expected: Record<string, unknown> = {};

        for (const sequence of measure.cache) {
            given[sequence.name] = await played(sequence.steps);
            expected[sequence.name] = sequence.results;
        }

        expect(measure.cache).toHaveLength(19);
        expect(given).toEqual(expected);
    });

    it('computes again a value whose time is over', async () => {
        const cache = new DependencyCache(new MemoryCache());
        const first = await cache.getOrSet('k', async () => await Promise.resolve('a'), 1);
        const kept = await cache.getOrSet('k', async () => await Promise.resolve('b'), 1);

        await wait(1100);

        const computed = await cache.getOrSet('k', async () => await Promise.resolve('c'), 1);

        expect([first, kept, computed]).toEqual(['a', 'a', 'c']);
    });

    it('computes again a value kept with a dependency and read without one', async () => {
        const cache = new DependencyCache(new MemoryCache());
        const current = new Map<string, unknown>([['d', 'x']]);
        const first = await cache.getOrSet('k', async () => await Promise.resolve('a'), 3600, new NamedDependency(current, 'd'));
        const second = await cache.getOrSet('k', async () => await Promise.resolve('b'), 3600);

        expect([first, second]).toEqual(['a', 'b']);
    });
});

describe('PreviewManager', () => {
    it('says of the data of a preview context what the PHP says', async () => {
        const measure = await fixture<IMeasure>('php-foundation.json');
        const given: Record<string, unknown> = {};
        const expected: Record<string, unknown> = {};

        for (const preview of measure.preview) {
            const context = new CountingContext(preview.data);
            const manager = new PreviewManager(context);

            given[preview.name] = {
                active: [manager.isActive(), manager.isActive()],
                simulateDate: manager.getSimulateDate(),
                reads: context.reads,
            };
            expected[preview.name] = { active: preview.active, simulateDate: preview.simulateDate, reads: preview.reads };
        }

        expect(measure.preview).toHaveLength(12);
        expect(given).toEqual(expected);
    });

    it('is off without a context', () => {
        const manager = new PreviewManager(null);

        expect(manager.isActive()).toBe(false);
        expect(manager.getSimulateDate()).toBeNull();
    });
});

describe('Dcore, before it is configured', () => {
    beforeEach(() => {
        Dcore.clear();
    });

    it('refuses to give what it was not given', () => {
        expect(Dcore.isConfigured()).toBe(false);
        expect(() => Dcore.connection()).toThrow(InvalidConfigError);
        expect(() => Dcore.fileProvider()).toThrow(InvalidConfigError);
        expect(() => Dcore.cache()).toThrow(InvalidConfigError);
        expect(() => Dcore.logger()).toThrow(InvalidConfigError);
        expect(() => Dcore.previewManager()).toThrow(InvalidConfigError);
    });

    it('opens a scope that follows the awaits of its callback and ends with it', async () => {
        const inside = await Dcore.scope(async () => {
            Dcore.memory()?.set('k', 'kept');
            await wait(5);

            return Dcore.memory()?.get('k') ?? null;
        });

        expect(inside).toBe('kept');
        expect(Dcore.memory()).toBeNull();
    });

    it('gives each of two scopes open at the same time a memory of its own', async () => {
        const scoped = async (value: string, delay: number): Promise<unknown[]> => await Dcore.scope(async () => {
            const before = Dcore.memory()?.get('k') ?? null;

            Dcore.memory()?.set('k', value);
            await wait(delay);

            return [before, Dcore.memory()?.get('k') ?? null, Dcore.memory()?.size ?? null];
        });

        const [slow, fast] = await Promise.all([scoped('slow', 30), scoped('fast', 5)]);

        expect(slow).toEqual([null, 'slow', 1]);
        expect(fast).toEqual([null, 'fast', 1]);
    });

    it('gives a scope opened in another a memory of its own', async () => {
        const memories = await Dcore.scope(async () => {
            Dcore.memory()?.set('k', 'outer');

            const inner = await Dcore.scope(() => Dcore.memory()?.get('k') ?? null);

            return [inner, Dcore.memory()?.get('k') ?? null];
        });

        expect(memories).toEqual([null, 'outer']);
    });
});

dbDescribe('Dcore', () => {
    let connection: Connection;
    let fileProvider: FileProvider;
    let directory: string;

    beforeAll(async () => {
        connection = testConnection();
        directory = await mkdtemp(join(tmpdir(), 'node-dcore-'));
        fileProvider = new FileProvider({
            filesystems: {
                '@blfs': { type: FilesystemType.LOCAL, path: join(directory, 'files') },
                '@bltmp': { type: FilesystemType.LOCAL, path: join(directory, 'tmp') },
            },
        });
    });

    beforeEach(() => {
        Dcore.clear();
        ConnectionProvider.clear();
    });

    afterAll(async () => {
        Dcore.clear();
        ConnectionProvider.clear();
        await connection.close();
        await rm(directory, { recursive: true, force: true });
    });

    it('is configured without a cache, a preview context nor a logger', async () => {
        Dcore.configure({ connection, fileProvider });

        await Dcore.fileProvider().write('@blfs/dcore/hello.txt', 'hello');

        expect(Dcore.isConfigured()).toBe(true);
        expect(Dcore.connection()).toBe(connection);
        expect(ConnectionProvider.get()).toBe(connection);
        expect(Number(await Dcore.connection().createCommand('SELECT 1').queryScalar())).toBe(1);
        expect(Dcore.fileProvider()).toBe(fileProvider);
        expect((await Dcore.fileProvider().read('@blfs/dcore/hello.txt')).toString()).toBe('hello');
        expect(Dcore.cache()).toBeNull();
        expect(Dcore.logger()).toBeNull();
        expect(Dcore.previewManager().isActive()).toBe(false);
        expect(Dcore.previewManager().getSimulateDate()).toBeNull();
    });

    it('is configured with a cache, a preview context and a logger', async () => {
        const logger = new KeepingLogger();
        const previewContext = new CountingContext({ active: true, simulateDate: '2026-01-15' });

        Dcore.configure({ connection, fileProvider, cache: new MemoryCache(), previewContext, logger });

        const first = await Dcore.cache()?.getOrSet('dcore.test', async () => await Dcore.connection().createCommand('SELECT 2').queryScalar());
        const kept = await Dcore.cache()?.getOrSet('dcore.test', async () => await Promise.resolve('not called'));

        Dcore.logger()?.error('failed', { table: 'contents' });
        Dcore.logger()?.warn('careful');
        Dcore.logger()?.log('done', { rows: 2 });

        expect(Number(first)).toBe(2);
        expect(kept).toBe(first);
        expect(logger.told).toEqual([
            ['error', 'failed', { table: 'contents' }],
            ['warn', 'careful', null],
            ['log', 'done', { rows: 2 }],
        ]);
        expect(Dcore.previewManager().isActive()).toBe(true);
        expect(Dcore.previewManager().getSimulateDate()).toBe('2026-01-15');
    });

    it('reads the preview once for a scope, and at each call outside any scope', async () => {
        const previewContext = new CountingContext({ active: true });

        Dcore.configure({ connection, fileProvider, previewContext });

        const scoped = await Dcore.scope(async () => {
            const manager = Dcore.previewManager();

            await wait(5);

            return [manager.isActive(), Dcore.previewManager().isActive(), Dcore.previewManager() === manager, previewContext.reads];
        });
        const other = await Dcore.scope(() => [Dcore.previewManager().isActive(), previewContext.reads]);
        const outside = [Dcore.previewManager().isActive(), Dcore.previewManager().isActive(), previewContext.reads];

        expect(scoped).toEqual([true, true, true, 1]);
        expect(other).toEqual([true, 2]);
        expect(outside).toEqual([true, true, 4]);
    });

    it('takes the last configuration it is given', () => {
        Dcore.configure({ connection, fileProvider, cache: new MemoryCache() });
        Dcore.configure({ connection, fileProvider });

        expect(Dcore.cache()).toBeNull();
    });
});
