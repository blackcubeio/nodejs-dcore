/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ActiveQuery } from '@blackcube/active-record';
import { type Connection, type IExpressionBuilderConstructor, type IExpressionConstructor, QueryExpressionBuilder } from '@blackcube/query';
import { ElasticHazeltreeQuery } from '../models/elastic-hazeltree-query';
import { ElasticQuery } from '../models/elastic-query';
import { HazeltreeQuery } from '../models/hazeltree-query';
import { ScopableQuery } from '../models/scopable-query';

/**
 * Single home of the query classes the query builder must know how to embed as sub-queries
 * (`Blackcube\Dcore\Helpers\QueryExpressions`). Defined once here so every consumer (ssr, apps, test helpers)
 * inherits the same list: the binding of the application registers it on its connection, the test helpers call
 * `register()` on theirs.
 */
export class QueryExpressions {
    static readonly BUILDERS = new Map<IExpressionConstructor, IExpressionBuilderConstructor>([
        [ActiveQuery, QueryExpressionBuilder],
        [ScopableQuery, QueryExpressionBuilder],
        [ElasticQuery, QueryExpressionBuilder],
        [ElasticHazeltreeQuery, QueryExpressionBuilder],
        [HazeltreeQuery, QueryExpressionBuilder],
    ]);

    static register(connection: Connection): void {
        connection.getQueryBuilder().setExpressionBuilders(this.BUILDERS);
    }
}
