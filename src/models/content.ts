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
import { isPhpNumeric, phpInteger } from '@blackcube/php-js-toolkit';
import { InvalidArgumentError, LogicError } from '@blackcube/query';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import { ModelKind } from '../enums/model-kind.enums';
import type { IIdentifiedClass, IOrderedConfig, IOrderedPivotClass, ITagPivotClass } from '../interfaces/model.interfaces';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { Registry } from '../registry';
import { WithOrderedManagement } from '../traits/ordered-management.mixin';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import { WithTagManagement } from '../traits/tag-management.mixin';
import type { BaseAuthor } from './base-author';
import type { BaseBloc } from './base-bloc';
import { BaseContent } from './base-content';
import { ElasticHazeltreeQuery } from './elastic-hazeltree-query';
import type { Language } from './language';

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

    /**
     * Delete the content and its descendants, and what goes with it: its slug — the Xeo and the Sitemap of the slug
     * go with it —, the blocs that no content and no tag holds any more, and its translation group when it leaves
     * it empty. All of it in one transaction.
     *
     * @returns the number of rows deleted
     */
    override async delete(): Promise<number> {
        const slugId = this.slugId;
        const translationGroupId = this.translationGroupId;
        const contentBlocClass = Registry.get(ModelKind.MODEL, 'ContentBloc') as IOrderedPivotClass;
        const tagBlocClass = Registry.get(ModelKind.MODEL, 'TagBloc') as IOrderedPivotClass;
        const descendantIds = await (this.constructor as typeof Content)
            .query()
            .andWhere(['>', 'left', this.getLeft()])
            .andWhere(['<', 'right', this.getRight()])
            .select(['id'])
            .column();
        const allContentIds = [this.getId(), ...descendantIds];
        const blocIds = await contentBlocClass
            .query()
            .andWhere({ contentId: allContentIds })
            .select(['blocId'])
            .column();
        const transaction = await this.db().beginTransaction();
        let deletedCount: number;

        try {
            deletedCount = await super.delete();

            if (slugId !== null) {
                const slug = await (Registry.get(ModelKind.MODEL, 'Slug') as IIdentifiedClass).query().andWhere({ id: slugId }).one();

                if (slug !== null) {
                    await slug.delete();
                }
            }

            for (const blocId of blocIds) {
                const contentCount = Number(await contentBlocClass.query().andWhere({ blocId }).count());
                const tagCount = Number(await tagBlocClass.query().andWhere({ blocId }).count());

                if (contentCount === 0 && tagCount === 0) {
                    const bloc = await (Registry.get(ModelKind.MODEL, 'Bloc') as IIdentifiedClass).query().andWhere({ id: blocId }).one();

                    if (bloc !== null) {
                        await bloc.delete();
                    }
                }
            }

            if (translationGroupId !== null) {
                const remainingContents = Number(await Content.query().andWhere({ translationGroupId }).count());

                if (remainingContents === 0) {
                    const translationGroup = await (Registry.get(ModelKind.MODEL, 'ContentTranslationGroup') as IIdentifiedClass)
                        .query()
                        .andWhere({ id: translationGroupId })
                        .one();

                    if (translationGroup !== null) {
                        await translationGroup.delete();
                    }
                }
            }

            await transaction.commit();
        } catch (error: unknown) {
            await transaction.rollBack();
            throw error;
        }

        return deletedCount;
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

    /**
     * Link a content as a translation of this one: the two share a translation group, made when neither has one.
     *
     * @param target the content, or its id as a number or a numeric string
     * @throws InvalidArgumentError when the target is not found
     * @throws LogicError when the two have the same language, when both have a group, or when the language is in
     * the group already
     */
    async linkTranslation(target: number | string | Content): Promise<void> {
        const contentClass = this.constructor as typeof Content;
        let translation: Content;

        if (isPhpNumeric(target) === true) {
            const read = await contentClass.query().andWhere({ id: Number(phpInteger(target)) }).one();

            if (read === null) {
                throw new InvalidArgumentError('Target Content not found');
            }

            translation = read;
        } else if (target instanceof Content) {
            translation = target;
        } else {
            throw new InvalidArgumentError('Invalid target type');
        }

        if (this.languageId === translation.getLanguageId()) {
            throw new LogicError('Cannot link translations with the same language');
        }

        if (this.translationGroupId !== null && translation.getTranslationGroupId() !== null) {
            throw new LogicError('Cannot link: both Contents already belong to a ContentTranslationGroup');
        }

        if (this.translationGroupId !== null) {
            const existingLanguage = await contentClass
                .query()
                .andWhere({ translationGroupId: this.translationGroupId })
                .andWhere({ languageId: translation.getLanguageId() })
                .one();

            if (existingLanguage !== null) {
                throw new LogicError('Language already exists in ContentTranslationGroup');
            }
        }

        if (translation.getTranslationGroupId() !== null) {
            const existingLanguage = await contentClass
                .query()
                .andWhere({ translationGroupId: translation.getTranslationGroupId() })
                .andWhere({ languageId: this.languageId })
                .one();

            if (existingLanguage !== null) {
                throw new LogicError('Language already exists in ContentTranslationGroup');
            }
        }

        const transaction = await this.db().beginTransaction();

        try {
            if (this.translationGroupId !== null) {
                translation.setTranslationGroupId(this.translationGroupId);
                await translation.save();
            } else if (translation.getTranslationGroupId() !== null) {
                this.translationGroupId = translation.getTranslationGroupId();
                await this.save();
            } else {
                const group = new (Registry.get(ModelKind.MODEL, 'ContentTranslationGroup') as IIdentifiedClass)();

                await group.save();

                this.translationGroupId = group.getId();
                await this.save();

                translation.setTranslationGroupId(group.getId());
                await translation.save();
            }

            await transaction.commit();
        } catch (error: unknown) {
            await transaction.rollBack();
            throw error;
        }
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

    /**
     * Take a content out of the translation group of this one. A group left with one content is emptied and deleted.
     *
     * @param target what leaves the group: this content when `null`, a content, the id of a content as a number or
     * a numeric string, or the content of a language, by its id or by its model
     * @throws InvalidArgumentError when this content has no group, when the target is not found or when it is not
     * in the group
     */
    async unlinkTranslation(target: number | string | Language | Content | null = null): Promise<void> {
        if (this.translationGroupId === null) {
            throw new InvalidArgumentError('Content is not in a ContentTranslationGroup');
        }

        const contentClass = this.constructor as typeof Content;
        let contentToRemove: Content | null;

        if (target === null) {
            contentToRemove = this;
        } else if (target instanceof Content) {
            contentToRemove = target;
        } else if (target instanceof Registry.get<Language>(ModelKind.MODEL, 'Language')) {
            contentToRemove = await contentClass
                .query()
                .andWhere({ translationGroupId: this.translationGroupId })
                .andWhere({ languageId: target.getId() })
                .one();
        } else if (isPhpNumeric(target) === true) {
            contentToRemove = await contentClass
                .query()
                .andWhere({ id: Number(phpInteger(target)) })
                .one();
        } else if (typeof target === 'string') {
            contentToRemove = await contentClass
                .query()
                .andWhere({ translationGroupId: this.translationGroupId })
                .andWhere({ languageId: target })
                .one();
        } else {
            throw new InvalidArgumentError('Invalid target type');
        }

        if (contentToRemove === null) {
            throw new InvalidArgumentError('Target Content not found');
        }

        if (contentToRemove.getTranslationGroupId() !== this.translationGroupId) {
            throw new InvalidArgumentError('Target Content is not in the same ContentTranslationGroup');
        }

        const groupId = this.translationGroupId;
        const transaction = await this.db().beginTransaction();

        try {
            contentToRemove.setTranslationGroupId(null);
            await contentToRemove.save();

            const remainingCount = Number(await contentClass.query().andWhere({ translationGroupId: groupId }).count());

            if (remainingCount <= 1) {
                const lastMember = await contentClass.query().andWhere({ translationGroupId: groupId }).one();

                if (lastMember !== null) {
                    lastMember.setTranslationGroupId(null);
                    await lastMember.save();
                }

                const group = await (Registry.get(ModelKind.MODEL, 'ContentTranslationGroup') as IIdentifiedClass)
                    .query()
                    .andWhere({ id: groupId })
                    .one();

                if (group !== null) {
                    await group.delete();
                }
            }

            if (contentToRemove !== this) {
                await this.refresh();
            }

            await transaction.commit();
        } catch (error: unknown) {
            await transaction.rollBack();
            throw error;
        }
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
