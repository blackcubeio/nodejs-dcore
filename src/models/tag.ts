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
import type { IIdentifiedClass, IOrderedConfig, IOrderedPivotClass } from '../interfaces/model.interfaces';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { Registry } from '../registry';
import { WithOrderedManagement } from '../traits/ordered-management.mixin';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import type { BaseAuthor } from './base-author';
import type { BaseBloc } from './base-bloc';
import { BaseTag } from './base-tag';
import { ElasticHazeltreeQuery } from './elastic-hazeltree-query';
import type { Language } from './language';

/**
 * Tag model — a taxonomy with a tree structure and elastic properties (`Blackcube\Dcore\Models\Tag`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
export class Tag extends WithOrderedManagement(WithScopedQuery(BaseTag)) {
    /**
     * The id of the elastic schema of the tag. Answered by the elastic properties of the model, as its setter.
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
     * Delete the tag and its descendants, and what goes with it: its slug — the Xeo and the Sitemap of the slug go
     * with it —, the blocs that no content and no tag holds any more, and its translation group when it leaves it
     * empty. All of it in one transaction.
     *
     * @returns the number of rows deleted
     */
    override async delete(): Promise<number> {
        const slugId = this.slugId;
        const translationGroupId = this.translationGroupId;
        const contentBlocClass = Registry.get(ModelKind.MODEL, 'ContentBloc') as IOrderedPivotClass;
        const tagBlocClass = Registry.get(ModelKind.MODEL, 'TagBloc') as IOrderedPivotClass;
        const descendantIds = await (this.constructor as typeof Tag)
            .query()
            .andWhere(['>', 'left', this.getLeft()])
            .andWhere(['<', 'right', this.getRight()])
            .select(['id'])
            .column();
        const allTagIds = [this.getId(), ...descendantIds];
        const blocIds = await tagBlocClass
            .query()
            .andWhere({ tagId: allTagIds })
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
                const remainingTags = Number(await Tag.query().andWhere({ translationGroupId }).count());

                if (remainingTags === 0) {
                    const translationGroup = await (Registry.get(ModelKind.MODEL, 'TagTranslationGroup') as IIdentifiedClass)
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
     * The values of the elastic properties of the tag, by name.
     */
    getData(): Record<string, unknown> {
        return this.getElasticValues();
    }

    /**
     * The path of the tag in the tree.
     */
    getTreePath(): string | null {
        return this.getPath();
    }

    async hasAuthor(author: BaseAuthor): Promise<boolean> {
        return await this.hasOrdered('author', author);
    }

    /**
     * Link a tag as a translation of this one: the two share a translation group, made when neither has one.
     *
     * @param target the tag, or its id as a number or a numeric string
     * @throws InvalidArgumentError when the target is not found
     * @throws LogicError when the two are not at the same level of the tree, when they have the same language, when
     * both have a group, or when the language is in the group already
     */
    async linkTranslation(target: number | string | Tag): Promise<void> {
        const tagClass = this.constructor as typeof Tag;
        let translation: Tag;

        if (isPhpNumeric(target) === true) {
            const read = await tagClass.query().andWhere({ id: Number(phpInteger(target)) }).one();

            if (read === null) {
                throw new InvalidArgumentError('Target Tag not found');
            }

            translation = read;
        } else if (target instanceof Tag) {
            translation = target;
        } else {
            throw new InvalidArgumentError('Invalid target type');
        }

        if (this.getLevel() !== translation.getLevel()) {
            throw new LogicError('Cannot link translations with different tree levels');
        }

        if (this.languageId === translation.getLanguageId()) {
            throw new LogicError('Cannot link translations with the same language');
        }

        if (this.translationGroupId !== null && translation.getTranslationGroupId() !== null) {
            throw new LogicError('Cannot link: both Tags already belong to a TagTranslationGroup');
        }

        if (this.translationGroupId !== null) {
            const existingLanguage = await tagClass
                .query()
                .andWhere({ translationGroupId: this.translationGroupId })
                .andWhere({ languageId: translation.getLanguageId() })
                .one();

            if (existingLanguage !== null) {
                throw new LogicError('Language already exists in TagTranslationGroup');
            }
        }

        if (translation.getTranslationGroupId() !== null) {
            const existingLanguage = await tagClass
                .query()
                .andWhere({ translationGroupId: translation.getTranslationGroupId() })
                .andWhere({ languageId: this.languageId })
                .one();

            if (existingLanguage !== null) {
                throw new LogicError('Language already exists in TagTranslationGroup');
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
                const group = new (Registry.get(ModelKind.MODEL, 'TagTranslationGroup') as IIdentifiedClass)();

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
     * Take a tag out of the translation group of this one. A group left with one tag is emptied and deleted.
     *
     * @param target what leaves the group: this tag when `null`, a tag, the id of a tag as a number or a numeric
     * string, or the tag of a language, by its id or by its model
     * @throws InvalidArgumentError when this tag has no group, when the target is not found or when it is not in
     * the group
     */
    async unlinkTranslation(target: number | string | Language | Tag | null = null): Promise<void> {
        if (this.translationGroupId === null) {
            throw new InvalidArgumentError('Tag is not in a TagTranslationGroup');
        }

        const tagClass = this.constructor as typeof Tag;
        let tagToRemove: Tag | null;

        if (target === null) {
            tagToRemove = this;
        } else if (target instanceof Tag) {
            tagToRemove = target;
        } else if (target instanceof Registry.get<Language>(ModelKind.MODEL, 'Language')) {
            tagToRemove = await tagClass
                .query()
                .andWhere({ translationGroupId: this.translationGroupId })
                .andWhere({ languageId: target.getId() })
                .one();
        } else if (isPhpNumeric(target) === true) {
            tagToRemove = await tagClass
                .query()
                .andWhere({ id: Number(phpInteger(target)) })
                .one();
        } else if (typeof target === 'string') {
            tagToRemove = await tagClass
                .query()
                .andWhere({ translationGroupId: this.translationGroupId })
                .andWhere({ languageId: target })
                .one();
        } else {
            throw new InvalidArgumentError('Invalid target type');
        }

        if (tagToRemove === null) {
            throw new InvalidArgumentError('Target Tag not found');
        }

        if (tagToRemove.getTranslationGroupId() !== this.translationGroupId) {
            throw new InvalidArgumentError('Target Tag is not in the same TagTranslationGroup');
        }

        const groupId = this.translationGroupId;
        const transaction = await this.db().beginTransaction();

        try {
            tagToRemove.setTranslationGroupId(null);
            await tagToRemove.save();

            const remainingCount = Number(await tagClass.query().andWhere({ translationGroupId: groupId }).count());

            if (remainingCount <= 1) {
                const lastMember = await tagClass.query().andWhere({ translationGroupId: groupId }).one();

                if (lastMember !== null) {
                    lastMember.setTranslationGroupId(null);
                    await lastMember.save();
                }

                const group = await (Registry.get(ModelKind.MODEL, 'TagTranslationGroup') as IIdentifiedClass)
                    .query()
                    .andWhere({ id: groupId })
                    .one();

                if (group !== null) {
                    await group.delete();
                }
            }

            if (tagToRemove !== this) {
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
                    pivotClass: Registry.get(ModelKind.MODEL, 'TagBloc') as IOrderedPivotClass,
                    fkColumn: 'tagId',
                    entityIdColumn: 'blocId',
                    owned: true,
                };
                break;
            case 'author':
                config = {
                    pivotClass: Registry.get(ModelKind.MODEL, 'TagAuthor') as IOrderedPivotClass,
                    fkColumn: 'tagId',
                    entityIdColumn: 'authorId',
                    owned: false,
                };
                break;
            default:
                throw new InvalidArgumentError(`Unknown entity type: ${entityType}`);
        }

        return config;
    }
}
