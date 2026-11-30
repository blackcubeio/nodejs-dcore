/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Author as AuthorModel } from '../models/author';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Author: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Author`).
 */
export class Author extends AsEntity(AuthorModel) {
}
