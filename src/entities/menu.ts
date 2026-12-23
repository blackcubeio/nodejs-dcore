/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Menu as MenuModel } from '../models/menu';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Menu: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Menu`).
 */
export class Menu extends AsEntity(MenuModel) {
}
