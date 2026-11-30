/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { ICache } from '@blackcube/active-record';
import type { FileProvider } from '@blackcube/fileprovider';
import type { Connection } from '@blackcube/query';
import type { IPreviewContext } from './preview.interfaces';

/**
 * What takes the errors dcore does not throw.
 */
export interface ILogger {
    error(message: string, context?: Record<string, unknown>): void;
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
    /** Where the results of the queries are kept; without one, nothing is cached. */
    cache?: ICache | null;
    /** The preview data of the HTTP context; without one, the preview is off. */
    previewContext?: IPreviewContext | null;
    logger?: ILogger | null;
}

/**
 * The memory of a scope opened by `Dcore.scope()`: what is read once for an HTTP request, by key.
 */
export type IScopeMemory = Map<string, unknown>;
