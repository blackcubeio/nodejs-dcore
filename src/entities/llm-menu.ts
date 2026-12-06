/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { LlmMenu as LlmMenuModel } from '../models/llm-menu';
import { AsEntity } from './entity.mixin';

/**
 * Front-office LlmMenu: queries cached for one hour (`Blackcube\Dcore\Entities\LlmMenu`). Its table has no
 * `active` column: the query is not limited to publishable rows.
 */
export class LlmMenu extends AsEntity(LlmMenuModel, false) {
}
