/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractElasticActiveRecord, AbstractElasticQuery, type IModelSource } from '@blackcube/active-record';
import { Scoped } from './scoped.mixin';

/**
 * Query with elastic JSON virtual column support (`Blackcube\Dcore\Models\ElasticQuery`).
 */
export class ElasticQuery<TModel extends AbstractElasticActiveRecord = AbstractElasticActiveRecord> extends Scoped(AbstractElasticQuery)<TModel> {
    declare static create: <TRecord extends AbstractElasticActiveRecord>(modelClass: IModelSource<TRecord>) => ElasticQuery<TRecord>;
}
