/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Content as ContentModel } from '../models/content';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Content: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Content`).
 */
export class Content extends AsEntity(ContentModel) {
}
