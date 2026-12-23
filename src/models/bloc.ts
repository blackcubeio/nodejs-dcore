/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    type AbstractActiveRecord,
    type AbstractElasticActiveRecord,
    DefaultDateTimeOnInsert,
    type IModelSource,
    SetDateTimeOnUpdate,
} from '@blackcube/active-record';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { BaseBloc } from './base-bloc';
import { ElasticQuery } from './elastic-query';

/**
 * Bloc model — a bloc of elastic properties (`Blackcube\Dcore\Models\Bloc`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
export class Bloc extends WithScopedQuery(BaseBloc) {
    /**
     * The id of the elastic schema of the bloc. Answered by the elastic properties of the model, as its setter.
     */
    declare getElasticSchemaId: () => unknown;

    declare setElasticSchemaId: (elasticSchemaId: unknown) => void;

    static override query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass: IModelSource<TRecord> | null = null): IScopedQuery<TRecord> {
        return ElasticQuery.create((modelClass ?? this) as unknown as IModelSource<AbstractElasticActiveRecord>) as unknown as IScopedQuery<TRecord>;
    }

    /**
     * The values of the elastic properties of the bloc, by name.
     */
    getData(): Record<string, unknown> {
        return this.getElasticValues();
    }
}
