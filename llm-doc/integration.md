# dcore — Integration

## Split

| Package | Role |
|---|---|
| `@blackcube/query` | the connection and the query builder |
| `@blackcube/active-record` | records, scopes, elastic properties, trees, the `ICache` handlers |
| `@blackcube/fileprovider` | the filesystems and the cache of files |
| `@blackcube/dcore` | the models of the CMS and what reads them |
| `@blackcube/ssr` | routing over dcore, without a framework |
| `@blackcube/nestjs-cms` | the NestJS module: it calls `QueryExpressions.register()` and `Dcore.configure()` (`src/services/dcore.service.ts:31-32`) and runs each request in `Dcore.scope()` (`src/ssr-routing.middleware.ts:110`) |

## Installation

```bash
npm install @blackcube/dcore
```

The database is the one PHP creates and migrates (`blackcube/dcore`): this package has no migration.

## What the application provides

```typescript
import { MemoryCache } from '@blackcube/active-record';
import { Dcore, QueryExpressions } from '@blackcube/dcore';
import { CacheFile, FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { Connection } from '@blackcube/query';

const connection = new Connection({ url: process.env.DB_URL as string });
const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/srv/app/uploads' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/srv/app/tmp' },
    },
});

QueryExpressions.register(connection);
Dcore.configure({
    connection,
    fileProvider,
    cacheFile: new CacheFile({ fileProvider, cachePath: '/srv/app/public/cache', cacheUrl: '/cache' }),
    cache: new MemoryCache(),
});
```

`IDcoreConfiguration` (`src/interfaces/dcore.interfaces.ts:28-45`):

| Option | Required | |
|---|---|---|
| `connection` | yes | the connection of the models: `configure()` gives it to them (`ConnectionProvider.set()`, `src/dcore.ts:82-88`) |
| `fileProvider` | yes | the files of the contents |
| `cacheFile` | no | the public URL of a stored file: asked by the JSON-LD and by the markdown of a page |
| `cache` | no | an `ICache` of `@blackcube/active-record` (`get`, `set(key, value, ttl)`, `delete`); without one nothing is cached |
| `cachePrefix` | no | before each key of the cache; `'node.'` when absent (`Dcore.DEFAULT_CACHE_PREFIX`) |
| `previewContext` | no | an `IPreviewContext`; without one the preview is off |
| `logger` | no | `error`, `warn`, `log`, each `(message, context?)`: `console` is one |

`Dcore` accessors, measured on the build, 2026-12-09:

| Call | Result |
|---|---|
| any accessor before `configure()` | `InvalidConfigError: Dcore is not configured. Call Dcore.configure() when the application starts.` |
| `Dcore.isConfigured()` | `false` before, `true` after |
| `Dcore.cache()`, `Dcore.logger()` without the option | `null` |
| `Dcore.cacheFile()` without the option | `InvalidConfigError: Dcore was given no cacheFile. Give one to Dcore.configure() to read the URL of a stored file.` |
| `Dcore.previewManager().isActive()` without a context | `false` |
| `Dcore.memory()` outside a scope, inside | `null`, a `Map` |
| `Dcore.previewManager() === Dcore.previewManager()` inside a scope | `true` |
| `Dcore.clear()` | forgets the configuration |

## One request, one scope

```typescript
const html = await Dcore.scope(async () => {
    const host = await HostHelper.findByHostname(hostname);
    // … everything the request reads …
    return render();
});
```

`Dcore.scope(callback)` runs the callback in an `AsyncLocalStorage` (`src/dcore.ts:147-149`): its memory follows every `await` of the callback and is gone when it ends. Kept in it, each under its key: the preview manager (`dcore.previewManager`), the data of the cache dependencies (`dcore.reusableData`), the urls of the routes (`dcore.routesToUrls`), the searchable fields (`dcore.searchTextFields`), the global SEO entries (`dcore.globalXeos`), the file fields of the schemas (`dcore.fileFields`), the parameters (`dcore.parameters`). Outside any scope nothing is kept: each call reads again, and a cached query reads `MAX(dateUpdate)` at each read.

## Elastic models and conditions

A condition on `Content`, `Tag`, `Bloc` or `GlobalXeo` needs the table schema of the model, to tell a column from an elastic property:

```typescript
await new Models.Content().readTableSchema();

const pages = await Entities.Content.query().andWhere({ typeId: 3 }).all();
```

Any call that reads or writes the model has read it; the helpers and the services of dcore do it themselves.

## Build

`npm run build` → `dist/`: CommonJS (`dist/index.cjs`), ES module, declarations. The archive holds `dist`, `docs`, `llm-doc` and `CHANGELOG.md` (`package.json`, `files`).

## Tests

`npm test` (jest): 39 spec files, 377 `it()` declarations in the sources. The cases of the Cests of the PHP package, case for case, and what PHP gave for the same calls.

- The cases that need a database read `DB_URL` (`mysql://login:password@host:port/databaseName`) and `DB_TABLE_PREFIX` from `.env` or from the environment (`tests/support/database-helper.ts:12-23`); without `DB_URL` they are skipped.
- They create and drop tables of their own, named `nodeDcore…`, with the rows the migrations of PHP write. Files are real ones, in a temporary folder. No mock.

## Fixtures (`tests/support/fixtures`)

Values measured in PHP: `php-cascade.json`, `php-content-helper.json`, `php-content.json`, `php-files.json`, `php-foundation.json`, `php-kinds.json`, `php-link.json`, `php-ordered.json`, `php-paginator.json`, `php-query-cache.json`, `php-routes.json`, `php-scopes.json`, `php-search.json`, `php-seo.json`, `php-tables.json`, `php-tags.json`, `php-translations.json`.

## Differences of form with PHP

| | PHP | Here |
|---|---|---|
| Calls | synchronous | everything that reads the database or a file is a promise; `each()` is read with `for await` |
| What the package is given | `Blackcube\Injector\Injector` | `Dcore.configure()` |
| What is read once for a request | static properties | the memory of `Dcore.scope()` |
| Kinds | two namespaces | `Models` and `Entities`; the class of the same kind is asked to `Registry` |
| Composition | traits | mixins: `WithModelKind`, `WithScopedQuery`, `AsEntity`, `Scoped` |
| Scopes | `active(false)` | `active({ active: false })` |
| Cache entries | under the key | under the key behind `cachePrefix` |
| Base URL, scheme and host of the SEO services | arguments, the base URL kept by the builder | arguments of each call |
| Stored files | `(string) CacheFile::from($path)` | `await Dcore.cacheFile().from(path).getUrl()` |
| `expects` of a handler | class names | `'Content'`, `'Tag'`, `'Content\|Tag'`, `'Element'`, `'Slug'` |
| Raw sitemap | `simplexml_load_string` | `@xmldom/xmldom` |
| Preview | a context given by the application | the same; none is shipped |

## Not ported

The migrations and the upgrade of the database; `ImportService`, `MapperService`, `XeoRefreshService`, `HazeltreeSlugGenerator`; `ElasticMdService::export` and `import`; `Addon` and `AddonService`. They stay with PHP.
