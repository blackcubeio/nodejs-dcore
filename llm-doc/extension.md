# dcore — Extension

## Extension points

| Need | Point |
|---|---|
| a model of the application, with the scopes and the cache of dcore | `WithModelKind` + `WithScopedQuery` + `AsEntity`, then `Registry.register()` |
| a record of `@blackcube/active-record` that only wants the scopes | `static query()` returning `ScopableQuery.createFor(this)` |
| a scope of the application | a class with `static name()` and `process()`, given to `query.addScope()` |
| a query class of the application | `extends Scoped(<query class of active-record>)`, declared as a sub-query |
| where the results are kept | an `ICache` given to `Dcore.configure({ cache })` |
| what a cached result depends on | an `ICacheDependency` given to `cache({ dependency })` |
| the preview | an `IPreviewContext` given to `Dcore.configure({ previewContext })` |
| the routes of the handlers | an `ISsrRouteProvider` given to `HandlerDescriptorFactory` |
| another rendering | a subclass of a service: their steps are `protected` methods |

## A model of the application

Measured on the build, 2026-12-09 (table `products`, no `active` column):

```typescript
import { MagicActiveRecord } from '@blackcube/active-record';
import { AsEntity, ModelKind, Registry, WithModelKind, WithScopedQuery } from '@blackcube/dcore';

abstract class BaseProduct extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected name = '';

    override tableName(): string {
        return '{{%products}}';
    }
}

class Product extends WithScopedQuery(BaseProduct) {
}

class ProductEntity extends AsEntity(Product) {
}

Registry.register(ModelKind.MODEL, { Product });
Registry.register(ModelKind.ENTITY, { Product: ProductEntity });
```

| Call | Result |
|---|---|
| `Product.query()` | a `ScopableQuery` with the six scopes |
| `new Product().isEntityKind()`, `new ProductEntity().isEntityKind()` | `false`, `true` |
| `ProductEntity.query()` | states `cacheEnabled` `true`, `cacheTtl` `3600`; no condition, the model having no `active` property |
| `Registry.sameKind(new ProductEntity(), 'Product')` | `ProductEntity` |

- A relation asks the class of its own kind: `this.hasOne(Registry.sameKind(this, 'Host'), { id: 'hostId' })` (`src/registry.ts:11-23`).
- The cache dependency is `MAX(dateUpdate)` of the table: a cached model needs a `dateUpdate` column, the date decorators of `@blackcube/active-record` and `@ResetQueryCacheOnWrite()` on its Model (`src/models/content.ts:33-36`); otherwise give `cache({ dependency })` your own.
- `AsEntity(Model, false)` gives an Entity that is cached and not publishable.
- Another lifetime: override `static query()` in the Entity; `3600` is written in `AsEntity` (`src/entities/entity.mixin.ts:50`).
- `Registry.register()` under a name already taken replaces the class the relations give (`src/registry.ts:45-49`); `Element` and the services import the classes of dcore and do not ask the registry.

## A scope

```typescript
import type { IActiveRecordConstructor, IScopableQuery, IScopeParameters } from '@blackcube/active-record';

class FeaturedScope {
    static name(): string {
        return 'featured';
    }

    process(query: IScopableQuery, _modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        query.andWhere({ featured: parameters?.value('featured') ?? true });
    }
}

const featured = Product.query().addScope(FeaturedScope).scope('featured');
```

Measured: the condition is `{ '{{%products}}.[[featured]]': true }`; an unknown name → `UnknownScopeError: Unknown scope or method: ScopableQuery::zz()`. A scope reads the configuration through `Dcore` (`Dcore.isConfigured()`, `Dcore.previewManager()`) and the shared state through `query.getState()` / `setState()`, as the scopes of dcore do (`src/models/scopes/available-scope.ts:23-56`).

## A query class

