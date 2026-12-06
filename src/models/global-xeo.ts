/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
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
import { BaseGlobalXeo } from './base-global-xeo';
import { ElasticQuery } from './elastic-query';

/**
 * GlobalXeo model — XEO level 1, the site-wide configuration of a host (`Blackcube\Dcore\Models\GlobalXeo`). Its
 * primary key is the host and the kind: one GlobalXeo of a kind for a host.
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
export class GlobalXeo extends WithScopedQuery(BaseGlobalXeo) {
    /**
     * The id of the elastic schema of the GlobalXeo. Answered by the elastic properties of the model, as its setter.
     */
    declare getElasticSchemaId: () => unknown;

    declare setElasticSchemaId: (elasticSchemaId: unknown) => void;

    static override query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass: IModelSource<TRecord> | null = null): IScopedQuery<TRecord> {
        return ElasticQuery.create((modelClass ?? this) as unknown as IModelSource<AbstractElasticActiveRecord>) as unknown as IScopedQuery<TRecord>;
    }
}
