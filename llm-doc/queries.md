# dcore — Queries

## Classes

Each class extends the class of `@blackcube/active-record` that has its capabilities and takes what dcore adds from the mixin `Scoped` (`src/models/scoped.mixin.ts:49-209`). What asks for a `ScopableQuery` in PHP asks for an `IScopedQuery` here.

| Class | Base | For |
|---|---|---|
| `ScopableQuery` | `Scoped(AbstractScopableQuery)` | plain models |
| `ElasticQuery` | `Scoped(AbstractElasticQuery)` | `Bloc`, `GlobalXeo` |
| `HazeltreeQuery` | `Scoped(AbstractHazeltreeQuery)` | `Menu`, `LlmMenu` |
| `ElasticHazeltreeQuery` | `Scoped(AbstractHazeltreeElasticQuery)` | `Content`, `Tag` |

| Factory | Behaviour |
|---|---|
| `Xxx.create(modelClass)` | `new Xxx(modelClass)` with the six scopes registered (`:54-60`, `:190-198`) |
| `ScopableQuery.createFor(modelClass)` | the class that fits the model: elastic + tree, elastic, tree, plain (`src/models/scopable-query.ts:42-60`) |
| `Models.X.query()` | `ScopableQuery.create(X)` (`src/traits/scoped-query.mixin.ts:42-44`); `Content` and `Tag` give an `ElasticHazeltreeQuery` (`src/models/content.ts:45-47`), `Bloc` and `GlobalXeo` an `ElasticQuery` (`bloc.ts:35-37`), `Menu` and `LlmMenu` a `HazeltreeQuery` (`menu.ts:28-30`) |
| `Entities.X.query()` | the Model's query, then `.publishable().cache({ ttl: 3600 })` (`src/entities/entity.mixin.ts:47-51`) |
| relation queries | `ScopableQuery.createFor(related)`; read from an Entity it is marked `deferPublishable` and made publishable when the query is built (`src/traits/scoped-query.mixin.ts:46-54`, `src/models/scoped.mixin.ts:134-141`) |

Tree navigation (`natural()`, `reverse()`, `children()`…) and elastic virtual columns come from `@blackcube/active-record`: read its `llm-doc`.

## Scopes

Each scope is a method that takes an object, and is applied when it is called (`@blackcube/active-record` `src/abstract-scopable-query.ts:139-153`).

| Scope | Effect |
|---|---|
| `active({ active = true })` | `andWhere({ active })`; nothing when the model has no `active` property (`src/models/scopes/active-scope.ts:19-23`) |
| `language({ languageId })` | `andWhere({ languageId })`; nothing without a `languageId` property or without a value (`language-scope.ts:19-25`) |
| `atDate({ date })` | keeps the date in the state `referenceDate`; no condition by itself; nothing without a value (`at-date-scope.ts:20-26`) |
| `available({ available = true })` | preview off: `active({ active: available })`, then, when the model has `getDateStart()` and `getDateEnd()`, the window against the reference date; preview on without simulated date: nothing; preview on with a simulated date: the window only, against that date (`available-scope.ts:23-56`) |
| `publishable({ publishable = true })` | a model that is not a tree: `available({ available: publishable })`; a tree: `NOT EXISTS` (`EXISTS` when `false`) a row `ancestors` of the same table whose range holds the node's and that is inactive (preview off) or outside its dates; the node is in its own range, so one condition covers the node and its ancestors (`publishable-scope.ts:31-77`) |
| `cache({ ttl = null, dependency = null })` | sets the states `cacheEnabled`, `cacheTtl`, `cacheDependency` (`cache-scope.ts:20-24`) |

Reference date: the simulated date of the preview, else the state `referenceDate`, else `NOW()`.

**Order matters.** `atDate()` goes before `available()` / `publishable()`: they read the state when they are called. `Entities.X.query()` has already applied `publishable()` against `NOW()`: to read at another date, write `Models.X.query().atDate({ date }).publishable()`.

SQL PHP gives and this package gives (`tests/support/fixtures/php-scopes.json`, table names of the test):

```sql
-- dated model, available()
SELECT * FROM `t` WHERE (`t`.`active` = TRUE) AND ((`t`.`dateStart` IS NULL) OR (`t`.`dateStart` <= NOW())) AND ((`t`.`dateEnd` IS NULL) OR (`t`.`dateEnd` >= NOW()))
-- dated model, available({ available: false })
SELECT * FROM `t` WHERE (`t`.`active` = FALSE) AND ((`t`.`dateStart` > NOW()) OR (`t`.`dateEnd` < NOW()))
-- dated model, atDate({ date: '2026-02-01 08:00:00' }).available()
… (`t`.`dateStart` <= '2026-02-01 08:00:00') … (`t`.`dateEnd` >= '2026-02-01 08:00:00')
-- dated model, available().atDate(…): the date is not used
… `t`.`dateStart` <= NOW() …
-- dated tree, publishable()
SELECT * FROM `t` WHERE NOT EXISTS (SELECT 1 FROM `t` `ancestors` WHERE (ancestors.`left` <= `t`.`left` AND ancestors.`right` >= `t`.`right`) AND ((ancestors.`active` = 0) OR ((ancestors.`dateStart` IS NOT NULL) AND (ancestors.`dateStart` > NOW())) OR ((ancestors.`dateEnd` IS NOT NULL) AND (ancestors.`dateEnd` < NOW())))) ORDER BY `t`.`left`
-- preview on, no simulated date: available() and publishable() add nothing
SELECT * FROM `t`
```

