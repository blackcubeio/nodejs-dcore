/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { DataReader, type IRow } from '@blackcube/query';

/**
 * Empty data reader given by `each()` when the query must emulate its execution
 * (`Blackcube\Dcore\Data\EmptyDataReader`): it never touches the database, going through it gives nothing and
 * counting it gives zero.
 */
export class EmptyDataReader<T = IRow> extends DataReader<T> {
    constructor() {
        super(async () => await Promise.resolve([]));
    }
}
