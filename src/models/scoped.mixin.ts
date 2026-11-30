/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractScopableQuery, IModelSource } from '@blackcube/active-record';
import type { BatchQueryResult, DataReader, Query, QueryBuilder } from '@blackcube/query';
import { EmptyDataReader } from '../data/empty-data-reader';
import { PreparedDataReader } from '../data/prepared-data-reader';
import type { ICacheDependency } from '../interfaces/cache.interfaces';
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
 * - `each()` gives nothing, and sends nothing, for a query that emulates its execution.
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

        protected registerDcoreScopes(): this {
            return this
                .addScope(ActiveScope)
                .addScope(LanguageScope)
                .addScope(AtDateScope)
                .addScope(AvailableScope)
                .addScope(PublishableScope)
                .addScope(CacheScope);
        }
    }

    return ScopedQuery as unknown as TBase & IScopedBase;
}
