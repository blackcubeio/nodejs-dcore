/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractHazeltreeElasticActiveRecord, AbstractHazeltreeElasticQuery, type IModelSource } from '@blackcube/active-record';
import { Scoped } from './scoped.mixin';

/**
 * Query with both elastic JSON virtual columns and tree navigation
 * (`Blackcube\Dcore\Models\ElasticHazeltreeQuery`).
 */
export class ElasticHazeltreeQuery<TModel extends AbstractHazeltreeElasticActiveRecord = AbstractHazeltreeElasticActiveRecord> extends Scoped(AbstractHazeltreeElasticQuery)<TModel> {
    declare static create: <TRecord extends AbstractHazeltreeElasticActiveRecord>(modelClass: IModelSource<TRecord>) => ElasticHazeltreeQuery<TRecord>;
}
