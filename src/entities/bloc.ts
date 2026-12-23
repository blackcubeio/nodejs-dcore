/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Bloc as BlocModel } from '../models/bloc';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Bloc: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Bloc`).
 */
export class Bloc extends AsEntity(BlocModel) {
}
