/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Language as LanguageModel } from '../models/language';
import { AsEntity } from './entity.mixin';

/**
 * Front-office Language: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\Language`).
 */
export class Language extends AsEntity(LanguageModel) {
}
