/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IActiveRecordConstructor, IScopableQuery, IScope, IScopeParameters } from '@blackcube/active-record';
import { Expression } from '@blackcube/query';
import { Dcore } from '../../dcore';
import type { IScoped } from '../../interfaces/query.interfaces';

/**
 * Filter by active + dateStart/dateEnd range (`Blackcube\Dcore\Models\Scopes\AvailableScope`).
 *
 * Preview mode: bypasses active filter, optionally simulates a date. Falls back to `ActiveScope` if the model has
 * no date columns.
 */
export class AvailableScope implements IScope {
    static name(): string {
        return 'available';
    }

    process(query: IScopableQuery, modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        const available = (parameters?.value('available') ?? true) as boolean;
        const preview = Dcore.isConfigured() === true ? Dcore.previewManager() : null;
        const isPreviewActive = preview !== null && preview.isActive() === true;
        const simulateDate = isPreviewActive === true ? preview?.getSimulateDate() ?? null : null;

        if (isPreviewActive === false || simulateDate !== null) {
            const hasDates = typeof Reflect.get(modelClass.prototype as object, 'getDateStart') === 'function'
                && typeof Reflect.get(modelClass.prototype as object, 'getDateEnd') === 'function';

            if (isPreviewActive === false) {
                (query as IScopableQuery & IScoped).active({ active: available });
            }

            if (hasDates === true) {
                const referenceDate = query.getState('referenceDate') as string | null;
                let dateExpression = new Expression('NOW()');

                if (simulateDate !== null) {
                    dateExpression = new Expression(':refDate', { ':refDate': simulateDate });
                } else if (referenceDate !== null) {
                    dateExpression = new Expression(':refDate', { ':refDate': referenceDate });
                }

                if (available === true) {
                    query
                        .andWhere(['or', { dateStart: null }, ['<=', 'dateStart', dateExpression]])
                        .andWhere(['or', { dateEnd: null }, ['>=', 'dateEnd', dateExpression]]);
                } else {
                    query.andWhere(['or', ['>', 'dateStart', dateExpression], ['<', 'dateEnd', dateExpression]]);
                }
            }
        }
    }
}
