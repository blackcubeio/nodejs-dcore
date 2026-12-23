# Documentation — @blackcube/dcore

The data layer of the Blackcube CMS for Node: 25 models, each one as a Model (administration) and as an Entity
(public), six visibility scopes, a cache of query results by table, links and routes, SEO and files. The port of
`blackcube/dcore`: it reads and writes the database the PHP creates and migrates, and gives for the same database what
the PHP gives. No framework. MySQL and MariaDB.

## What this package gives you

```
  Dcore.configure({ connection, fileProvider, cacheFile, cache })       once, when the application starts
        │
        └─ Dcore.scope(async () => { … })                               one HTTP request
              │
              ├─ Entities.Content.query()…one()                         what a visitor may see, cached
              ├─ Models.Content.query()…all()                           every row, to administrate
              ├─ Element.getLink('dcore-c-12')                          the link of a page
              ├─ Xeo.from(slugId), new JsonLdBuilder().build(…)         the SEO of a page
              └─ RobotsService, SitemapService, MdService, LlmsService  the documents of the site
```

## Contents

| File | Topic |
|---|---|
| [installation.md](installation.md) | Install, `Dcore.configure()`, the memory of a request, the tests |
| [models.md](models.md) | The 25 models, as Models and as Entities; the trees, the blocs, the translations |
| [queries.md](queries.md) | The six scopes, the cache of the results, the search, the pagination |
| [links.md](links.md) | Slugs, links, routes of the elements |
| [seo.md](seo.md) | Xeo, JSON-LD, robots, sitemap, markdown, llms.txt |
| [files.md](files.md) | The files of the contents |

## When to use what

| You want to… | Use |
|---|---|
| Show a page to a visitor | `Entities.*` |
| Create, change or list everything | `Models.*` |
| Preview a date | `atDate()` before `publishable()` |
| Link to a page | `Element.getLink(route)`, never a URL written by hand |
| Write the head of a page | `Xeo.from()` and `JsonLdBuilder`, or `@blackcube/ssr` which writes the tags |
| Mount the CMS in NestJS | `@blackcube/nestjs-cms` |

## Conventions

- **An Entity is what a visitor may see.** Its query is already published and cached: no condition on `active` or on the
  dates is written by hand.
- **One request, one scope.** What the PHP reads once for a request is kept for the time of `Dcore.scope()`.
- **What reads the database or a file is a promise**; `each()` is read with `for await`.
- **The PHP owns the schema.** This package has no migration.

## Differences with the PHP package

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
