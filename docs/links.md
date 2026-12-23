# Links and routes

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
