/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { InvalidArgumentError, LogicError, SortDirection } from '@blackcube/query';
import { ActiveQueryPaginator } from '../src/data/active-query-paginator';
import { PageToken } from '../src/data/page-token';
import type { IScopedQuery } from '../src/interfaces/query.interfaces';
import { Parameter } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';

/**
 * A token as the PHP gave it.
 */
interface IMeasuredToken {
    value: string;
    isPrevious: boolean;
}

/**
 * What the PHP gave for a paginator: what it counts, where it stands, its tokens and what it reads.
 */
interface IMeasuredPaginator {
    currentPage: number;
    pageSize: number;
    offset: number;
    totalItems: number;
    totalPages: number;
    currentPageSize: number;
    isOnFirstPage: boolean;
    isOnLastPage: boolean;
    isPaginationRequired: boolean;
    token: IMeasuredToken | null;
    nextToken: IMeasuredToken | null;
    previousToken: IMeasuredToken | null;
    read: string[];
    readOne: string | null;
}

/**
 * An error as the PHP gave it: its class and its message.
 */
interface IMeasuredError {
    class: string;
    message: string;
}

type IPaginator = ActiveQueryPaginator<Parameter>;

/**
 * `Models/ActiveQueryPaginatorCest` of blackcube/dcore, case for case, on a real database; then the paginator
 * against what the PHP gave (`php-paginator.json`) over 25 parameters of one domain.
 */
