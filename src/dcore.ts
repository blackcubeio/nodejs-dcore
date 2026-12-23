/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import { ConnectionProvider, InvalidConfigError } from '@blackcube/active-record';
import type { CacheFile, FileProvider } from '@blackcube/fileprovider';
import type { Connection } from '@blackcube/query';
import { DependencyCache } from './cache/dependency-cache';
import type { IDependencyCache } from './interfaces/cache.interfaces';
import type { IDcoreConfiguration, ILogger, IScopeMemory } from './interfaces/dcore.interfaces';
import type { IPreviewManager } from './interfaces/preview.interfaces';
import { PreviewManager } from './services/preview-manager';

const PREVIEW_MANAGER = 'dcore.previewManager';

/**
 * What dcore is given when the application starts, and what it keeps for the time of an HTTP request.
 *
 *     Dcore.configure({ connection, fileProvider, cache: new MemoryCache() });
 *
 *     await Dcore.scope(async () => {
 *         // one HTTP request: what is read once for it is kept until the callback ends
 *     });
 *
 * `configure()` is the `Blackcube\Injector\Injector` of the PHP: the scopes, the cache, the helpers and the services
 * read what they need from here. The connection is given to the models (`ConnectionProvider.set()`).
 *
 * `scope()` opens the memory of a request. The PHP keeps what it reads once in static properties, for the time of an
 * HTTP request; a Node process lasts, so these memories live in a scope that follows the `await` of its callback
 * and is gone when it ends. Outside any scope nothing is kept.
 */
export class Dcore {
    /** What goes before each key of the cache when the configuration gives no prefix. */
    static readonly DEFAULT_CACHE_PREFIX = 'node.';

    protected static configuration: IDcoreConfiguration | null = null;

    protected static dependencyCache: IDependencyCache | null = null;

    protected static readonly storage = new AsyncLocalStorage<IScopeMemory>();

    /**
     * The cache of the results of the queries, `null` when dcore was given none.
     *
     * @throws InvalidConfigError when dcore is not configured
     */
    static cache(): IDependencyCache | null {
        this.configured();

        return this.dependencyCache;
    }

    /**
     * What gives the public URL of a stored file (`Blackcube\FileProvider\CacheFile`).
     *
     * @throws InvalidConfigError when dcore is not configured, or was given no cache of files
     */
    static cacheFile(): CacheFile {
        const cacheFile = this.configured().cacheFile ?? null;

        if (cacheFile === null) {
            throw new InvalidConfigError('Dcore was given no cacheFile. Give one to Dcore.configure() to read the URL of a stored file.');
        }

        return cacheFile;
    }

    /**
     * Forget what dcore was given.
     */
    static clear(): void {
        this.configuration = null;
        this.dependencyCache = null;
    }

    /**
     * Give dcore what it works with. The connection becomes the one of the models.
     */
    static configure(configuration: IDcoreConfiguration): void {
        const cache = configuration.cache ?? null;

        this.configuration = configuration;
        this.dependencyCache = cache === null ? null : new DependencyCache(cache, configuration.cachePrefix ?? this.DEFAULT_CACHE_PREFIX);
        ConnectionProvider.set(configuration.connection);
    }

    /**
     * @throws InvalidConfigError when dcore is not configured
     */
    static connection(): Connection {
        return this.configured().connection;
    }

    /**
     * @throws InvalidConfigError when dcore is not configured
     */
    static fileProvider(): FileProvider {
        return this.configured().fileProvider;
    }

    static isConfigured(): boolean {
        return this.configuration !== null;
    }

    /**
     * What takes the errors dcore does not throw, `null` when dcore was given none.
     *
     * @throws InvalidConfigError when dcore is not configured
     */
    static logger(): ILogger | null {
        return this.configured().logger ?? null;
    }

    /**
     * The memory of the scope the call runs in, `null` outside any scope.
     */
    static memory(): IScopeMemory | null {
        return this.storage.getStore() ?? null;
    }

    /**
     * The preview state: the one of the scope the call runs in, read once for it; outside any scope, read at each
     * call. Without a preview context the preview is off.
     *
     * @throws InvalidConfigError when dcore is not configured
     */
    static previewManager(): IPreviewManager {
        const context = this.configured().previewContext ?? null;
        const memory = this.memory();
        let manager = (memory?.get(PREVIEW_MANAGER) ?? null) as IPreviewManager | null;

        if (manager === null) {
            manager = new PreviewManager(context);
            memory?.set(PREVIEW_MANAGER, manager);
        }

        return manager;
    }

    /**
     * Run a callback in a scope of its own: the memory of an HTTP request. The scope follows the `await` of the
     * callback and ends with it.
     */
    static async scope<TResult>(callback: () => Promise<TResult> | TResult): Promise<TResult> {
        return await this.storage.run(new Map<string, unknown>(), callback);
    }

    /**
     * @throws InvalidConfigError when dcore is not configured
     */
    protected static configured(): IDcoreConfiguration {
        if (this.configuration === null) {
            throw new InvalidConfigError('Dcore is not configured. Call Dcore.configure() when the application starts.');
        }

        return this.configuration;
    }
}
