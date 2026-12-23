/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { TagAuthor as TagAuthorModel } from '../models/tag-author';
import { AsEntity } from './entity.mixin';

/**
 * Front-office TagAuthor: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\TagAuthor`).
 */
export class TagAuthor extends AsEntity(TagAuthorModel) {
}
