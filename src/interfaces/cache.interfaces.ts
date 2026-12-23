/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * What a cached value depends on (`Yiisoft\Cache\Dependency\Dependency`): its data is kept with the value, and the
 * value is dropped as soon as the data is no longer the same.
 */
export interface ICacheDependency {
    /**
     * The data the cached value depends on, as it is now: plain data, compared with `===`.
     */
    generateDependencyData(): Promise<unknown>;
}

/**
 * The cache of dcore (`Yiisoft\Cache\CacheInterface`): a value is read from it, or computed and kept in it, in
 * one call, and can depend on something.
 */
export interface IDependencyCache {
    /**
     * The value kept under a key; when there is none — or when its time is over, or when its dependency changed —
     * the value the callable gives, which is kept.
     *
     * @param ttl for how many seconds; `null` (when absent) for as long as the cache lives
     * @param dependency what the value depends on; `null` (when absent) for nothing
     */
    getOrSet<TValue>(key: string, callable: () => Promise<TValue>, ttl?: number | null, dependency?: ICacheDependency | null): Promise<TValue>;

    /**
     * Drop the value kept under a key.
     */
    remove(key: string): Promise<void>;
}
