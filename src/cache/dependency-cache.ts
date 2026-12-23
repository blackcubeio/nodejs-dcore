/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { ICache } from '@blackcube/active-record';
import type { ICacheDependency, IDependencyCache } from '../interfaces/cache.interfaces';

/**
 * What is kept under a key: the value, and the data of its dependency when the value was kept.
 */
interface IKept<TValue> {
    value: TValue;
    hasDependency: boolean;
    dependencyData: unknown;
}

/**
 * The cache of dcore over a cache of `@blackcube/active-record` — the memory of the process, Redis or any other
 * (`Yiisoft\Cache\Cache` over its PSR-16 handler): a value is read or computed in one call, and is kept with the
 * data of what it depends on.
 *
 *     const cache = new DependencyCache(new MemoryCache());
 *     const rows = await cache.getOrSet('dcore.contents.one', async () => await command.queryOne(), 3600, dependency);
 *
 * As in the PHP, a value of `null` is not served from the cache: it is computed again each time.
 */
export class DependencyCache implements IDependencyCache {
    /**
     * @param handler where the values are kept
     * @param prefix what goes before each key: the PHP keeps its own entries in the same server, under the same
     * keys without it
     */
    constructor(
        protected readonly handler: ICache,
        protected readonly prefix = '',
    ) {
    }

    async getOrSet<TValue>(name: string, callable: () => Promise<TValue>, ttl: number | null = null, dependency: ICacheDependency | null = null): Promise<TValue> {
        const key = `${this.prefix}${name}`;
        const kept = await this.handler.get<IKept<TValue>>(key);
        let value: TValue | null = null;

        if (kept !== null && await this.isChanged(kept, dependency) === false) {
            value = kept.value ?? null;
        }

        if (value === null) {
            const computed = await callable();
            const keeping: IKept<TValue> = {
                value: computed,
                hasDependency: dependency !== null,
                dependencyData: dependency === null ? null : await dependency.generateDependencyData(),
            };

            await this.handler.set(key, keeping, ttl);
            value = computed;
        }

        return value as TValue;
    }

    async remove(name: string): Promise<void> {
        await this.handler.delete(`${this.prefix}${name}`);
    }

    /**
     * Whether what a kept value depends on is no longer what it was. A value kept with a dependency and read
     * without one cannot be told: it is taken as changed.
     */
    protected async isChanged<TValue>(kept: IKept<TValue>, dependency: ICacheDependency | null): Promise<boolean> {
        let isChanged = false;

        if (kept.hasDependency === true) {
            isChanged = dependency === null || kept.dependencyData !== await dependency.generateDependencyData();
        }

        return isChanged;
    }
}
