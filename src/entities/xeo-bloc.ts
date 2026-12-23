/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { XeoBloc as XeoBlocModel } from '../models/xeo-bloc';
import { AsEntity } from './entity.mixin';

/**
 * Front-office XeoBloc: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\XeoBloc`).
 */
export class XeoBloc extends AsEntity(XeoBlocModel) {
}
