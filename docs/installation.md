# Installation

## npm

```bash
npm install @blackcube/dcore
```

- One entry point, the package root; ES module and CommonJS, with their declarations.
- `"experimentalDecorators": true` in `tsconfig.json` for an application that writes models of its own.
- MySQL or MariaDB, with the tables the migrations of `blackcube/dcore` (PHP) create.

## Configuration

dcore is given once what it works with, when the application starts:

```typescript
import { MemoryCache } from '@blackcube/active-record';
import { Dcore, QueryExpressions } from '@blackcube/dcore';
import { CacheFile, FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { Connection } from '@blackcube/query';

const connection = new Connection({ url: 'mysql://login:password@host:3306/databaseName' });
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

| Option | |
|---|---|
| `connection` | the connection of the models; `configure()` gives it to them |
| `fileProvider` | the files of the contents |
| `cacheFile` | what gives the public URL of a stored file: asked by the JSON-LD and by the markdown of a page |
| `cache` | where the results of the queries are kept, an `ICache` of `@blackcube/active-record`; without one nothing is cached |
| `cachePrefix` | what goes before each key of the cache — `'node.'` when absent |
| `previewContext` | the preview data of the HTTP context; without one the preview is off |
| `logger` | `error`, `warn` and `log`, each with a message and its context: `console` is one |

`QueryExpressions.register(connection)` declares the query classes of dcore to the query builder: a query of dcore can
then be the value of a parameter of an expression, which the search needs.

### The memory of a request

What the PHP reads once for an HTTP request — the parameters, the search fields, the global SEO entries, the file
fields of a schema, the dependencies of the cache — lives in a scope:

```typescript
await Dcore.scope(async () => {
    // one HTTP request: what is read once for it is kept until the callback ends
});
```

The scope follows the `await` of its callback and ends with it. Outside any scope nothing is kept: each call reads
again.

## Scripts and tests

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # the Cests of the PHP package, case for case, and what the PHP gave for the same calls
```

The cases that read and write a database need one: `DB_URL` (`mysql://login:password@host:port/databaseName`), in a
`.env` file or in the environment. They create and drop tables of their own, named `nodeDcore_...`, with the rows the
migrations of the PHP write. Without `DB_URL` they are skipped. The files are real ones, in a temporary folder.

The values measured in PHP are in `tests/support/fixtures`.
