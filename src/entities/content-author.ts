/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ContentAuthor as ContentAuthorModel } from '../models/content-author';
import { AsEntity } from './entity.mixin';

/**
 * Front-office ContentAuthor: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\ContentAuthor`).
 */
export class ContentAuthor extends AsEntity(ContentAuthorModel) {
}
