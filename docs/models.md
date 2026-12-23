# Models and Entities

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
