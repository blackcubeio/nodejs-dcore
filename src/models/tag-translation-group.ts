/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { DefaultDateTimeOnInsert, PopulateProperty, SetDateTimeOnUpdate } from '@blackcube/active-record';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { BaseTagTranslationGroup } from './base-tag-translation-group';

/**
 * TagTranslationGroup model (`Blackcube\Dcore\Models\TagTranslationGroup`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
@PopulateProperty()
export class TagTranslationGroup extends WithScopedQuery(BaseTagTranslationGroup) {
}
