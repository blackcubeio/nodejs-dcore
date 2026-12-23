/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { TagTranslationGroup as TagTranslationGroupModel } from '../models/tag-translation-group';
import { AsEntity } from './entity.mixin';

/**
 * Front-office TagTranslationGroup: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\TagTranslationGroup`).
 */
export class TagTranslationGroup extends AsEntity(TagTranslationGroupModel) {
}
