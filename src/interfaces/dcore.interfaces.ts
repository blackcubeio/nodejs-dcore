/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { ICache } from '@blackcube/active-record';
import type { CacheFile, FileProvider } from '@blackcube/fileprovider';
import type { Connection } from '@blackcube/query';
import type { IPreviewContext } from './preview.interfaces';

/**
 * What takes what dcore has to tell and does not throw: the logger of the application (`Psr\Log\LoggerInterface` in
 * the PHP), a message and its context. `console` and the `Logger` of NestJS are such loggers.
 */
export interface ILogger {
    error(message: string, context?: Record<string, unknown>): void;

    log(message: string, context?: Record<string, unknown>): void;

    warn(message: string, context?: Record<string, unknown>): void;
}

/**
 * What dcore is given once, when the application starts: what the PHP package takes from
 * `Blackcube\Injector\Injector`.
 */
export interface IDcoreConfiguration {
    /** The connection of the models. */
    connection: Connection;
    /** The files of the contents. */
    fileProvider: FileProvider;
    /** What gives the public URL of a stored file: asked by the JSON-LD and by the Markdown of a page. */
    cacheFile?: CacheFile | null;
    /** Where the results of the queries are kept; without one, nothing is cached. */
    cache?: ICache | null;
    /**
     * What goes before each key of the cache, `'node.'` when absent. A PHP application that shares the cache server
     * keeps its own entries under the keys without it: the two never write the same entry.
     */
    cachePrefix?: string;
    /** The preview data of the HTTP context; without one, the preview is off. */
    previewContext?: IPreviewContext | null;
    logger?: ILogger | null;
}

/**
 * The memory of a scope opened by `Dcore.scope()`: what is read once for an HTTP request, by key.
 */
export type IScopeMemory = Map<string, unknown>;