## Preview

`Dcore.previewManager()` gives a `PreviewManager` over the `previewContext` of the configuration, built once for a scope (`src/dcore.ts:130-141`). `IPreviewContext`: `getData(): { active?, simulateDate?, signature? } | null`, `getJwt(): string | null` (`src/interfaces/preview.interfaces.ts`). The preview is on for any `active` but `false`, `null` and none; `simulateDate` is `Y-m-d` or `Y-m-d H:i:s`. `PreviewManager.SESSION_KEY` = `'_preview'`. Without a context, or when dcore is not configured, the preview is off.

## Cache

`one()`, `all()` and `scalar()` go through the cache when the query carries the scope `cache` and dcore was given a cache (`src/models/scoped.mixin.ts:66-85`, `:113-132`, `:147-165`, `:203-205`). `each()`, `count()`, `exists()` and `column()` never do.

| Element | Value |
|---|---|
| key | `<cachePrefix>dcore.<table>.<sha1('<method>:<raw SQL>')>`; method = `one`, `all`, `scalar` (`:170-176`); `cachePrefix` = `'node.'` by default (`src/dcore.ts:37`, `:86`) |
| kept | the rows as the server gave them; the records are built from them at each read |
| TTL | the `ttl` of the scope, in seconds; `null` = for as long as the cache lives (`src/interfaces/cache.interfaces.ts:27`) |
| dependency | the `dependency` of the scope when it has `generateDependencyData()`, else `QueryCache.forTable(table)`: a `ReusableDependency` under `dcore.dep.<table>` whose data is `MAX(dateUpdate)` of the table (`:181-188`, `src/helpers/query-cache.ts:21-25`, `src/helpers/reusable-dependency.ts:42-86`) |
| `null` | a result of `null` is not served from the cache: it is computed each time (`src/cache/dependency-cache.ts:41-63`) |

- The data of a `ReusableDependency` is read once for a scope (`Dcore.scope()`); outside any scope, at each read.
- `@ResetQueryCacheOnWrite()` on every Model calls `ReusableDependency.resetReusableData()` after insert, update, upsert and delete: a cached Entity read again in the same scope sees the write (`src/decorators/reset-query-cache-on-write.ts:27-40`).
- `new ReusableDependency(hashKey, ...tableNames)` depends on several tables: the latest `dateUpdate` of all.
- `DependencyCache(handler, prefix)`: `getOrSet(name, callable, ttl, dependency)`, `remove(name)`; the handler is an `ICache` of `@blackcube/active-record` (`MemoryCache`, or one over Redis).
- A PHP application on the same cache server keeps its entries under the keys without the prefix.

`each(batchSize = 100)` gives nothing and sends nothing for a query that emulates its execution (an empty `via`): `EmptyDataReader`; otherwise a `PreparedDataReader` (`:103-107`).

## Sub-queries

`QueryExpressions.register(connection)` declares `ActiveQuery`, `ScopableQuery`, `ElasticQuery`, `ElasticHazeltreeQuery`, `HazeltreeQuery` to the query builder (`src/helpers/query-expressions.ts:20-32`; names measured on the build, 2026-12-09). A query of these classes can then be a value: `['in', 'id', query]`, or a parameter of an `Expression`. A query class of the application must be added the same way (`extension.md`).

## Pagination

`new ActiveQueryPaginator(query)` (`src/data/active-query-paginator.ts`), immutable; `DEFAULT_PAGE_SIZE` = 10.

| Member | |
|---|---|
| `withPageSize(n)`, `withCurrentPage(n)` | another paginator; below 1 → `InvalidArgumentError: Page size should be at least 1.` / `Current page should be at least 1.` |
| `withToken(PageToken \| null)`, `getToken()`, `await getNextToken()`, `getPreviousToken()`, `await nextPage()`, `previousPage()` | by token: `PageToken.next('3')`, `PageToken.previous('1')` |
| `for await (const record of paginator.read())` | `limit(pageSize).offset(offset).each()`; nothing past the last page |
| `await readOne()` | the first record of the page, or `null` |
| `await getTotalItems()` | `query.count()`, read once |
| `await getTotalPages()`, `await getCurrentPageSize()`, `getCurrentPage()`, `getPageSize()`, `getOffset()`, `isOnFirstPage()`, `await isOnLastPage()`, `await isPaginationRequired()` | |
| `isSortable()`, `isFilterable()` → `false`; `getSort()` → `null`; `withSort()`, `withFilter()`, `getFilter()` | `LogicError: Sorting is not supported.` / `Filtering is not supported.` |

## Relevance search

`await SearchHelper.contentQuery(search, modelClass = Entities.Content)` and `tagQuery(search, modelClass = Entities.Tag)` (`src/helpers/search-helper.ts:42-131`) give a query: relevance = the occurrences of `search`, case ignored, in `name`, in the text fields (`type: string` without `format`, or with `textarea` / `wysiwyg`, `:152-191`) of the active schemas of kinds Page and Common, and, through a correlated sub-query on the bloc pivot, in the text fields of the blocs; `relevance` is selected with the columns and read on the record under that name (`WithSelectedColumns`: outside the properties, not saved), `HAVING relevance > 0`, `ORDER BY relevance DESC`; no pagination (give the query to `ActiveQueryPaginator`). The model class decides the visibility: an Entity is publishable, a Model gives every row. The searchable fields are read once for a scope. Needs `QueryExpressions.register()`.
