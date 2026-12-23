/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ContentBloc as ContentBlocModel } from '../models/content-bloc';
import { AsEntity } from './entity.mixin';

/**
 * Front-office ContentBloc: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\ContentBloc`).
 */
export class ContentBloc extends AsEntity(ContentBlocModel) {
}
