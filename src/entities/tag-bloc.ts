/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { TagBloc as TagBlocModel } from '../models/tag-bloc';
import { AsEntity } from './entity.mixin';

/**
 * Front-office TagBloc: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\TagBloc`).
 */
export class TagBloc extends AsEntity(TagBlocModel) {
}
