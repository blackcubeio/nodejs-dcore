# dcore — SEO: Xeo, JSON-LD, sitemap, robots, markdown, llms

For the same database, every output of this part is the one PHP gives, byte for byte (`tests/support/fixtures/php-seo.json`). The services read Entities: what is not publishable is not rendered. The HTTP handlers that serve these outputs live in `@blackcube/ssr` and `@blackcube/nestjs-cms`.

## Models

- `Xeo` (`src/models/base-xeo.ts`), one per `Slug`: `getSlugId()`, `getCanonicalSlugId()` / `isCanonical()`, `getTitle()`, `getDescription()`, `getImage()` (a `@blfs/` path), `getKeywords()`, `isNoindex()`, `isNofollow()`, `isOg()` + `getOgType()`, `isTwitter()` + `getTwitterCard()`, `getJsonldType()`, `isSpeakable()`, `isAccessibleForFree()`, `isActive()` (a Xeo is ignored until it is active); relations `getSlugQuery()`, `getXeoBlocsQuery()`, `getBlocsQuery()`; its SEO blocs are ordered (`attachBloc()`, `moveBloc()`…, `models.md`).
- `GlobalXeo` (`src/models/base-global-xeo.ts`): key `hostId` + `kind`, `getName()`, `isActive()`, elastic values. Kinds: `JsonLdKind.ORGANIZATION` = `'Organization'`, `JsonLdKind.WEB_SITE` = `'WebSite'`, `JsonLdKind.ROBOTS` = `'Robots'`, and the string `'Sitemap'`.
- `Sitemap` (`src/models/base-sitemap.ts`): `getSlugId()`, `getFrequency()`, `getPriority()`, `isActive()`.

## `await Xeo.from(slugIdOrElement: number | Content | Tag): Xeo | null` (`src/helpers/xeo.ts:49-132`)

Public properties: `language`, `alternates` (`{ language, link: Link }[]`), `canonicalLink` (`Link`), `title`, `description`, `image`, `noIndex`, `noFollow`, `keywords`, `jsonLds` (always `null` here: filled by the SSR layer), `og` (`XeoOg`, `type` `'website'` by default), `twitter` (`XeoTwitter`, `type` `'summary'` by default).

| Input | Result |
|---|---|
| a slug id, no such slug | `null` |
| a slug id, Xeo missing or not active | an instance with `language` and `alternates` only |
| a slug id, active Xeo | the fields above; `canonicalLink` from `canonicalSlugId`; `og` / `twitter` when enabled |
| the slug of a Content that has a language | `language`; `alternates` = the page itself, then each translation of its group that has a language and a slug (`:99-126`) |
| a Content or a Tag | `language` only (an error page without a slug) |

## `await new JsonLdBuilder().build(slugId: number, host: string): object[]` (`src/services/json-ld-builder.ts:47-124`)

`[]` unless the slug has an active Xeo. Base URL: `https://<name of the Host row>` when the slug has `hostId > 1`, `https://<host>` otherwise. One `{ '@context': 'https://schema.org', '@graph': [...] }` with, in order:

| Node | Source |
|---|---|
| `Organization` (or the value of `organizationType`) | the GlobalXeo of kind `Organization` of the host, else of the host 1: its name, `url` = the base URL, `logo` (through `Dcore.cacheFile()`), `email`, `telephone`, `address` (`streetAddress`, `postalCode`, `addressLocality`, `addressRegion`, `addressCountry`), `vatID`, `iso6523Code`, `sameAs` (one URL per line), `contactPoint` when `contactType` is set, `foundingDate`, `numberOfEmployees` (`:224-305`) |
| `WebSite` | the GlobalXeo of kind `WebSite`: its name, `url`, `alternateName` and `description` from the `Host` row (when `hostId > 1`), `inLanguage`, a `SearchAction` when `hasSearchAction` and `searchTarget` are set (`:412-449`) |
| the type of the page (`getJsonldType()`) | `name` = `title` or `name` of the first active SEO bloc whose schema is named `Hero`, else the title of the Xeo; `headline` = its `overline`, else the name; `description`, `image` (scaled to a width of 1200) from the bloc, else from the Xeo; `inLanguage`; `author` (one `Person`, or a list) from the authors of the element; `speakable` (`article`, `h1`, `h2`) when enabled; `keywords` (one per line); `isAccessibleForFree` (`:307-388`) |
| `FAQPage` | the active SEO blocs whose schema is named `FAQ` |
| `ImageObject`, `VideoObject` | the active SEO blocs of the schemas `Image` and `Video` |

