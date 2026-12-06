/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ContentTag as ContentTagModel } from '../models/content-tag';
import { AsEntity } from './entity.mixin';

/**
 * Front-office ContentTag: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\ContentTag`).
 */
export class ContentTag extends AsEntity(ContentTagModel) {
}
