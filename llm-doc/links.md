# dcore — Links and routing

## Slug

`Slug` (`src/models/base-slug.ts`): `getHostId()` (1 = served on every domain, another id = that host only), `getPath()`, `getTargetUrl()` + `getHttpCode()` (a redirect, 301 / 302), `isActive()`; relations `getHostQuery()`, `getXeoQuery()`, `getSitemapQuery()`, `getContentQuery()`, `getTagQuery()`.

| Call | Result |
|---|---|
| `await slug.getElement()` | its content, else its tag, else `null` (`:51-53`) |
| `await slug.getLink(): Link` | a redirect (`targetUrl` and `httpCode` set): a link to `targetUrl`; otherwise `//{host}/<path without leading slashes>`, `{host}` already replaced by the name of the host when `hostId > 1` (`:82-101`) |
| `await content.getLink(): Link \| null` (Content, Tag) | the link of its slug with the attribute `hrefLang` = its language; `null` without a slug (`src/traits/link.mixin.ts:34-50`) |

## `Link` (`src/models/link.ts`)

`new Link(rel = '', href = '')`, immutable: each `with…` gives another link. `Link.BASE_HREF` = `'//{host}'`. Measured on the build, 2026-12-09, with `link = new Link('alternate', '//{host}/about')`:

| Call | Result |
|---|---|
| `link.getHref()` | `/about` — the href without `//{host}` |
| `link.isTemplated()` | `true` |
| `link.withTemplate('host', 'www.example.com').getHref()` | `//www.example.com/about`, and `isTemplated()` is then `false` |
| `link.getRels()`, `link.withRel('canonical').getRels()`, `link.withoutRel('alternate').getRels()` | `['alternate']`, `['alternate', 'canonical']`, `[]` |
| `link.withAttribute('hrefLang', 'fr').getAttributes()`, `link.getAttributes()` | `{ hrefLang: 'fr' }`, `{}` |
| `new Link('', 'https://x.y/z').getHref()` | `https://x.y/z` |

Also `withHref(href)`, `withoutAttribute(name)`. An absolute URL is the scheme and the templated href: `` `${scheme}:${link.withTemplate('host', hostname).getHref()}` ``.

## Element routes (`Element`, `src/helpers/element.ts`)

Route format: `dcore-c-<id>` (content), `dcore-t-<id>` (tag). Measured on the build, 2026-12-09:

| Call | Result |
|---|---|
| `Element.createFromRoute('dcore-c-12')` | an element: `getType()` `'content'`, `getId()` `12`, `toRoute()` `'dcore-c-12'` |
| `Element.createFromRoute('dcore-x-1')`, `('/about')`, `('dcore-c-12 ')` | `null` |
| `Element.mapFromRoute('dcore-c-12')`, `('zz')` | `{ type: 'content', id: '12' }`, `null` |
| `Element.mapToRoute({ type: 'tag', id: '3' })`, `({ type: 'zz', id: 1 })`, `({ type: 'content' })` | `'dcore-t-3'`, `null`, `null` |

| Method | Behaviour |
|---|---|
| `Element.createFromRoute(route, modelKind = ModelKind.ENTITY): Element \| null` | parses only, reads nothing (`:63-72`) |
| `Element.createFromModel(model)` | the kind from the class: an Entity is of kind `ENTITY`, a Model `MODEL` (`:42-61`) |
| `await Element.createFromSlug(slug)` | from `slug.getElement()`; `null` without an element |
| `await element.getModel()`, `await element.getModelQuery()` | through `Entities.Content.query()` or `Models.Content.query()` by kind: an element of kind `ENTITY` gives `null` for a row that is not publishable (`:260-290`) |
| `await Element.getLink(route): string \| null` | the href of the slug of the Entity; `null` when the route gives none (`:115-121`) |
| `await Element.getUrlsFromRoutes(routes: string \| string[] \| ActiveQuery): Map<string, string \| null>` | one query for the contents, one for the tags, their slug read with them; Entities only; what was read is kept for the scope (`:131-205`) |
| `await Element.extractUrl(source, fields): string \| null` | the first non-empty field of `source`: a route gives the href of its slug, any other value is given as it is (`:88-109`) |

## Hosts

`await HostHelper.findByHostname(hostname): Host | null`: the active host of that name, else the generic host `id = 1` (`src/helpers/host-helper.ts:17`).

## Handler resolution

`new HandlerDescriptorFactory(routeProvider: ISsrRouteProvider)` (`src/services/handler-descriptor-factory.ts`). It reads Entities.

| Method | Behaviour |
|---|---|
| `await fromElement(element: Content \| Tag): HandlerDescriptor \| null` | route = `Type.getHandler()` of the element; info = `routeProvider.getHandlerInfo(route)`, else `getErrorHandlerInfoByRoute(route)`; `null` without handler or info. The descriptor carries `Type.isNoLanguage()` (`:29-51`) |
| `await fromError(route, languageId): HandlerDescriptor \| null` | the `Type` whose handler is the route, then the first active Content (then Tag) of the type in the language, else in any language, then `fromElement()` (`:57-69`, `:136-157`) |
| `simple(handlerClass, mode, expects = [], dataLoader = null): HandlerDescriptor` | for the special routes (robots, sitemap, llms, markdown) (`:74-81`) |

`HandlerDescriptor` (`src/services/handler-descriptor.ts`): `getClass()`, `getMode()`, `getMethod()`, `getExpects()`, `await getData()` (built when asked), `isNoLanguage()` (whether the Type of the element asks that its language is not forced on the request; `false` for a special route). The data of an element is a list in the order of `expects` (`:89-131`):

| `expects` | Value |
|---|---|
| `'Content'`, `'Tag'` | the element; `Error: Handler expects Content but element is Tag` (or the reverse) on a mismatch |
| `'Content\|Tag'` | the element |
| `'Element'` | `Element.createFromModel(element)` |
| `'Slug'` | its slug; nothing when it has none |

PHP names classes in `expects`; here they are these names.

`ISsrRouteProvider` (`src/interfaces/ssr-route-provider.interfaces.ts`), implemented by the application or by `@blackcube/ssr`:

```typescript
interface IHandlerInfo { class: string; mode: string; method: string | null; expects: string[] }
interface IErrorHandlerInfo extends IHandlerInfo { route: string }

interface ISsrRouteProvider {
    getAvailableRoutes(): string[];
    getErrorHandlerInfo(statusCode: number): IErrorHandlerInfo | null;
    getErrorHandlerInfoByRoute(route: string): IHandlerInfo | null;
    getHandlerInfo(route: string): IHandlerInfo | null;
}
```

Slug generation (`HazeltreeSlugGenerator`) is not ported: a slug row is written by PHP or by the application.