Titles go through `ContentHelper.cleanTitle()`. The GlobalXeos are read once for a scope (`:504-525`). The base URL travels from one method to the next: one builder serves several requests at the same time. Needs `cacheFile` in the configuration as soon as an image is rendered: without it, `InvalidConfigError: Dcore was given no cacheFile. Give one to Dcore.configure() to read the URL of a stored file.`

## Text outputs

| Service | Behaviour |
|---|---|
| `await new RobotsService().generate(host): string \| null` | the `rawData` of the active GlobalXeo of kind `Robots` of the host; `null` without one (`src/services/xeo/robots-service.ts:15-33`) |
| `await new SitemapService().generate(host, hostname, scheme): string \| null` | each published Content, then Tag, whose slug is active and has an active `Sitemap` row → `<url>` with `loc` = `<scheme>://<hostname>/<path>`, `lastmod` = `dateUpdate` as `Y-m-d`, `changefreq`, `priority`; then the `<url>` of the `rawData` XML of the GlobalXeo of kind `Sitemap` whose `loc` is new; `null` without a URL (`sitemap-service.ts:39-69`, `:132-170`) |
| raw sitemap | parsed with `@xmldom/xmldom`; anything the parser reports, a warning included, makes the raw sitemap ignored (`:200-220`) |
| `await new MdService(elasticMd).generate(host, hostname, path, scheme): string \| null` | the active slug of the host whose `path` is exactly `path` (as stored, without the `.md` suffix) → `renderMarkdown()` of its element; `null` otherwise (`md-service.ts:29-46`) |
| `await new LlmsService(elasticMd).generate(scheme, hostname, languageId = null)`, `generateFull(…)` | below |

## `ElasticMdService.renderMarkdown(model: Content | Tag, scheme, hostname): Promise<string>` (`src/services/elastic-md-service.ts:61-93`)

The markdown of the element (its page schema), then of each of its blocs in order, each from the `mdMapping` template of its schema, read line by line (`:16-26`):

| Template | Gives |
|---|---|
| `{field}` | the value, empty when missing |
| `{?field}` | the value; the line is removed when it is empty |
| `{field:rich}` | HTML converted to markdown |
| `{a} OR {b}` | the first non-empty value; the line is removed when both are empty |
| `{#field}` | a heading prefix: as many `#` as the value |

A bloc whose schema has no `mdMapping` is left out. Then: a stored image `![alt](@blfs/…)` takes its public URL (`Dcore.cacheFile()`), an image without URL is removed, internal links become absolute (`<scheme>://<hostname>…`). The result ends with one line feed. The export to and the import from an LLM (`export`, `import`) are not ported.

## `LlmsService` (`src/services/xeo/llms-service.ts`)

- Root: the `LlmMenu` of level 1 whose linked content or tag has the language asked, else the first root in natural order. No root → `null`.
- Opens with `# <PROJECT / NAME>`, then `> <PROJECT / SUMMARY>` when set; both read by `ParameterHelper.get()` in the language of the element linked to the root (`NAME.FR`), else in their plain form. No `PROJECT` / `NAME` → `null`.
- A node linked to a content or a tag that is not published, or without an active slug, is left out with its descendants; a node linked to nothing is kept (`renderTree()`).
- Then the root and its descendants, in natural order:
  - a node of level 2 → `## <name>`, the name of the node, else the title of the Xeo of the linked element, else its name;
  - a node whose linked element has an active slug → `- [<name>](<scheme>://<hostname>/<path>.md): <description>`; the description is the one of the node, else the title of the linked element; it is left out when empty or equal to the name;
  - `generateFull()` adds, after the lines of the node, the markdown of the linked element with its headings two levels down; a section that falls beyond the sixth level goes with its text.
