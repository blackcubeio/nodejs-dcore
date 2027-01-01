# dcore — Models

## Three layers

| Layer | Content | Example |
|---|---|---|
| `models/base-x.ts` — `BaseX` (abstract) | extends `WithModelKind(MagicActiveRecord)`, or `AbstractElasticActiveRecord` / `AbstractHazeltreeActiveRecord` / `AbstractHazeltreeElasticActiveRecord` of `@blackcube/active-record` (+ `WithLink` on Content and Tag); `protected` columns with `getX()` / `setX()` / `isX()`; relations `getXxxQuery()` | `src/models/base-content.ts:19`, `:45-163` |
| `models/x.ts` — `Models.X` | `@DefaultDateTimeOnInsert(null, 'dateCreate')`, `@DefaultDateTimeOnInsert(null, 'dateUpdate')`, `@SetDateTimeOnUpdate(null, 'dateUpdate')`, `@ResetQueryCacheOnWrite()`; `WithScopedQuery` (+ `WithOrderedManagement`, `WithTagManagement`); `static query()`; business methods | `src/models/content.ts:33-47` |
| `entities/x.ts` — `Entities.X` | `class X extends AsEntity(Models.X)`: kind `ModelKind.ENTITY`, `query()` = the Model's `query().publishable().cache({ ttl: 3600 })` — cached only for `LlmMenu` (`AsEntity(LlmMenuModel, false)`) | `src/entities/entity.mixin.ts:43-55` |

```typescript
import { Entities, Models } from '@blackcube/dcore';

const drafts = await Models.Content.query().andWhere({ active: false }).all();    // administration
const page = await Entities.Content.query().andWhere({ slugId: 12 }).one();       // public
```

- `record.isEntityKind()`: `false` on a Model, `true` on an Entity (measured on the build, 2026-12-09).
- `Registry.get(ModelKind.MODEL | ModelKind.ENTITY, 'Content')` gives the class of a kind by name; `Registry.sameKind(record, 'Slug')` the class of the kind of a record; an unknown name → `InvalidConfigError: No model is registered under the name 'Zz'.` (`src/registry.ts:24-60`). Relations use it: they give Entities from an Entity, Models from a Model.
- The date decorators are not inherited: each final Model repeats them.

The 25 names, under both `Models` and `Entities`: `Author`, `Bloc`, `Content`, `ContentAuthor`, `ContentBloc`, `ContentTag`, `ContentTranslationGroup`, `ElasticSchema`, `GlobalXeo`, `Host`, `Language`, `LlmMenu`, `Menu`, `Parameter`, `SchemaSchema`, `Sitemap`, `Slug`, `Tag`, `TagAuthor`, `TagBloc`, `TagTranslationGroup`, `Type`, `TypeElasticSchema`, `Xeo`, `XeoBloc`.

## Capabilities

| Model | Table | Tree | Elastic | Blocs | Tags | Authors | Slug |
|---|---|---|---|---|---|---|---|
| `Content` | `contents` | yes | yes | yes | yes | yes | yes |
| `Tag` | `tags` | yes | yes | yes | — | yes | yes |
| `Bloc` | `blocs` | — | yes | — | — | — | — |
| `Menu` | `menus` | yes | — | — | — | — | — |
| `LlmMenu` | `llmMenus` | yes | — | — | — | — | — |
| `GlobalXeo` | `globalXeos` | — | yes | — | — | — | — |
| `Xeo` | `xeos` | — | — | yes (SEO blocs) | — | — | — |

Support: `Slug`, `Host` (`id = 1` is the generic host), `Type`, `Language` (string key: `fr`, `en`), `ElasticSchema`, `Author`, `Sitemap`, `Parameter` (key `domain` + `name`), the two translation groups. Pivots: `ContentBloc`, `TagBloc`, `XeoBloc`, `ContentAuthor`, `TagAuthor` (ordered, column `order`), `ContentTag`, `TypeElasticSchema`, `SchemaSchema`.

## Content

Accessors by column: `getId()`, `getName()` / `setName()`, `getSlugId()` / `setSlugId()`, `getLanguageId()` / `setLanguageId()`, `getTypeId()` / `setTypeId()`, `isActive()` / `setActive()`, `getDateStart()` / `getDateEnd()`, `getDateCreate()`, `getDateUpdate()`; tree and elastic members from `@blackcube/active-record`.

Relations (`src/models/base-content.ts:45-163`): `getSlugQuery()`, `getTypeQuery()`, `getLanguageQuery()`, `getContentBlocsQuery()`, `getBlocsQuery()` (in the order of the pivot), `getContentTagsQuery()`, `getTagsQuery()`, `getContentTranslationGroupQuery()`, `getTranslationsQuery()` (the other members of the group; an empty query without a group), `getContentAuthorsQuery()`, `getAuthorsQuery()` (ordered). Read one by `await content.relation('blocs')`, or query it: `content.getBlocsQuery().andWhere(…)`.

`Models.Content` (`src/models/content.ts`): `getTreePath()`, `getElasticSchemaId()` / `setElasticSchemaId()`, `getData()` (the elastic values), `await getLink()` (the link of its slug, `links.md`), the methods below. `Models.Tag` has the same surface without tags, on `TagBloc`, `TagAuthor`, `TagTranslationGroup`.

