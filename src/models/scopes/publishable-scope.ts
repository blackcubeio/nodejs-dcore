/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    ConnectionProvider,
    type IActiveRecordConstructor,
    type IScopableQuery,
    type IScope,
    type IScopeParameters,
    isHazeltree,
} from '@blackcube/active-record';
import { Expression, type ICondition, Query } from '@blackcube/query';
import { Dcore } from '../../dcore';
import type { IScoped } from '../../interfaces/query.interfaces';

/**
 * Filter by publishability across the hazeltree ancestor chain
 * (`Blackcube\Dcore\Models\Scopes\PublishableScope`).
 *
 * Excludes elements whose ancestors are inactive or outside date range. Falls back to `AvailableScope` if the model
 * has no hazeltree.
 */
export class PublishableScope implements IScope {
    static name(): string {
        return 'publishable';
    }

    process(query: IScopableQuery, modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        const publishable = (parameters?.value('publishable') ?? true) as boolean;
        const model = new modelClass();

        if (isHazeltree(model) === false) {
            (query as IScopableQuery & IScoped).available({ available: publishable });
        } else {
            const preview = Dcore.isConfigured() === true ? Dcore.previewManager() : null;
            const isPreviewActive = preview !== null && preview.isActive() === true;
            const simulateDate = isPreviewActive === true ? preview?.getSimulateDate() ?? null : null;

            if (isPreviewActive === false || simulateDate !== null) {
                const hasDates = typeof Reflect.get(modelClass.prototype as object, 'getDateStart') === 'function'
                    && typeof Reflect.get(modelClass.prototype as object, 'getDateEnd') === 'function';
                const referenceDate = query.getState('referenceDate') as string | null;
                const ancestorConditions: ICondition[] = [];
                let dateReference = new Expression('NOW()');

                if (simulateDate !== null) {
                    dateReference = new Expression(':pubDate', { ':pubDate': simulateDate });
                } else if (referenceDate !== null) {
                    dateReference = new Expression(':pubDate', { ':pubDate': referenceDate });
                }

                if (isPreviewActive === false) {
                    ancestorConditions.push({ 'ancestors.[[active]]': 0 });
                }
                if (hasDates === true) {
                    ancestorConditions.push(['and', ['is not', 'ancestors.[[dateStart]]', null], ['>', 'ancestors.[[dateStart]]', dateReference]]);
                    ancestorConditions.push(['and', ['is not', 'ancestors.[[dateEnd]]', null], ['<', 'ancestors.[[dateEnd]]', dateReference]]);
                }

                if (ancestorConditions.length > 0) {
                    const tableName = model.tableName();
                    const [first] = query.getFrom();
                    const qualifier = first !== undefined && typeof first[0] === 'string' ? first[0] : tableName;
                    const ancestorsQuery = new Query(ConnectionProvider.get())
                        .from({ ancestors: tableName })
                        .select(new Expression('1'))
                        .andWhere(new Expression(`ancestors.[[left]] <= ${qualifier}.[[left]] AND ancestors.[[right]] >= ${qualifier}.[[right]]`))
                        .andWhere(ancestorConditions.length === 1 ? ancestorConditions[0] : ['or', ...ancestorConditions]);

                    query.andWhere([publishable === true ? 'not exists' : 'exists', ancestorsQuery]);
                }
            }
        }
    }
}
