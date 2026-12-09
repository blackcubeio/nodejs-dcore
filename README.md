# @blackcube/dcore

Node port of dcore (`blackcube/dcore`, PHP): the data layer of the Blackcube CMS. 25 models, each one as a Model
(administration) and as an Entity (public), six visibility scopes, a cache of query results by table, links and
routes, SEO and files. No framework.

It is written on `@blackcube/active-record`, `@blackcube/query` and `@blackcube/fileprovider`. It reads and writes
the database the PHP creates and migrates, and gives for the same database what the PHP gives.

## Installation

```bash
npm install @blackcube/dcore
```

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

## Models and Entities

Author, Bloc, Content, ContentAuthor, ContentBloc, ContentTag, ContentTranslationGroup, ElasticSchema, GlobalXeo,
Host, Language, LlmMenu, Menu, Parameter, SchemaSchema, Sitemap, Slug, Tag, TagAuthor, TagBloc,
TagTranslationGroup, Type, TypeElasticSchema, Xeo, XeoBloc.

Each one exists twice, under `Models` and under `Entities`:

```typescript
import { Entities, Models } from '@blackcube/dcore';

// administration: every row, never cached
const drafts = await Models.Content.query().andWhere({ active: false }).all();

// public: what a visitor may see, cached
const page = await Entities.Content.query().andWhere({ slugId: 12 }).one();
```

- A Model reads and writes everything. `dateCreate` and `dateUpdate` are set when it is inserted and updated.
- An Entity extends the Model of the same name; its `query()` is `publishable().cache({ ttl: 3600 })` — `cache({ ttl: 3600 })`
  alone for `LlmMenu`.
- A relation gives records of the kind of the record it is read from: Entities from an Entity, Models from a Model.
  A relation read from an Entity is publishable too.

Content, Tag, Menu and LlmMenu are trees (`saveInto(parent)`, `relativeQuery().children()…`); Content, Tag, Bloc and
GlobalXeo carry the properties of their elastic schema. Both come from `@blackcube/active-record`.

```typescript
const content = new Models.Content();

content.setName('About');
content.setLanguageId('en');
content.setSlugId(slug.getId());
await content.saveInto(parent);

await content.attachBloc(bloc);          // ordered: attachBloc, detachBloc, moveBloc, moveBlocUp, moveBlocDown
await content.attachAuthor(author);      // the same for the authors
await content.linkTranslation(french);   // one translation group for both
await content.delete();                  // with its descendants, its slug, and the blocs no one else holds
```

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

## Links and routes

An element — a content or a tag — has a route, `dcore-c-12` or `dcore-t-3`, and a slug that gives its link.

```typescript
import { Element, HostHelper } from '@blackcube/dcore';

const element = Element.createFromRoute('dcore-c-12');
const content = await element?.getModel();

const link = await slug.getLink();                             // //{host}/about
const href = link.withTemplate('host', 'www.example.com').getHref();

const url = await Element.getLink('dcore-c-12');               // the link of its slug
const urls = await Element.getUrlsFromRoutes(['dcore-c-12', 'dcore-t-3']);
const host = await HostHelper.findByHostname('www.example.com');
```

`Link` is immutable: `withHref`, `withRel`, `withoutRel`, `withAttribute`, `withoutAttribute`, `withTemplate` each
give another link. `HandlerDescriptorFactory` gives what a router needs to call the handler of the type of an
element (`fromElement`) or of an error route (`fromError`); the routes themselves are declared by the application
through `ISsrRouteProvider`.

`ActiveQueryPaginator` pages a query by page number, `SearchHelper.contentQuery(search)` and `tagQuery(search)` give
the contents and the tags by relevance, `ParameterHelper.get(domain, name, languageId)` reads a parameter,
`ContentHelper` converts HTML to markdown and back.

## SEO

```typescript
import { ElasticMdService, JsonLdBuilder, LlmsService, MdService, RobotsService, SitemapService, Xeo } from '@blackcube/dcore';

const xeo = await Xeo.from(slug.getId());                      // or Xeo.from(content)
const jsonLds = await new JsonLdBuilder().build(slug.getId(), 'www.example.com');

const robots = await new RobotsService().generate(host);
const sitemap = await new SitemapService().generate(host, 'www.example.com', 'https');

const elasticMd = new ElasticMdService();
const page = await new MdService(elasticMd).generate(host, 'www.example.com', 'about', 'https');
const llms = await new LlmsService(elasticMd).generate('https', 'www.example.com', 'en');
const llmsFull = await new LlmsService(elasticMd).generateFull('https', 'www.example.com', 'en');
```

