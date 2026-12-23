/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PopulateProperty } from '@blackcube/active-record';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { BaseElasticSchema } from './base-elastic-schema';

/**
 * ElasticSchema model (`Blackcube\Dcore\Models\ElasticSchema`). Its dates are the ones of the elastic schema of
 * `@blackcube/active-record`, set there.
 */
@ResetQueryCacheOnWrite()
@PopulateProperty()
export class ElasticSchema extends WithScopedQuery(BaseElasticSchema) {
}
