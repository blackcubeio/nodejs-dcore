# Queries: scopes, cache, search

## Scopes

A query of dcore carries six scopes, each called with an object:

| Scope | |
|---|---|
| `active({ active })` | the rows whose `active` is the value given, `true` when absent; no effect when the model has no such column |
| `language({ languageId })` | the rows of a language; no effect when the model has no such column, or without a value |
| `atDate({ date })` | the date `dateStart` and `dateEnd` are compared against, instead of now |
| `available({ available })` | active and inside its dates; `active` alone when the model has no dates |
| `publishable({ publishable })` | available, and so is each of its ancestors in the tree; `available` when the model is not a tree |
| `cache({ ttl, dependency })` | `one()`, `all()` and `scalar()` go through the cache |

```typescript
const news = await Models.Content.query()
    .atDate({ date: '2026-12-24 00:00:00' })
    .publishable()
    .language({ languageId: 'fr' })
    .all();
```

A scope is applied when it is called: `atDate` goes before `available` or `publishable`, which read the date it set.
The SQL of each scope is the SQL of the PHP, condition for condition.

## Cache

`one()`, `all()` and `scalar()` of a query that carries the `cache` scope are kept in the cache dcore was given;
`each()` never is. The Models are never cached.

- Key: `<cachePrefix>dcore.<table>.<sha1 of the method and the raw SQL>`.
- Dependency: `MAX(dateUpdate)` of the table, read once in a scope. `QueryCache.forTable(name)` gives it for
  another table.
- Writing a Model resets the dependency of its table: the next read in the same scope reads the database again.
- A PHP application may share the cache server: its entries live under the keys without the prefix, so the two never
  write the same entry, and both are invalidated by the same column of the database.

## Search and pagination

```typescript
import { ActiveQueryPaginator, SearchHelper } from '@blackcube/dcore';

const found = await (await SearchHelper.contentQuery('unicorn')).all();
```

`SearchHelper.contentQuery(search, modelClass)` and `tagQuery(search, modelClass)` give the contents and the tags that
hold the text — in their name, in the text fields of their schema and of their blocs — the most relevant first. The
`relevance` a record was found with is read on it under that name; it is not a property of the record and is not
saved. The Entities are searched by default, the Models when the class is given.

`ActiveQueryPaginator` pages any query by page number.
