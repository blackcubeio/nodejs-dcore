/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Xeo as XeoModel } from '../models/xeo';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Xeo: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Xeo`).
 */
export class Xeo extends AsEntity(XeoModel) {
}
