/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord, ActiveQuery, ILink, IModelSource } from '@blackcube/active-record';
import type { IKinded } from '../interfaces/model.interfaces';
import type { IMixinArguments } from '../internal/mixin';
import { ScopableQuery } from '../models/scopable-query';

/**
 * A class of records of dcore the mixin is applied to: a `BaseXxx`.
 */
type IKindedRecordBase = abstract new (...values: IMixinArguments) => AbstractActiveRecord & IKinded;

/**
 * What the mixin gives the class it is applied to: its query is a query of dcore.
 */
export interface IScopedQueryStatic {
    /**
     * A query of the models of the class, with the scopes of dcore.
     *
     * @param modelClass the class or the model the query is for, the class itself when absent
     */
    query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass?: IModelSource<TRecord> | null): ScopableQuery<TRecord>;
}

/**
 * Gives a Model its query of dcore and its relation queries (`Blackcube\Dcore\Traits\ScopedQueryTrait`).
 *
 *     export class Host extends WithScopedQuery(BaseHost) { … }
 *
 * - `query()` is a `ScopableQuery` with the six scopes;
 * - the query of a relation is the one `ScopableQuery.createFor()` gives the related class; read from an Entity, it
 *   is marked `deferPublishable`: it is made publishable when it is built.
 *
 * The class of the same kind as the caller, which the PHP works out in `fqcn()`, is asked to the `Registry`.
 */
export function WithScopedQuery<TBase extends IKindedRecordBase>(Base: TBase): IScopedQueryStatic & TBase {
    abstract class ScopedRecord extends Base {
        static query(modelClass: IModelSource | null = null): ScopableQuery {
            return ScopableQuery.create(modelClass ?? (this as unknown as IModelSource));
        }

        protected override createRelationQuery<TRecord extends AbstractActiveRecord>(modelClass: IModelSource<TRecord>, link: ILink, multiple: boolean): ActiveQuery<TRecord> {
            const query = ScopableQuery.createFor(modelClass).primaryModel(this).link(link).multiple(multiple);

            if (this.isEntityKind() === true) {
                query.setState('deferPublishable', true);
            }

            return query;
        }
    }

    return ScopedRecord as unknown as IScopedQueryStatic & TBase;
}
