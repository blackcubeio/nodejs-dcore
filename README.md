# @blackcube/dcore

The data layer of the Blackcube CMS for Node: 25 models, each one as a Model (administration) and as an Entity
(public), six visibility scopes, a cache of query results by table, links and routes, SEO and files. The port of
`blackcube/dcore`: it reads and writes the database the PHP creates and migrates, and gives for the same database what
the PHP gives. No framework. MySQL and MariaDB.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs — both shipped in the
package.

## Installation

```bash
npm install @blackcube/dcore
```

## Getting started

The [NestJS starter](https://github.com/blackcubeio/nestjs-starter) is a complete site on this package, with
`@blackcube/ssr` and `@blackcube/nestjs-cms`. The same starter exists for
[Yii3](https://github.com/blackcubeio/starter), [Slim](https://github.com/blackcubeio/slim-starter),
[Laravel](https://github.com/blackcubeio/laravel-starter) and [Rust](https://github.com/blackcubeio/rust-starter).

## Usage

```typescript
import { Dcore, Element, Entities, QueryExpressions } from '@blackcube/dcore';

QueryExpressions.register(connection);
Dcore.configure({ connection, fileProvider, cacheFile });          // once, when the application starts

await Dcore.scope(async () => {                                    // one HTTP request
    const page = await Entities.Content.query().andWhere({ id: 12 }).one();
    const url = await Element.getLink('dcore-c-12');
});
```

| | |
|---|---|
| [docs/installation.md](docs/installation.md) | Install, `Dcore.configure()`, the memory of a request, the tests |
| [docs/models.md](docs/models.md) | The 25 models, as Models and as Entities; the trees, the blocs, the translations |
| [docs/queries.md](docs/queries.md) | The six scopes, the cache of the results, the search, the pagination |
| [docs/links.md](docs/links.md) | Slugs, links, routes of the elements |
| [docs/seo.md](docs/seo.md) | Xeo, JSON-LD, robots, sitemap, markdown, llms.txt |
| [docs/files.md](docs/files.md) | The files of the contents |

## Related packages

| Package | |
|---|---|
| [`blackcube/dcore`](https://packagist.org/packages/blackcube/dcore) ([GitHub](https://github.com/blackcubeio/dcore)) | the PHP original |
| [`blackcube-dcore`](https://crates.io/crates/blackcube-dcore) ([GitHub](https://github.com/blackcubeio/rust-dcore)) | the port for Rust |

## Tests

`npm test`: the Cests of the PHP package, case for case, and what the PHP gave for the same calls, on a real database.
`DB_URL` in a `.env` file or in the environment; the suite creates and drops tables of its own. See
[docs/installation.md](docs/installation.md).

## License

BSD-3-Clause, see [LICENSE.md](LICENSE.md).
