/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { DefaultDateTimeOnInsert, PopulateProperty, SetDateTimeOnUpdate } from '@blackcube/active-record';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { BaseAuthor } from './base-author';

/**
 * Author model (`Blackcube\Dcore\Models\Author`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
@PopulateProperty()
export class Author extends WithScopedQuery(BaseAuthor) {
}
