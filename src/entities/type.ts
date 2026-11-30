/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Type as TypeModel } from '../models/type';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Type: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Type`).
 */
export class Type extends AsEntity(TypeModel) {
}
