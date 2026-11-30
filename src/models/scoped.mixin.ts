/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { createHash } from 'node:crypto';
import type { AbstractScopableQuery, IModelSource } from '@blackcube/active-record';
import type { BatchQueryResult, DataReader, IKeyedList, Query, QueryBuilder } from '@blackcube/query';
import { EmptyDataReader } from '../data/empty-data-reader';
import { PreparedDataReader } from '../data/prepared-data-reader';
import { Dcore } from '../dcore';
import { QueryCache } from '../helpers/query-cache';
import type { ICacheDependency, IDependencyCache } from '../interfaces/cache.interfaces';
import type { IScoped } from '../interfaces/query.interfaces';
import { ActiveScope } from './scopes/active-scope';
import { AtDateScope } from './scopes/at-date-scope';
import { AvailableScope } from './scopes/available-scope';
import { CacheScope } from './scopes/cache-scope';
import { LanguageScope } from './scopes/language-scope';
import { PublishableScope } from './scopes/publishable-scope';

/**
 * The arguments of the constructor of a class a mixin is applied to: TypeScript takes no other type here (TS2545).
 */
type IMixinArguments = any[];

/**
 * A class of queries the mixin is applied to.
 */
type IQueryBase = abstract new (...values: IMixinArguments) => AbstractScopableQuery;

/**
 * What the mixin gives the instances of the class it is applied to.
 */
type IScopedBase = abstract new (...values: IMixinArguments) => IScoped;

/**
 * What the queries of dcore share, given to a class of queries of `@blackcube/active-record`: the body of
 * `Blackcube\Dcore\Models\ScopableQuery`, which the PHP gives its four classes by inheritance and traits.
 *
 *     export class ElasticQuery<TModel extends AbstractElasticActiveRecord> extends Scoped(AbstractElasticQuery)<TModel> {
 *     }
 *
 * - `create()` gives a query with the six scopes of dcore: active, language, atDate, available, publishable, cache;
 * - each scope is called by a method of its name;
 * - a query marked `deferPublishable` — a relation read from an Entity — is made publishable when it is built;
 * - `each()` gives nothing, and sends nothing, for a query that emulates its execution;
 * - `one()`, `all()` and `scalar()` go through the cache when the query carries the scope `cache` and dcore was
 *   given a cache: the rows are kept, as the server gave them, under `dcore.<table>.<sha1('<method>:<raw SQL>')>`,
 *   with the dependency of the table. `each()`, `count()`, `exists()` and `column()` never do.
 */
export function Scoped<TBase extends IQueryBase>(Base: TBase): TBase & IScopedBase {
    abstract class ScopedQuery extends Base implements IScoped {
        /**
         * A query of the class for a model, with the scopes of dcore.
         */
        static create<TQuery extends ScopedQuery>(this: new (modelClass: IModelSource) => TQuery, modelClass: IModelSource): TQuery {
            const query = new this(modelClass);

            query.registerDcoreScopes();

            return query;
        }

        active(parameters: { active?: boolean } = {}): this {
            return this.scope('active', parameters);
        }

        override async all<T>(): Promise<T[] | IKeyedList<T>> {
            const cache = this.resultCache();
            let all: T[] | IKeyedList<T> = [];

            if (cache === null) {
                all = await super.all<T>();
            } else if (this.shouldEmulateExecution() === false) {
                const command = await this.command();
                const rows = await cache.getOrSet(
                    this.cacheKey('all', command.getRawSql()),
                    async () => await command.queryAll(),
                    this.getState('cacheTtl') as number | null,
                    this.dependency(),
                );

                all = await this.index<T>(rows);
            }

            return all;
        }

        atDate(parameters: { date?: string | null } = {}): this {
            return this.scope('atDate', parameters);
        }

        available(parameters: { available?: boolean } = {}): this {
            return this.scope('available', parameters);
        }

        cache(parameters: { ttl?: number | null; dependency?: ICacheDependency | null } = {}): this {
            return this.scope('cache', parameters);
        }

        /**
         * The models of the query, one after the other, read by batches. The command is built first: a query marked
         * for emulation gives nothing and sends nothing.
         */
        override each<T>(batchSize = 100): DataReader<T> {
            return this.shouldEmulateExecution() === true
                ? new EmptyDataReader<T>()
                : new PreparedDataReader<T>(this.batch(batchSize) as unknown as BatchQueryResult<T>, this);
        }

        language(parameters: { languageId?: string | null } = {}): this {
            return this.scope('language', parameters);
        }

        override async one<T>(): Promise<T | null> {
            const cache = this.resultCache();
            let one: unknown = null;

            if (cache === null) {
                one = await super.one<T>();
            } else if (this.shouldEmulateExecution() === false) {
                const command = await this.command();
                const row = await cache.getOrSet(
                    this.cacheKey('one', command.getRawSql()),
                    async () => await command.queryOne(),
                    this.getState('cacheTtl') as number | null,
                    this.dependency(),
                );

                one = row === null ? null : (await this.populate([row]))[0];
            }

            return one as T | null;
        }

        override prepare(builder: QueryBuilder): Query {
            if (this.getState('deferPublishable', false) === true) {
                this.publishable();
                this.setState('deferPublishable', false);
            }

            return super.prepare(builder);
        }

        publishable(parameters: { publishable?: boolean } = {}): this {
            return this.scope('publishable', parameters);
        }

        override async scalar(): Promise<unknown> {
            const cache = this.resultCache();
            let scalar: unknown = null;

            if (cache === null) {
                scalar = await super.scalar();
            } else if (this.shouldEmulateExecution() === false) {
                const command = await this.command();

                scalar = await cache.getOrSet(
                    this.cacheKey('scalar', command.getRawSql()),
                    async () => await command.queryScalar(),
                    this.getState('cacheTtl') as number | null,
                    this.dependency(),
                );
            }

            return scalar;
        }

        /**
         * The key a result is kept under: the table of the model, then the method and the raw SQL in a sha1.
         */
        protected cacheKey(method: string, rawSql: string): string {
            this.ensureTableName();

            const table = (this.tableName as string).replaceAll('{{%', '').replaceAll('}}', '');

            return `dcore.${table}.${createHash('sha1').update(`${method}:${rawSql}`).digest('hex')}`;
        }

        /**
         * What the result depends on: the dependency the scope `cache` was given, or the one of the table.
         */
        protected dependency(): ICacheDependency {
            const dependency = this.getState('cacheDependency') as ICacheDependency | null;
            const isDependency = dependency !== null && typeof dependency.generateDependencyData === 'function';

            this.ensureTableName();

            return isDependency === true ? dependency : QueryCache.forTable(this.tableName as string);
        }

        protected registerDcoreScopes(): this {
            return this
                .addScope(ActiveScope)
                .addScope(LanguageScope)
                .addScope(AtDateScope)
                .addScope(AvailableScope)
                .addScope(PublishableScope)
                .addScope(CacheScope);
        }

        /**
         * The cache the results go through: none without the scope `cache`, or when dcore was given no cache.
         */
        protected resultCache(): IDependencyCache | null {
            return this.getState('cacheEnabled', false) === true && Dcore.isConfigured() === true ? Dcore.cache() : null;
        }
    }

    return ScopedQuery as unknown as TBase & IScopedBase;
}
