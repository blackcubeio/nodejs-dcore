/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IActiveRecordConstructor, IScopableQuery, IScope, IScopeParameters } from '@blackcube/active-record';

/**
 * Enable query-level caching via state (`Blackcube\Dcore\Models\Scopes\CacheScope`).
 *
 * Stores `cacheEnabled`, `cacheTtl` and `cacheDependency` in query state: `one()`, `all()` and `scalar()` read these
 * to cache results.
 */
export class CacheScope implements IScope {
    static name(): string {
        return 'cache';
    }

    process(query: IScopableQuery, _modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        query.setState('cacheEnabled', true);
        query.setState('cacheTtl', parameters?.value('ttl') ?? null);
        query.setState('cacheDependency', parameters?.value('dependency') ?? null);
    }
}
