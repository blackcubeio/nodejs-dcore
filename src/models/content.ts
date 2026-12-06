/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    type AbstractActiveRecord,
    type AbstractHazeltreeElasticActiveRecord,
    DefaultDateTimeOnInsert,
    type IModelSource,
    SetDateTimeOnUpdate,
} from '@blackcube/active-record';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { BaseContent } from './base-content';
import { ElasticHazeltreeQuery } from './elastic-hazeltree-query';

/**
 * Content model — a content with a tree structure and elastic properties (`Blackcube\Dcore\Models\Content`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
export class Content extends WithScopedQuery(BaseContent) {
    /**
     * The id of the elastic schema of the content. Answered by the elastic properties of the model, as its setter.
     */
    declare getElasticSchemaId: () => unknown;

    declare setElasticSchemaId: (elasticSchemaId: unknown) => void;

    static override query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass: IModelSource<TRecord> | null = null): IScopedQuery<TRecord> {
        return ElasticHazeltreeQuery.create((modelClass ?? this) as unknown as IModelSource<AbstractHazeltreeElasticActiveRecord>) as unknown as IScopedQuery<TRecord>;
    }

    /**
     * The values of the elastic properties of the content, by name.
     */
    getData(): Record<string, unknown> {
        return this.getElasticValues();
    }

    /**
     * The path of the content in the tree.
     */
    getTreePath(): string | null {
        return this.getPath();
    }
}
