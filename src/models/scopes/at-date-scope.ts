/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IActiveRecordConstructor, IScopableQuery, IScope, IScopeParameters } from '@blackcube/active-record';

/**
 * Store a reference date in query state (`Blackcube\Dcore\Models\Scopes\AtDateScope`).
 *
 * Used by `AvailableScope` and `PublishableScope` to compare `dateStart` and `dateEnd` against a specific date
 * instead of `NOW()`.
 */
export class AtDateScope implements IScope {
    static name(): string {
        return 'atDate';
    }

    process(query: IScopableQuery, _modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        const date = parameters?.value('date') ?? null;

        if (date !== null) {
            query.setState('referenceDate', date);
        }
    }
}
