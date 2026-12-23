/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Slug as SlugModel } from '../models/slug';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Slug: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Slug`).
 */
export class Slug extends AsEntity(SlugModel) {
}