```typescript
const content = new Models.Content();

content.setName('About');
content.setLanguageId('en');
content.setSlugId(slug.getId());
await content.saveInto(parent);
```

## Ordered pivots (`WithOrderedManagement`, `src/traits/ordered-management.mixin.ts`)

On `Content` and `Tag` for blocs (owned) and authors (not owned); on `Xeo` for its SEO blocs.

| Method | Behaviour |
|---|---|
| `await attachBloc(bloc, position = 0)`, `attachAuthor(author, position = 0)` | idempotent; position from 1; `0` or past the end appends; the next rows are shifted; in a transaction |
| `await detachBloc(bloc)`, `detachAuthor(author)` | the pivot row is deleted, the bloc itself too (owned), the gap closed; nothing when not attached |
| `await moveBloc(bloc, position)`, `moveAuthor(…)` | clamped to `[1, count]` |
| `await moveBlocUp(bloc)` / `moveBlocDown(bloc)`, `moveAuthorUp` / `Down` | swap with the neighbour; nothing at the ends |
| `await reorderBlocs()`, `reorderAuthors()` | renumber 1, 2, 3… |
| `await getBlocCount()`, `getAuthorCount()`, `hasAuthor(author)` | |

## Tags (`WithTagManagement`, Content only, `src/traits/tag-management.mixin.ts:69-160`)

`await attachTag(tag)` idempotent; `detachTag(tag)` deletes the pivot only; `hasTag(tag)`; `syncTags(tags)` attaches the missing and detaches the others (`syncTags([])` clears); `getTagCount()`. Tags are shared and unordered.

## Translations (`src/models/content.ts:174-340`)

| Call | Behaviour |
|---|---|
| `await linkTranslation(target: number \| string \| Content)` | joins the group of one of the two, or creates a `ContentTranslationGroup`; in a transaction |
| errors of `linkTranslation` | `InvalidArgumentError: Target Content not found`, `Invalid target type`; `LogicError: Cannot link translations with the same language`, `Cannot link: both Contents already belong to a ContentTranslationGroup`, `Language already exists in ContentTranslationGroup` |
| `await unlinkTranslation(target: number \| string \| Language \| Content \| null = null)` | `null` is the content itself; an id, a language code, a `Language` or a `Content`; when one member remains the group is dissolved |
| errors of `unlinkTranslation` | `InvalidArgumentError: Content is not in a ContentTranslationGroup`, `Target Content not found`, `Target Content is not in the same ContentTranslationGroup`, `Invalid target type` |

Same API on `Tag` with `TagTranslationGroup`.

## Cascade delete

`await content.delete(): number` (`src/models/content.ts:64-130`): the content and its descendants, its slug (the Xeo and the Sitemap of the slug go with it), the blocs that no content and no tag holds any more, and its translation group when it leaves it empty — all in one transaction. `Tag.delete()` mirrors it.

## Schemas and types

- `ElasticSchema`: `getKind(): ElasticSchemaKind` (`COMMON` everywhere but SEO, `PAGE` contents and tags, `BLOC` blocs, `XEO` SEO blocs and GlobalXeo), `getMdMapping()` (the markdown template, `xeo.md`), `isBuiltin()`, `isHidden()`, `getOrder()`, `isActive()`.
- `Type`: `getName()`, `getHandler()` (the name of the SSR route that renders the elements of the type), `isContentAllowed()`, `isTagAllowed()`, `isNoLanguage()` (the language of an element of this type is left out of the request), `getElasticSchemasQuery()` (the schemas allowed).
- `SchemaSchema`: a regular schema → a SEO schema, with a JSON `mapping`.

## Hosts, languages, parameters, menus

- `Host`: `getName()`, `isActive()`, `getSiteName()`, `getSiteAlternateName()`, `getSiteDescription()`. `await HostHelper.findByHostname(hostname)`: the active host of that name, else the generic host `id = 1`, in one query (`src/helpers/host-helper.ts:17`).
- `Parameter`: `domain`, `name`, `value`. `await ParameterHelper.get(domain, name, languageId = null): string | null` (`src/helpers/parameter-helper.ts:25`): the table is read once for a scope; with a language, `<name>.<LANGUAGE ID IN UPPER CASE>` (`SUMMARY.FR`) first, then `<name>`.
- `Menu`: tree; `hostId`, `languageId`, `route` (an element route or `null`), `queryString`. `LlmMenu`: tree; `name`, `description`, `contentId` or `tagId`, `getContentQuery()`, `getTagQuery()`; rendered by `LlmsService`.

## `ContentHelper` (static, no database)

Measured on the build, 2026-12-09:

| Call | Result |
|---|---|
| `htmlToMarkdown('<p>Hello <strong>world</strong> and <a href="/a">link</a></p><ul><li>one</li><li>two</li></ul>')` | `Hello **world** and [link](/a)`, blank line, `- one`, `- two` |
| `markdownToHtml('Hello **world** and [link](/a)')` | `<p>Hello <strong>world</strong> and <a href="/a" target="_blank">link</a></p>` |
| `cleanTitle('<p>Hello <em>world</em></p>')` | `Hello world` |
| `containsKnownHtml('<p>a</p>')`, `containsKnownHtml('a < b')` | `true`, `false` |

Also `cleanHeadingLine(line)`. The conversions give what PHP gives (`php-content-helper.json`).
