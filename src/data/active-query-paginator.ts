/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord, ActiveQuery } from '@blackcube/active-record';
import { phpInteger } from '@blackcube/php-js-toolkit';
import { InvalidArgumentError, LogicError } from '@blackcube/query';
import { PageToken } from './page-token';

/**
 * Paginator over an ActiveQuery, by page number (`Blackcube\Dcore\Data\ActiveQueryPaginator`, a paginator of
 * yiisoft/data). It is immutable: each `with…()` gives another paginator, over the same query.
 *
 * What reads the database is a promise: the count of the rows, read once, and what is worked out from it.
 */
export class ActiveQueryPaginator<TRecord extends AbstractActiveRecord = AbstractActiveRecord> {
    /** Page size that is used in case it is not set explicitly (`PaginatorInterface::DEFAULT_PAGE_SIZE`). */
    static readonly DEFAULT_PAGE_SIZE = 10;

    protected currentPage = 1;

    protected pageSize = ActiveQueryPaginator.DEFAULT_PAGE_SIZE;

    protected totalCount: number | null = null;

    protected token: PageToken | null = null;

    constructor(
        protected query: ActiveQuery<TRecord>,
    ) {
    }

    getCurrentPage(): number {
        return this.currentPage;
    }

    async getCurrentPageSize(): Promise<number> {
        const totalPages = await this.getTotalPages();
        let currentPageSize = 0;

        if (this.currentPage <= totalPages) {
            if (totalPages === 1) {
                currentPageSize = await this.getTotalItems();
            } else if (this.currentPage < totalPages) {
                currentPageSize = this.pageSize;
            } else {
                currentPageSize = await this.getTotalItems() - this.getOffset();
            }
        }

        return currentPageSize;
    }

    /**
     * @throws LogicError always: filtering is not supported
     */
    getFilter(): never {
        throw new LogicError('Filtering is not supported.');
    }

    async getNextToken(): Promise<PageToken | null> {
        let token: PageToken | null = null;

        if (await this.isOnLastPage() === false) {
            token = PageToken.next(String(this.currentPage + 1));
        }

        return token;
    }

    getOffset(): number {
        return this.pageSize * (this.currentPage - 1);
    }

    getPageSize(): number {
        return this.pageSize;
    }

    getPreviousToken(): PageToken | null {
        let token: PageToken | null = null;

        if (this.isOnFirstPage() === false) {
            token = PageToken.previous(String(this.currentPage - 1));
        }

        return token;
    }

    getSort(): null {
        return null;
    }

    getToken(): PageToken | null {
        return this.token;
    }

    async getTotalItems(): Promise<number> {
        if (this.totalCount === null) {
            this.totalCount = Number(await this.query.count());
        }

        return this.totalCount;
    }

    async getTotalPages(): Promise<number> {
        return Math.max(1, Math.ceil(await this.getTotalItems() / this.pageSize));
    }

    isFilterable(): boolean {
        return false;
    }

    isOnFirstPage(): boolean {
        return this.currentPage === 1;
    }

    async isOnLastPage(): Promise<boolean> {
        return this.currentPage >= await this.getTotalPages();
    }

    async isPaginationRequired(): Promise<boolean> {
        return await this.getTotalPages() > 1;
    }

    isSortable(): boolean {
        return false;
    }

    async nextPage(): Promise<this | null> {
        const token = await this.getNextToken();
        let page: this | null = null;

        if (token !== null) {
            page = this.withToken(token);
        }

        return page;
    }

    previousPage(): this | null {
        const token = this.getPreviousToken();
        let page: this | null = null;

        if (token !== null) {
            page = this.withToken(token);
        }

        return page;
    }

    /**
     * The records of the current page, one by one; none beyond the last page.
     */
    async *read(): AsyncGenerator<TRecord> {
        if (this.currentPage <= await this.getTotalPages()) {
            yield* this.query
                .limit(this.pageSize)
                .offset(this.getOffset())
                .each();
        }
    }

    /**
     * The first record of the current page; `null` beyond the last page, or without a row.
     */
    async readOne(): Promise<TRecord | null> {
        let item: TRecord | null = null;

        if (this.currentPage <= await this.getTotalPages()) {
            item = await this.query
                .limit(1)
                .offset(this.getOffset())
                .one();
        }

        return item;
    }

    /**
     * @throws InvalidArgumentError when the page is below 1
     */
    withCurrentPage(page: number): this {
        if (page < 1) {
            throw new InvalidArgumentError('Current page should be at least 1.');
        }

        const clone = this.clone();

        clone.currentPage = page;
        clone.token = PageToken.next(String(page));

        return clone;
    }

    /**
     * @throws LogicError always: filtering is not supported
     */
    withFilter(_filter: unknown): never {
        throw new LogicError('Filtering is not supported.');
    }

    /**
     * @throws InvalidArgumentError when the size is below 1
     */
    withPageSize(pageSize: number): this {
        if (pageSize < 1) {
            throw new InvalidArgumentError('Page size should be at least 1.');
        }

        const clone = this.clone();

        clone.pageSize = pageSize;

        return clone;
    }

    /**
     * @throws LogicError always: sorting is not supported
     */
    withSort(_sort: unknown): never {
        throw new LogicError('Sorting is not supported.');
    }

    withToken(token: PageToken | null): this {
        const clone = this.clone();

        clone.token = token;

        if (token !== null) {
            clone.currentPage = Number(phpInteger(token.value));
        }

        return clone;
    }

    /**
     * Another paginator over the same query, with what this one holds: its page, its size, its token and its count.
     */
    protected clone(): this {
        const clone = Object.create(Object.getPrototypeOf(this) as object) as this;

        clone.query = this.query;
        clone.currentPage = this.currentPage;
        clone.pageSize = this.pageSize;
        clone.totalCount = this.totalCount;
        clone.token = this.token;

        return clone;
    }
}
