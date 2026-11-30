/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ContentTranslationGroup as ContentTranslationGroupModel } from '../models/content-translation-group';
import { AsEntity } from './entity.mixin';

/**
 * Front-office ContentTranslationGroup: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\ContentTranslationGroup`).
 */
export class ContentTranslationGroup extends AsEntity(ContentTranslationGroupModel) {
}
