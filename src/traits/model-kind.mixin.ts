/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord } from '@blackcube/active-record';
import { ModelKind } from '../enums/model-kind.enums';
import type { IKinded } from '../interfaces/model.interfaces';
import type { IMixinArguments } from '../internal/mixin';

/**
 * A class of records the mixin is applied to.
 */
type IRecordBase = abstract new (...values: IMixinArguments) => AbstractActiveRecord;

/**
 * What the mixin gives the instances of the class it is applied to.
 */
type IKindedBase = abstract new (...values: IMixinArguments) => IKinded;

/**
 * Identifies whether a record is a Model or an Entity (`Blackcube\Dcore\Traits\ModelKindTrait`). Applied on the
 * `BaseXxx` classes — a Model by default —, the Entities change the kind.
 *
 *     export abstract class BaseHost extends WithModelKind(MagicActiveRecord) { … }
 */
export function WithModelKind<TBase extends IRecordBase>(Base: TBase): TBase & IKindedBase {
    abstract class KindedRecord extends Base implements IKinded {
        protected modelKind: ModelKind = ModelKind.MODEL;

        isEntityKind(): boolean {
            return this.modelKind === ModelKind.ENTITY;
        }
    }

    return KindedRecord as unknown as TBase & IKindedBase;
}