dbDescribe('ActiveQueryPaginatorCest', () => {
    useDcoreTables();

    let testId = '';

    const createParameters = async (domain: string, count: number, from = 1): Promise<void> => {
        for (let i = from; i < from + count; i++) {
            const parameter = new Parameter();

            parameter.setDomain(domain);
            parameter.setName(`param_${String(i).padStart(3, '0')}`);
            parameter.setValue(`value_${i}`);
            await parameter.save();
        }
    };

    const createTestParameters = async (count: number): Promise<void> => {
        testId = `pag_${randomUUID()}`;
        await createParameters(testId, count);
    };

    const getTestQuery = (): IScopedQuery<Parameter> => Parameter.query().andWhere({ domain: testId });

    const items = async (paginator: IPaginator): Promise<Parameter[]> => {
        const read: Parameter[] = [];

        for await (const item of paginator.read()) {
            read.push(item);
        }

        return read;
    };

    it('testPaginatorWithEmptyQuery', async () => {
        testId = `pag_${randomUUID()}`;

        const paginator = new ActiveQueryPaginator(getTestQuery());

        expect(await paginator.getTotalItems()).toBe(0);
        expect(await paginator.getTotalPages()).toBe(1);
        expect(await paginator.getCurrentPageSize()).toBe(0);
        expect(paginator.isOnFirstPage()).toBe(true);
        expect(await paginator.isOnLastPage()).toBe(true);
        expect(await paginator.isPaginationRequired()).toBe(false);
        expect(await items(paginator)).toHaveLength(0);
    });

    it('testPaginatorWithSinglePage', async () => {
        await createTestParameters(5);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);

        expect(await paginator.getTotalItems()).toBe(5);
        expect(await paginator.getTotalPages()).toBe(1);
        expect(await paginator.getCurrentPageSize()).toBe(5);
        expect(paginator.isOnFirstPage()).toBe(true);
        expect(await paginator.isOnLastPage()).toBe(true);
        expect(await paginator.isPaginationRequired()).toBe(false);
        expect(await paginator.getNextToken()).toBeNull();
        expect(paginator.getPreviousToken()).toBeNull();
        expect(await items(paginator)).toHaveLength(5);
    });

    it('testPaginatorWithMultiplePages', async () => {
        await createTestParameters(25);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);

        expect(await paginator.getTotalItems()).toBe(25);
        expect(await paginator.getTotalPages()).toBe(3);
        expect(await paginator.isPaginationRequired()).toBe(true);

        expect(paginator.isOnFirstPage()).toBe(true);
        expect(await paginator.isOnLastPage()).toBe(false);
        expect(await paginator.getCurrentPageSize()).toBe(10);
        expect(paginator.getPreviousToken()).toBeNull();
        expect(await paginator.getNextToken()).not.toBeNull();
        expect(await items(paginator)).toHaveLength(10);
    });

    it('testPaginatorNavigation', async () => {
        await createTestParameters(25);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);

        expect(paginator.getCurrentPage()).toBe(1);
        expect(paginator.isOnFirstPage()).toBe(true);

        const page2 = await paginator.nextPage() as IPaginator;

        expect(page2).not.toBeNull();
        expect(page2.getCurrentPage()).toBe(2);
        expect(page2.isOnFirstPage()).toBe(false);
        expect(await page2.isOnLastPage()).toBe(false);
        expect(await page2.getCurrentPageSize()).toBe(10);
        expect(await items(page2)).toHaveLength(10);

        const page3 = await page2.nextPage() as IPaginator;

        expect(page3).not.toBeNull();
        expect(page3.getCurrentPage()).toBe(3);
        expect(page3.isOnFirstPage()).toBe(false);
        expect(await page3.isOnLastPage()).toBe(true);
        expect(await page3.getCurrentPageSize()).toBe(5);
        expect(await items(page3)).toHaveLength(5);

        expect(await page3.nextPage()).toBeNull();

        const backToPage2 = page3.previousPage() as IPaginator;

        expect(backToPage2).not.toBeNull();
        expect(backToPage2.getCurrentPage()).toBe(2);

        const backToPage1 = backToPage2.previousPage() as IPaginator;

        expect(backToPage1).not.toBeNull();
        expect(backToPage1.getCurrentPage()).toBe(1);
        expect(backToPage1.isOnFirstPage()).toBe(true);

        expect(backToPage1.previousPage()).toBeNull();
    });

    it('testWithCurrentPage', async () => {
        await createTestParameters(30);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);
        const page2 = paginator.withCurrentPage(2);

        expect(page2.getCurrentPage()).toBe(2);
        expect(page2.getOffset()).toBe(10);
        expect(page2.isOnFirstPage()).toBe(false);
        expect(await page2.isOnLastPage()).toBe(false);

        const page3 = paginator.withCurrentPage(3);

        expect(page3.getCurrentPage()).toBe(3);
        expect(await page3.isOnLastPage()).toBe(true);
    });

    it('testWithToken', async () => {
        await createTestParameters(20);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);
        const nextToken = await paginator.getNextToken();

        expect(nextToken).not.toBeNull();

        const page2 = paginator.withToken(nextToken);

        expect(page2.getCurrentPage()).toBe(2);
        expect(page2.getToken()).not.toBeNull();

        const sameAsCurrent = paginator.withToken(null);

        expect(sameAsCurrent.getCurrentPage()).toBe(1);
    });

    it('testWithPageSize', async () => {
        await createTestParameters(15);

        const paginator = new ActiveQueryPaginator(getTestQuery());

        expect(paginator.getPageSize()).toBe(10);

        const paginator5 = paginator.withPageSize(5);

        expect(paginator5.getPageSize()).toBe(5);
        expect(await paginator5.getTotalPages()).toBe(3);

        const paginator20 = paginator.withPageSize(20);

        expect(paginator20.getPageSize()).toBe(20);
        expect(await paginator20.getTotalPages()).toBe(1);
    });

    it('testWithPageSizeInvalidThrowsException', () => {
        const paginator = new ActiveQueryPaginator(Parameter.query());

        expect(() => paginator.withPageSize(0)).toThrow(InvalidArgumentError);
        expect(() => paginator.withPageSize(-1)).toThrow(InvalidArgumentError);
    });

    it('testWithCurrentPageInvalidThrowsException', () => {
        const paginator = new ActiveQueryPaginator(Parameter.query());

        expect(() => paginator.withCurrentPage(0)).toThrow(InvalidArgumentError);
        expect(() => paginator.withCurrentPage(-1)).toThrow(InvalidArgumentError);
    });

    it('testGetOffset', async () => {
        await createTestParameters(50);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);

        expect(paginator.getOffset()).toBe(0);
        expect(paginator.withCurrentPage(2).getOffset()).toBe(10);
        expect(paginator.withCurrentPage(3).getOffset()).toBe(20);
        expect(paginator.withCurrentPage(5).getOffset()).toBe(40);
    });

    it('testImmutability', async () => {
        await createTestParameters(20);

        const original = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);
        const withNewPageSize = original.withPageSize(5);

        expect(withNewPageSize).not.toBe(original);
        expect(original.getPageSize()).toBe(10);
        expect(withNewPageSize.getPageSize()).toBe(5);

        const withNewPage = original.withCurrentPage(2);

        expect(withNewPage).not.toBe(original);
        expect(original.getCurrentPage()).toBe(1);
        expect(withNewPage.getCurrentPage()).toBe(2);
    });

    it('testSortableAndFilterable', () => {
        const paginator = new ActiveQueryPaginator(Parameter.query());

        expect(paginator.isSortable()).toBe(false);
        expect(paginator.isFilterable()).toBe(false);
        expect(paginator.getSort()).toBeNull();
    });

    it('testWithSortThrowsException', () => {
        const paginator = new ActiveQueryPaginator(Parameter.query());

        expect(() => paginator.withSort(null)).toThrow(LogicError);
    });

    it('testGetFilterThrowsException', () => {
        const paginator = new ActiveQueryPaginator(Parameter.query());

        expect(() => paginator.getFilter()).toThrow(LogicError);
    });

    it('testWithFilterThrowsException', () => {
        const paginator = new ActiveQueryPaginator(Parameter.query());

        expect(() => paginator.withFilter({})).toThrow(LogicError);
    });

    it('testReadBeyondLastPageReturnsEmpty', async () => {
        await createTestParameters(5);

        const paginator = new ActiveQueryPaginator(getTestQuery())
            .withPageSize(10)
            .withCurrentPage(10);

        expect(await items(paginator)).toHaveLength(0);
    });

    it('testExactPageBoundary', async () => {
        await createTestParameters(10);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);

        expect(await paginator.getTotalItems()).toBe(10);
        expect(await paginator.getTotalPages()).toBe(1);
        expect(await paginator.getCurrentPageSize()).toBe(10);
        expect(paginator.isOnFirstPage()).toBe(true);
        expect(await paginator.isOnLastPage()).toBe(true);
        expect(await paginator.isPaginationRequired()).toBe(false);
    });

    it('testExactMultipleOfPageSize', async () => {
        await createTestParameters(20);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);

        expect(await paginator.getTotalItems()).toBe(20);
        expect(await paginator.getTotalPages()).toBe(2);

        const page2 = paginator.withCurrentPage(2);

        expect(await page2.getCurrentPageSize()).toBe(10);
        expect(await page2.isOnLastPage()).toBe(true);
    });

    it('testReadOne', async () => {
        await createTestParameters(15);

        const paginator = new ActiveQueryPaginator(getTestQuery()).withPageSize(10);
        const item = await paginator.readOne();

        expect(item).toBeInstanceOf(Parameter);

        const item2 = await paginator.withCurrentPage(2).readOne();

        expect(item2).toBeInstanceOf(Parameter);
        expect(item2?.getName()).not.toBe(item?.getName());
    });

    it('testReadOneEmptyReturnsNull', async () => {
        testId = `pag_${randomUUID()}`;

        const paginator = new ActiveQueryPaginator(getTestQuery());

        expect(await paginator.readOne()).toBeNull();
    });

    it('testReadOneBeyondLastPage', async () => {
        await createTestParameters(5);

        const paginator = new ActiveQueryPaginator(getTestQuery())
            .withPageSize(10)
            .withCurrentPage(10);

        expect(await paginator.readOne()).toBeNull();
    });

    it('gives what the PHP gives, page by page, over 25 parameters', async () => {
        const measured = await fixture<Record<string, unknown>>('php-paginator.json');
        const query = (domain = 'MEASURED'): IScopedQuery<Parameter> => Parameter.query().andWhere({ domain }).orderBy({ name: SortDirection.ASC });
        const tokenOf = (token: PageToken | null): IMeasuredToken | null => token === null ? null : { value: token.value, isPrevious: token.isPrevious };
        const names = async (paginator: IPaginator): Promise<string[]> => (await items(paginator)).map((parameter) => parameter.getName());

        // What a paginator gives, asked in the order the PHP was asked: a read leaves its limit on the query.
        const described = async (paginator: IPaginator | null): Promise<IMeasuredPaginator | null> => {
            let given: IMeasuredPaginator | null = null;

            if (paginator !== null) {
                given = {
                    currentPage: paginator.getCurrentPage(),
                    pageSize: paginator.getPageSize(),
                    offset: paginator.getOffset(),
                    totalItems: await paginator.getTotalItems(),
                    totalPages: await paginator.getTotalPages(),
                    currentPageSize: await paginator.getCurrentPageSize(),
                    isOnFirstPage: paginator.isOnFirstPage(),
                    isOnLastPage: await paginator.isOnLastPage(),
                    isPaginationRequired: await paginator.isPaginationRequired(),
                    token: tokenOf(paginator.getToken()),
                    nextToken: tokenOf(await paginator.getNextToken()),
                    previousToken: tokenOf(paginator.getPreviousToken()),
                    read: await names(paginator),
                    readOne: (await paginator.readOne())?.getName() ?? null,
                };
            }

            return given;
        };

        const raised = (geste: () => unknown): IMeasuredError | null => {
            let error: IMeasuredError | null = null;

            try {
                geste();
            } catch (caught: unknown) {
                error = { class: (caught as Error).constructor.name.replace(/Error$/, 'Exception'), message: (caught as Error).message };
            }

            return error;
        };

        await createParameters('MEASURED', 25);

        const base = new ActiveQueryPaginator(query()).withPageSize(10);
        const page2 = await base.nextPage() as IPaginator;
        const page3 = await page2.nextPage() as IPaginator;
        const given: Record<string, unknown> = {
            'default': await described(new ActiveQueryPaginator(query())),
            'page 1 of 10': await described(base),
            'page 2 by nextPage': await described(page2),
            'page 3 by nextPage': await described(page3),
            'page 4 by nextPage': await described(await page3.nextPage()),
            'page 2 by previousPage': await described(page3.previousPage()),
            'page 0 by previousPage': await described(base.previousPage()),
            'page 3 by withCurrentPage': await described(base.withCurrentPage(3)),
            'page 10 by withCurrentPage': await described(base.withCurrentPage(10)),
            'page 2 by a next token': await described(base.withToken(PageToken.next('2'))),
            'page 2 by a previous token': await described(base.withToken(PageToken.previous('2'))),
            'no token after page 2': await described(base.withCurrentPage(2).withToken(null)),
            'token that is not a number': await described(base.withToken(PageToken.next('abc'))),
            'token with a number then letters': await described(base.withToken(PageToken.next('2abc'))),
            'token of a float': await described(base.withToken(PageToken.next('2.9'))),
            'size 5': await described(base.withPageSize(5)),
            'size 25': await described(base.withPageSize(25)),
            'size 100 on page 2': await described(base.withCurrentPage(2).withPageSize(100)),
            'empty': await described(new ActiveQueryPaginator(query('NOWHERE'))),
            'empty on page 2': await described(new ActiveQueryPaginator(query('NOWHERE')).withCurrentPage(2)),
        };

        // One query for several paginators: what a read leaves on the query, and what the next one counts and reads.
        const shared = query();
        const firstRead = await names(new ActiveQueryPaginator(shared).withPageSize(10).withCurrentPage(3));
        const second = await described(new ActiveQueryPaginator(shared));

        given['shared query'] = {
            'first read': firstRead,
            'second': second,
            'all after': (await shared.all()).length,
        };

        // The count is read once: rows written after it are not counted.
        const counted = new ActiveQueryPaginator(query()).withPageSize(10);
        const before = await counted.getTotalItems();

        await createParameters('MEASURED', 1, 26);
        given['count kept'] = {
            before,
            after: await counted.getTotalItems(),
            copy: await counted.withPageSize(5).getTotalItems(),
            new: await new ActiveQueryPaginator(query()).getTotalItems(),
        };

        given.errors = {
            'withPageSize(0)': raised(() => base.withPageSize(0)),
            'withPageSize(-1)': raised(() => base.withPageSize(-1)),
            'withCurrentPage(0)': raised(() => base.withCurrentPage(0)),
            'withCurrentPage(-1)': raised(() => base.withCurrentPage(-1)),
            'withSort(null)': raised(() => base.withSort(null)),
            'getFilter()': raised(() => base.getFilter()),
        };
        given.flags = { isSortable: base.isSortable(), isFilterable: base.isFilterable(), sort: base.getSort() };

        expect(Object.keys(measured)).toHaveLength(24);
        expect(given).toEqual(measured);
    });
});
