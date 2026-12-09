# @blackcube/dcore — LLM index

**Role:** the data layer of the Blackcube CMS for Node: 25 models, each one as a Model (administration: every row, never cached) and as an Entity (public: what a visitor may see, cached), six visibility scopes, a cache of query results by table, links and element routes, SEO (Xeo, JSON-LD, sitemap, robots, markdown, llms) and the files of the contents. No framework. It reads and writes the database the PHP package creates and migrates, and gives for the same database what PHP gives.

## Package card

| | |
|---|---|
| Package | `@blackcube/dcore` |
| Entry | the package root only; ES module and CommonJS; 50 runtime exports, of which the namespaces `Models` (25 classes) and `Entities` (25 classes) (`src/index.ts`) |
| Configuration | `Dcore` (`configure`, `scope`, `connection`, `fileProvider`, `cacheFile`, `cache`, `logger`, `previewManager`, `memory`, `isConfigured`, `clear`) |
| Records | `Models.*`, `Entities.*`, `Registry`, `ModelKind`, mixins `WithScopedQuery`, `WithModelKind`, `AsEntity` |
| Queries | `ScopableQuery`, `ElasticQuery`, `HazeltreeQuery`, `ElasticHazeltreeQuery`, `Scoped`, `ActiveScope`, `LanguageScope`, `AtDateScope`, `AvailableScope`, `PublishableScope`, `CacheScope`, `QueryExpressions`, `ActiveQueryPaginator`, `PageToken`, `EmptyDataReader`, `PreparedDataReader`, `SearchHelper` |
| Cache | `DependencyCache`, `QueryCache`, `ReusableDependency`, `ResetQueryCacheOnWrite` |
| Links | `Link`, `Element`, `HostHelper`, `HandlerDescriptorFactory`, `HandlerDescriptor`, `ISsrRouteProvider` |
| SEO | `Xeo`, `XeoOg`, `XeoTwitter`, `JsonLdBuilder`, `RobotsService`, `SitemapService`, `MdService`, `ElasticMdService`, `LlmsService`, `JsonLdKind` |
| Other | `FileService`, `ParameterHelper`, `ContentHelper`, `PreviewManager`, `ElasticSchemaKind` |
| Errors | none of its own: `InvalidConfigError` (`@blackcube/active-record`), `InvalidArgumentError`, `LogicError` (`@blackcube/query`), `Error` |
| Requires | `@blackcube/active-record` ^1.0.0-beta01, `@blackcube/query` ^1.0.0-beta01, `@blackcube/fileprovider` ^1.0.0-beta01, `@blackcube/php-compat` ^1.0.0-beta11, `@xmldom/xmldom` ^0.9.12 (`package.json:21-27`) |
| PHP counterpart | `blackcube/dcore` |
| License | BSD-3-Clause |

## Rules

- `Dcore.configure()` once when the application starts, and `QueryExpressions.register(connection)` on the same connection; anything else → `InvalidConfigError: Dcore is not configured. Call Dcore.configure() when the application starts.`
- One HTTP request = one `await Dcore.scope(async () => { … })`. What PHP reads once for a request (parameters, search fields, global SEO entries, file fields, cache dependencies, preview state) is kept for the scope; outside any scope it is read again at each call.
- Public code reads `Entities.*`; administration code reads and writes `Models.*`. Never filter `active` / dates by hand on public code: the Entity query is already `publishable().cache({ ttl: 3600 })`.
- A relation gives records of the kind of the record it is read from, and a relation read from an Entity is publishable.
- Everything that reads the database or a file is a promise. A scope is called with an object: `active({ active: false })`.
- Before a condition on an elastic model (`Content`, `Tag`, `Bloc`, `GlobalXeo`) built by hand, its table schema must have been read: `await new Models.Content().readTableSchema()`, or any call that reads or writes the model.
- An element is addressed by its route (`dcore-c-12`, `dcore-t-3`), never by a hand-built URL; its link comes from its slug.
- The tree (`Content`, `Tag`, `Menu`, `LlmMenu`) and the elastic properties come from `@blackcube/active-record`: read its `llm-doc`.
- The database is created and migrated by PHP: this package has no migration.

## Parts

| File | Content | Read when |
|---|---|---|
| `models.md` | The three layers, capabilities by model, Content / Tag API, ordered pivots, tags, translations, cascade delete, schemas, hosts, parameters, menus. | before reading or writing a record |
| `queries.md` | Query classes, the six scopes, preview, result cache and its dependency, sub-queries, pagination, relevance search. | before writing a query |
| `links.md` | Slug, `Link`, element routes, handler resolution. | before building a URL or routing an element |
| `files.md` | `FileService`: storage layout, file fields, operations. | before handling an upload |
| `xeo.md` | Xeo models and helper, JSON-LD, robots, sitemap, markdown, llms. | before rendering SEO output |
| `integration.md` | `Dcore.configure()`, the scope, what the application provides, build, tests, fixtures, differences with PHP, what is not ported. | before plugging the package in |
| `extension.md` | A model of the application, scopes, cache, preview, logger; what does not extend. | before extending |
