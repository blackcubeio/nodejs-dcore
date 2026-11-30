/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Expression, Query } from '@blackcube/query';
import { Dcore } from '../dcore';
import type { ICacheDependency } from '../interfaces/cache.interfaces';

/**
 * MAX(dateUpdate) dependency on one or more tables (`Blackcube\Dcore\Helpers\ReusableDependency`).
 *
 * It holds raw table names only, and reads the tables directly: no model, no query of models. It is always
 * reusable: its data is read once for an HTTP request — once for the scope opened by `Dcore.scope()` — and kept
 * there until `resetReusableData()`. Outside any scope it is read at each call.
 */
export class ReusableDependency implements ICacheDependency {
    /** The key the data of the reusable dependencies is kept under, in the memory of a scope. */
    static readonly MEMORY_KEY = 'dcore.reusableData';

    protected readonly tableNames: string[];

    /**
     * @param hashKey unique key of the data of the dependency (`'dcore.dep.contents'`)
     * @param tableNames table names (`'{{%contents}}'`, `'{{%blocs}}'`)
     */
    constructor(
        protected readonly hashKey: string,
        ...tableNames: string[]
    ) {
        this.tableNames = tableNames;
    }

    /**
     * Drop the data of every reusable dependency of the scope the call runs in: each is read again.
     */
    static resetReusableData(): void {
        Dcore.memory()?.delete(this.MEMORY_KEY);
    }

    async generateDependencyData(): Promise<unknown> {
        const memory = Dcore.memory();
        const reusable = (memory?.get(ReusableDependency.MEMORY_KEY) ?? new Map<string, unknown>()) as Map<string, unknown>;
        let dependencyData: unknown;

        if (reusable.has(this.hashKey) === true) {
            dependencyData = reusable.get(this.hashKey);
        } else {
            dependencyData = await this.readDependencyData();
            reusable.set(this.hashKey, dependencyData);
            memory?.set(ReusableDependency.MEMORY_KEY, reusable);
        }

        return dependencyData;
    }

    /**
     * The latest `dateUpdate` of the tables, as the server gives it.
     */
    protected async readDependencyData(): Promise<unknown> {
        const db = Dcore.connection();
        let dependencyData: unknown;

        if (this.tableNames.length === 1) {
            dependencyData = await new Query(db)
                .select(new Expression('MAX([[dateUpdate]])'))
                .from(this.tableNames[0])
                .scalar();
        } else {
            const maxUpdate = new Expression('MAX([[dateUpdate]]) as [[date]]');
            const [firstTable, ...otherTables] = this.tableNames;
            const first = new Query(db).select(maxUpdate).from(firstTable);

            for (const tableName of otherTables) {
                first.union(new Query(db).select(maxUpdate).from(tableName));
            }

            dependencyData = await new Query(db)
                .select(new Expression('MAX([[date]])'))
                .from({ sub: first })
                .scalar();
        }

        return dependencyData;
    }
}