```typescript
import { AbstractScopableQuery, type AbstractActiveRecord } from '@blackcube/active-record';
import { QueryExpressions, Scoped } from '@blackcube/dcore';
import { QueryExpressionBuilder } from '@blackcube/query';

class ProductQuery<TModel extends AbstractActiveRecord = AbstractActiveRecord> extends Scoped(AbstractScopableQuery)<TModel> {
    featured(parameters: { featured?: boolean } = {}): this {
        return this.scope('featured', parameters);
    }

    protected override registerDcoreScopes(): this {
        return super.registerDcoreScopes().addScope(FeaturedScope);
    }
}

QueryExpressions.BUILDERS.set(ProductQuery, QueryExpressionBuilder);
QueryExpressions.register(connection);
```

`Scoped` gives `create()`, the six scope methods, the cache on `one()` / `all()` / `scalar()` and the deferred publishable (`src/models/scoped.mixin.ts:49-209`). Protected and overridable: `registerDcoreScopes()`, `cacheKey(method, rawSql)`, `dependency()`, `resultCache()`. A query class that is not in `QueryExpressions.BUILDERS` cannot be the value of a condition (`NotSupportedError`, see the `llm-doc` of `@blackcube/query`). The model returns it from `static query()`: `ProductQuery.create(modelClass ?? this)`.

## Cache, dependency, preview, logger

```typescript
import type { ICache } from '@blackcube/active-record';
import type { ICacheDependency, IPreviewContext } from '@blackcube/dcore';

class RedisCache implements ICache {
    async get<TValue = unknown>(key: string): Promise<TValue | null> { … }
    async set(key: string, value: unknown, ttl: number | null = null): Promise<void> { … }
    async delete(key: string): Promise<void> { … }
}

class CatalogVersion implements ICacheDependency {
    async generateDependencyData(): Promise<unknown> { … }   // plain data, compared with ===
}

class CookiePreview implements IPreviewContext {
    getData() { return { active: true, simulateDate: '2026-12-24' }; }
    getJwt() { return null; }
}
```

- What is kept under a key is `{ value, hasDependency, dependencyData }` (`src/cache/dependency-cache.ts:13-17`): the handler must give back what it was given.
- `new ReusableDependency('app.dep.catalog', '{{%products}}', '{{%prices}}')` is the ready-made dependency on the latest `dateUpdate` of several tables.
- A preview context that reads the request must read it from the scope of the request: `Dcore.previewManager()` builds the manager once for a scope, from the one context of the configuration.

## Services

No class is final and the steps of each service are `protected`: `JsonLdBuilder` (`buildOrganization`, `buildWebSite`, `buildType`, `buildAuthor`, `buildFaq`, `buildImage`, `buildVideo`, `imageUrl`, `readGlobalXeos`, `readXeoBlocs`), `LlmsService` (`findRoot`, `renderTree`, `renderNode`, `renderLink`, `shiftHeadings`…), `ElasticMdService` (`dataToMarkdown`, `processTemplateLine`, `rewriteFileUrls`, `rewriteInternalLinks`…), `SitemapService` (`getCmsUrls`, `addUrl`, `parseRawSitemap`, `generateXml`), `HandlerDescriptorFactory` (`buildElementData`, `firstTypedElement`), `FileService` (`fileFieldsFromSchema`, `processFileValues`…). `Element` keeps its route format in `protected static` members (`regex`, `routeMapping`, `route`, `modelMapping`, `src/helpers/element.ts:29-47`).

A subclass that changes an output leaves the outputs of PHP: the fixtures no longer hold for it.

## Internal

`src/internal/mixin.ts` (the argument type of the mixins), `EmptyDataReader` and `PreparedDataReader` (what `each()` returns), `ResetQueryCacheOnWriteHandler` (behind the decorator), the `traits/*` mixins that are not exported (`WithLink`, `WithOrderedManagement`, `WithTagManagement`): they serve the models of dcore.

## Not extensible

- One configuration for a process: `Dcore` is static, and `configure()` sets the connection of every model. Two databases in one process are not served.
- `Models` and `Entities` are module namespaces: a class is not added to them; it lives in the application and is registered in `Registry`.
- The memory of a scope has no option: it lasts the callback of `Dcore.scope()`, no more.
- What is not ported (`integration.md`) has no hook here: migrations, import, mapper, Xeo refresh, slug generation.
