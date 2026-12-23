/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord, IModelSource } from '@blackcube/active-record';
import { ModelKind } from '../enums/model-kind.enums';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import type { IMixinArguments } from '../internal/mixin';

/**
 * A class of Models the mixin is applied to: its query is a query of dcore.
 */
type IModelBase = (abstract new (...values: IMixinArguments) => AbstractActiveRecord) & {
    query(modelClass?: IModelSource | null): IScopedQuery;
};

/**
 * What the mixin gives the class it is applied to.
 */
export interface IEntityStatic {
    /**
     * A query of the Entities of the class: the publishable ones, kept in the cache for an hour.
     *
     * @param modelClass the class or the model the query is for, the class itself when absent
     */
    query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass?: IModelSource<TRecord> | null): IScopedQuery<TRecord>;
}

/**
 * The front-office Entity of a Model: its queries are limited to publishable rows and cached for one hour, and its
 * relations give Entities. The PHP writes this body in each class of `Blackcube\Dcore\Entities`.
 *
 *     export class Host extends AsEntity(HostModel) {
 *     }
 *
 *     export class LlmMenu extends AsEntity(LlmMenuModel, false) {
 *     }
 *
 * @param isPublishable `false` for an Entity whose queries are cached only, as `Entities\LlmMenu`
 */
export function AsEntity<TBase extends IModelBase>(Base: TBase, isPublishable = true): IEntityStatic & TBase {
    abstract class EntityRecord extends Base {
        protected modelKind: ModelKind = ModelKind.ENTITY;

        static query(modelClass: IModelSource | null = null): IScopedQuery {
            const query = super.query(modelClass ?? (this as unknown as IModelSource));

            return (isPublishable === true ? query.publishable() : query).cache({ ttl: 3600 });
        }
    }

    return EntityRecord as unknown as IEntityStatic & TBase;
}
