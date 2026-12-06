/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { GlobalXeo as GlobalXeoModel } from '../models/global-xeo';
import { AsEntity } from './entity.mixin';

/**
 * Front-office GlobalXeo: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\GlobalXeo`).
 */
export class GlobalXeo extends AsEntity(GlobalXeoModel) {
}
