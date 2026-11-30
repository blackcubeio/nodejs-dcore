/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord, AbstractScopableQuery } from '@blackcube/active-record';
import type { ICacheDependency } from './cache.interfaces';

/**
 * The six scopes of the queries of dcore, each called by a method of its name with an object.
 */
export interface IScoped {
    /**
     * Filter by the active flag; nothing when the model has no `active` property.
     */
    active(parameters?: { active?: boolean }): this;

    /**
     * Give the reference date the scopes `available` and `publishable` compare the dates with, instead of `NOW()`.
     */
    atDate(parameters?: { date?: string | null }): this;

    /**
     * Filter by the active flag and the window of dates of the model.
     */
    available(parameters?: { available?: boolean }): this;

    /**
     * Have `one()`, `all()` and `scalar()` go through the cache.
     *
     * @param parameters for how many seconds, and what the result depends on
     */
    cache(parameters?: { ttl?: number | null; dependency?: ICacheDependency | null }): this;

    /**
     * Filter by `languageId`; nothing when the model has no such property, or without a value.
     */
    language(parameters?: { languageId?: string | null }): this;

    /**
     * Filter by what makes a node of a tree visible: itself and each of its ancestors. A model that is not a node
     * is filtered as `available` does.
     */
    publishable(parameters?: { publishable?: boolean }): this;
}

/**
 * A query of dcore, whatever its class: what the PHP names `ScopableQuery`.
 */
export type IScopedQuery<TModel extends AbstractActiveRecord = AbstractActiveRecord> = AbstractScopableQuery<TModel> & IScoped;
