/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IActiveRecordConstructor, IScopableQuery, IScope, IScopeParameters } from '@blackcube/active-record';

/**
 * Filter by active flag (`Blackcube\Dcore\Models\Scopes\ActiveScope`).
 *
 * Skips silently if the model has no `active` property.
 */
export class ActiveScope implements IScope {
    static name(): string {
        return 'active';
    }

    process(query: IScopableQuery, modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        if ('active' in new modelClass()) {
            query.andWhere({ active: parameters?.value('active') ?? true });
        }
    }
}
