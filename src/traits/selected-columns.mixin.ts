/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractElasticActiveRecord } from '@blackcube/active-record';
import type { IRow } from '@blackcube/query';
import type { IMixinArguments } from '../internal/mixin';

/**
 * A class of elastic records the mixin is applied to.
 */
type IElasticRecordBase = abstract new (...values: IMixinArguments) => AbstractElasticActiveRecord;

/**
 * Lets a query select more than the columns of the table (`Yiisoft\ActiveRecord\Trait\MagicPropertiesTrait`): a
 * selected expression, such as the `relevance` of `SearchHelper`, is read on the record under its name. It is no
 * property of the record: it is not saved. An elastic record of `@blackcube/active-record` refuses it otherwise.
 *
 *     export abstract class BaseBloc extends WithSelectedColumns(WithModelKind(AbstractElasticActiveRecord)) { … }
 */
export function WithSelectedColumns<TBase extends IElasticRecordBase>(Base: TBase): TBase {
    abstract class SelectingRecord extends Base {
        override populateRecord(row: IRow): this {
            const names = this.propertyNames();
            const columns = Object.entries(row).filter(([name]) => names.includes(name) === true);
            const selected = Object.entries(row).filter(([name]) => names.includes(name) === false);

            super.populateRecord(Object.fromEntries(columns));

            for (const [name, value] of selected) {
                Object.defineProperty(this, name, { configurable: true, enumerable: true, value, writable: true });
            }

            if (selected.length > 0) {
                this.assignOldValues({ ...this.oldValues(), ...Object.fromEntries(selected) });
            }

            return this;
        }
    }

    return SelectingRecord;
}
