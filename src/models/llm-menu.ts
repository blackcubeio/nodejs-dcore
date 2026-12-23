/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    type AbstractActiveRecord,
    type AbstractHazeltreeActiveRecord,
    DefaultDateTimeOnInsert,
    type IModelSource,
    SetDateTimeOnUpdate,
} from '@blackcube/active-record';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { BaseLlmMenu } from './base-llm-menu';
import { HazeltreeQuery } from './hazeltree-query';

/**
 * LlmMenu model — navigation given to the LLMs, with a tree structure (`Blackcube\Dcore\Models\LlmMenu`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
export class LlmMenu extends WithScopedQuery(BaseLlmMenu) {
    static override query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass: IModelSource<TRecord> | null = null): IScopedQuery<TRecord> {
        return HazeltreeQuery.create((modelClass ?? this) as unknown as IModelSource<AbstractHazeltreeActiveRecord>) as unknown as IScopedQuery<TRecord>;
    }
}
