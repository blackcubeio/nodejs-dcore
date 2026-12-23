/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Parameter as ParameterModel } from '../models/parameter';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Parameter: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Parameter`).
 */
export class Parameter extends AsEntity(ParameterModel) {
}
