/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ReusableDependency } from './reusable-dependency';

/**
 * Per-table cache dependency factory (`Blackcube\Dcore\Helpers\QueryCache`).
 *
 * Each table gets a `ReusableDependency` tracking MAX(dateUpdate), under the key `dcore.dep.<table>`. The queries of
 * dcore call `forTable()` themselves when they are run.
 */
export class QueryCache {
    /**
     * The cache dependency of a single table.
     *
     * @param tableName raw table name (`'{{%contents}}'`)
     */
    static forTable(tableName: string): ReusableDependency {
        const clean = tableName.replaceAll('{{%', '').replaceAll('}}', '');

        return new ReusableDependency(`dcore.dep.${clean}`, tableName);
    }
}