| | |
|---|---|
| `Xeo.from(slugId or element)` | `null` without a slug; title, description, image, `noIndex`, `noFollow`, keywords, canonical link, `og`, `twitter` when the Xeo of the slug is active; `alternates`: the element and its translations that have a language and a slug |
| `JsonLdBuilder.build(slugId, host)` | nothing without an active Xeo; one graph: Organization, WebSite, the type of the page, FAQ, images, videos. The global entry of the host, else the one of the host 1 |
| `RobotsService.generate(host)` | the `rawData` of the active `Robots` entry of the host, else `null` |
| `SitemapService.generate(host, hostname, scheme)` | the published contents and tags whose slug and sitemap are active, then the URLs of the `Sitemap` entry of the host; `null` without a URL |
| `MdService.generate(host, hostname, path, scheme)` | the markdown of the element behind a path — the `path` of its slug, as it is stored —, `null` without one |
| `ElasticMdService.renderMarkdown(model, scheme, hostname)` | the `mdMapping` template of each schema, line by line; stored images by their public URL, internal links absolute |
| `LlmsService.generate`, `generateFull` | `llms.txt` and `llms-full.txt` from the tree of `LlmMenu` and the parameters `PROJECT` / `NAME` and `PROJECT` / `SUMMARY` |

For the same database, `robots.txt`, `sitemap.xml`, the markdown of a page, `llms.txt`, `llms-full.txt` and the
JSON-LD are the ones of the PHP, byte for byte; the pictures bear the same names in the cache folder.

## Files

`FileService` stores the files of the elastic properties of format `file` and `files`. An upload lands in the
temporary filesystem; saving the element moves it under the path of its owner:

```typescript
import { FileService } from '@blackcube/dcore';

const files = new FileService(fileProvider);

await files.processEntityFiles(content);          // @bltmp/cover.jpg → @blfs/contents/12/cover.jpg
await files.processBlocFiles(bloc, content);      // → @blfs/contents/12/blocs/40/photo.jpg
await files.duplicateBlocFiles(copy, 'contents/13/blocs/41');
await files.deleteRemovedFiles(before, after);    // stored files present before and gone after
await files.deleteBlocFiles(bloc, content);
```

`processRegularFiles(model, attributes, path)` does the same for plain columns such as the image of a Xeo, and
`FileService.buildEntityPath(model)` gives the path of a model: `contents/12`, `globalxeos/hosts/1/kinds/Organization`.

## Differences with the PHP package

The PHP package is the reference. What differs:

| | PHP | Here |
|---|---|---|
| Calls | synchronous | everything that reads the database or a file is a promise; `each()` is read with `for await` |
| What the package is given | `Blackcube\Injector\Injector` | `Dcore.configure()` |
| What is read once for a request | static properties | the memory of `Dcore.scope()`; outside a scope, read at each call |
| Kinds | two namespaces | two folders, exported as `Models` and `Entities` |
| Scopes | `active(false)` | `active({ active: false })` |
| Cache entries | under the key | under the key behind `cachePrefix` |
| Base URL, scheme and host of the SEO services | arguments, the base URL kept by the builder | arguments of each call: a service serves several requests |
| Stored files | `(string) CacheFile::from($path)` | `await cacheFile.from(path).getUrl()`, the `cacheFile` given to `configure()` |
| A condition on an elastic model | | its table schema is read first: `await new Models.Content().readTableSchema()`, or any call that reads or writes the model |
| Raw sitemap | `simplexml_load_string` | `@xmldom/xmldom`; anything the parser reports makes the raw sitemap ignored |
| Preview | a context given by the application | the same, and no context is shipped: the preview is off until the application gives one |

Not ported: the migrations and the upgrade of the database, done by the PHP; `ImportService`, `MapperService`,
`XeoRefreshService`, `HazeltreeSlugGenerator`, `ElasticMdService::export` and `import`; `Addon` and `AddonService`.

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # the Cests of the PHP package, case for case, and what the PHP gave for the same calls
```

The cases that read and write a database need one: `DB_URL` (`mysql://login:password@host:port/databaseName`), in a
`.env` file or in the environment. They create and drop tables of their own, named `nodeDcore_...`, with the rows the
migrations of the PHP write. Without `DB_URL` they are skipped. The files are real ones, in a temporary folder.

The values measured in PHP are in `tests/support/fixtures`.

## License

BSD-3-Clause. See [LICENSE.md](LICENSE.md).

## Author

Philippe Gaultier <philippe@blackcube.io>
