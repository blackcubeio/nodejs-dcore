/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, AbstractHazeltreeQuery, type IModelSource } from '@blackcube/active-record';
import { Scoped } from './scoped.mixin';

/**
 * Query with tree navigation support (`Blackcube\Dcore\Models\HazeltreeQuery`).
 */
export class HazeltreeQuery<TModel extends AbstractActiveRecord = AbstractActiveRecord> extends Scoped(AbstractHazeltreeQuery)<TModel> {
    declare static create: <TRecord extends AbstractActiveRecord>(modelClass: IModelSource<TRecord>) => HazeltreeQuery<TRecord>;
}
