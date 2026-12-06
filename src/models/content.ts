/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    type AbstractActiveRecord,
    type AbstractHazeltreeElasticActiveRecord,
    DefaultDateTimeOnInsert,
    type IModelSource,
    SetDateTimeOnUpdate,
} from '@blackcube/active-record';
import { InvalidArgumentError } from '@blackcube/query';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import { ModelKind } from '../enums/model-kind.enums';
import type { IOrderedConfig, IOrderedPivotClass, ITagPivotClass } from '../interfaces/model.interfaces';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { Registry } from '../registry';
import { WithOrderedManagement } from '../traits/ordered-management.mixin';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { WithTagManagement } from '../traits/tag-management.mixin';
import type { BaseAuthor } from './base-author';
import type { BaseBloc } from './base-bloc';
import { BaseContent } from './base-content';
import { ElasticHazeltreeQuery } from './elastic-hazeltree-query';

/**
 * Content model — a content with a tree structure and elastic properties (`Blackcube\Dcore\Models\Content`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
export class Content extends WithTagManagement(WithOrderedManagement(WithScopedQuery(BaseContent))) {
    /**
     * The id of the elastic schema of the content. Answered by the elastic properties of the model, as its setter.
     */
    declare getElasticSchemaId: () => unknown;

    declare setElasticSchemaId: (elasticSchemaId: unknown) => void;

    static override query<TRecord extends AbstractActiveRecord>(this: new () => TRecord, modelClass: IModelSource<TRecord> | null = null): IScopedQuery<TRecord> {
        return ElasticHazeltreeQuery.create((modelClass ?? this) as unknown as IModelSource<AbstractHazeltreeElasticActiveRecord>) as unknown as IScopedQuery<TRecord>;
    }

    async attachAuthor(author: BaseAuthor, position = 0): Promise<void> {
        await this.attachOrdered('author', author, position);
    }

    async attachBloc(bloc: BaseBloc, position = 0): Promise<void> {
        await this.attachOrdered('bloc', bloc, position);
    }

    async detachAuthor(author: BaseAuthor): Promise<void> {
        await this.detachOrdered('author', author);
    }

    async detachBloc(bloc: BaseBloc): Promise<void> {
        await this.detachOrdered('bloc', bloc);
    }

    async getAuthorCount(): Promise<number> {
        return await this.getOrderedCount('author');
    }

    async getBlocCount(): Promise<number> {
        return await this.getOrderedCount('bloc');
    }

    /**
     * The values of the elastic properties of the content, by name.
     */
    getData(): Record<string, unknown> {
        return this.getElasticValues();
    }

    /**
     * The path of the content in the tree.
     */
    getTreePath(): string | null {
        return this.getPath();
    }

    async hasAuthor(author: BaseAuthor): Promise<boolean> {
        return await this.hasOrdered('author', author);
    }

    async moveAuthor(author: BaseAuthor, position: number): Promise<void> {
        await this.moveOrdered('author', author, position);
    }

    async moveAuthorDown(author: BaseAuthor): Promise<void> {
        await this.moveOrderedDown('author', author);
    }

    async moveAuthorUp(author: BaseAuthor): Promise<void> {
        await this.moveOrderedUp('author', author);
    }

    async moveBloc(bloc: BaseBloc, position: number): Promise<void> {
        await this.moveOrdered('bloc', bloc, position);
    }

    async moveBlocDown(bloc: BaseBloc): Promise<void> {
        await this.moveOrderedDown('bloc', bloc);
    }

    async moveBlocUp(bloc: BaseBloc): Promise<void> {
        await this.moveOrderedUp('bloc', bloc);
    }

    async reorderAuthors(): Promise<void> {
        await this.reorderOrdered('author');
    }

    async reorderBlocs(): Promise<void> {
        await this.reorderOrdered('bloc');
    }

    protected override getOrderedConfig(entityType: string): IOrderedConfig {
        let config: IOrderedConfig;

        switch (entityType) {
            case 'bloc':
                config = {
                    pivotClass: Registry.get(ModelKind.MODEL, 'ContentBloc') as IOrderedPivotClass,
                    fkColumn: 'contentId',
                    entityIdColumn: 'blocId',
                    owned: true,
                };
                break;
            case 'author':
                config = {
                    pivotClass: Registry.get(ModelKind.MODEL, 'ContentAuthor') as IOrderedPivotClass,
                    fkColumn: 'contentId',
                    entityIdColumn: 'authorId',
                    owned: false,
                };
                break;
            default:
                throw new InvalidArgumentError(`Unknown entity type: ${entityType}`);
        }

        return config;
    }

    protected override getTagPivotClass(): ITagPivotClass {
        return Registry.get(ModelKind.MODEL, 'ContentTag') as ITagPivotClass;
    }

    protected override getTagPivotFkColumn(): string {
        return 'contentId';
    }
}
