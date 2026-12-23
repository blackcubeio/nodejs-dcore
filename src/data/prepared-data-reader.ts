/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { BatchedDataReader } from '@blackcube/active-record';
import type { BatchQueryResult, IRow, Query } from '@blackcube/query';

/**
 * The models of a query read by batches, once its command was built a first time: building it lets the query be
 * marked for emulation — a relation through an empty pivot — and a marked query gives nothing, without a statement
 * sent. It is what `ScopableQuery::each()` does in the PHP before it reads.
 */
export class PreparedDataReader<T = IRow> extends BatchedDataReader<T> {
    /**
     * @param batchResult the batches the models are read from
     * @param query the query the batches are the ones of
     */
    constructor(
        batchResult: BatchQueryResult<T>,
        protected readonly query: Query,
    ) {
        super(batchResult);
    }

    override async *entries(): AsyncGenerator<[string | number, T]> {
        await this.query.beforeExecution();
        this.query.createCommand();

        if (this.query.shouldEmulateExecution() === false) {
            yield* super.entries();
        }
    }
}
