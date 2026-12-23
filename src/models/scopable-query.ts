/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    type AbstractActiveRecord,
    AbstractElasticActiveRecord,
    type AbstractHazeltreeElasticActiveRecord,
    AbstractScopableQuery,
    type IModelSource,
    isHazeltree,
} from '@blackcube/active-record';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { ElasticHazeltreeQuery } from './elastic-hazeltree-query';
import { ElasticQuery } from './elastic-query';
import { HazeltreeQuery } from './hazeltree-query';
import { Scoped } from './scoped.mixin';

/**
 * Base scoped query with column qualification, caching, and dynamic scopes
 * (`Blackcube\Dcore\Models\ScopableQuery`).
 *
 * Three other classes add elastic and/or hazeltree capabilities:
 *   ElasticQuery            — JSON virtual columns
 *   HazeltreeQuery          — tree navigation
 *   ElasticHazeltreeQuery   — both
 *
 * Registered scopes: active, language, atDate, available, publishable, cache.
 *
 * In the PHP the three other classes extend this one; here each of the four extends the class of
 * `@blackcube/active-record` that has its capabilities, and takes what dcore adds from the `Scoped` mixin. What asks
 * for a `ScopableQuery` in the PHP asks for an `IScopedQuery` here.
 */
export class ScopableQuery<TModel extends AbstractActiveRecord = AbstractActiveRecord> extends Scoped(AbstractScopableQuery)<TModel> {
    declare static create: <TRecord extends AbstractActiveRecord>(modelClass: IModelSource<TRecord>) => ScopableQuery<TRecord>;

    /**
     * Auto-detect model capabilities and create the appropriate query class.
     */
    static createFor<TRecord extends AbstractActiveRecord>(modelClass: IModelSource<TRecord>): IScopedQuery<TRecord> {
        const model = typeof modelClass === 'function' ? new modelClass() : modelClass;
        const className = model.constructor as new () => TRecord;
        const hasElastic = model instanceof AbstractElasticActiveRecord;
        const hasHazeltree = isHazeltree(model) === true;
        let query: unknown;

        if (hasElastic === true && hasHazeltree === true) {
            query = ElasticHazeltreeQuery.create(className as unknown as new () => AbstractHazeltreeElasticActiveRecord);
        } else if (hasElastic === true) {
            query = ElasticQuery.create(className as unknown as new () => AbstractElasticActiveRecord);
        } else if (hasHazeltree === true) {
            query = HazeltreeQuery.create(className);
        } else {
            query = ScopableQuery.create(className);
        }

        return query as IScopedQuery<TRecord>;
    }
}
