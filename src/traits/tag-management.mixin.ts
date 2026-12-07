/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord } from '@blackcube/active-record';
import { phpUcfirst } from '@blackcube/php-js-toolkit';
import type { IIdentified, ITagPivotClass } from '../interfaces/model.interfaces';
import type { IMixinArguments } from '../internal/mixin';
import type { BaseTag } from '../models/base-tag';

/**
 * A class of records the mixin is applied to.
 */
type IIdentifiedRecordBase = abstract new (...values: IMixinArguments) => AbstractActiveRecord & IIdentified;

/**
 * What the mixin gives the instances of the class it is applied to: the class that applies it names the pivot and
 * its column.
 */
export declare abstract class TagManagement {
    /**
     * Attach a tag; nothing when it is attached already.
     */
    attachTag(tag: BaseTag): Promise<void>;

    /**
     * Detach a tag. The tag is kept: tags are shared.
     */
    detachTag(tag: BaseTag): Promise<void>;

    /**
     * How many tags are attached.
     */
    getTagCount(): Promise<number>;

    /**
     * Whether a tag is attached.
     */
    hasTag(tag: BaseTag): Promise<boolean>;

    /**
     * Attach the tags of a list that are not attached, detach the attached ones that are not in the list.
     */
    syncTags(tags: BaseTag[]): Promise<void>;

    /**
     * The class of the pivot, as `ContentTag`.
     */
    protected abstract getTagPivotClass(): ITagPivotClass;

    /**
     * The column of the pivot that holds the id of the record, as `contentId`.
     */
    protected abstract getTagPivotFkColumn(): string;
}

/**
 * What the mixin gives the class it is applied to.
 */
type ITagManagementBase = abstract new (...values: IMixinArguments) => TagManagement;

/**
 * Manages the tags attached to a record (`Blackcube\Dcore\Traits\TagManagementTrait`). Applied on Content.
 *
 *     export class Content extends WithTagManagement(WithOrderedManagement(WithScopedQuery(BaseContent))) { … }
 */
export function WithTagManagement<TBase extends IIdentifiedRecordBase>(Base: TBase): TBase & ITagManagementBase {
    abstract class TaggedRecord extends Base {
        async attachTag(tag: BaseTag): Promise<void> {
            const pivotClass = this.getTagPivotClass();
            const fkColumn = this.getTagPivotFkColumn();
            const existing = await pivotClass
                .query()
                .andWhere({
                    [fkColumn]: this.getId(),
                    tagId: tag.getId(),
                })
                .one();

            if (existing === null) {
                const pivot = new pivotClass();

                Reflect.apply(Reflect.get(pivot, this.getTagPivotSetterMethod()) as (id: number | null) => void, pivot, [this.getId()]);
                pivot.setTagId(tag.getId() as number);
                await pivot.save();
            }
        }

        async detachTag(tag: BaseTag): Promise<void> {
            const pivotClass = this.getTagPivotClass();
            const fkColumn = this.getTagPivotFkColumn();
            const pivot = await pivotClass
                .query()
                .andWhere({
                    [fkColumn]: this.getId(),
                    tagId: tag.getId(),
                })
                .one();

            if (pivot !== null) {
                await pivot.delete();
            }
        }

        async getTagCount(): Promise<number> {
            const pivotClass = this.getTagPivotClass();
            const fkColumn = this.getTagPivotFkColumn();

            return Number(
                await pivotClass
                    .query()
                    .andWhere({ [fkColumn]: this.getId() })
                    .count(),
            );
        }

        async hasTag(tag: BaseTag): Promise<boolean> {
            const pivotClass = this.getTagPivotClass();
            const fkColumn = this.getTagPivotFkColumn();

            return await pivotClass
                .query()
                .andWhere({
                    [fkColumn]: this.getId(),
                    tagId: tag.getId(),
                })
                .exists();
        }

        async syncTags(tags: BaseTag[]): Promise<void> {
            const pivotClass = this.getTagPivotClass();
            const fkColumn = this.getTagPivotFkColumn();
            const newTagIds = tags.map((tag) => tag.getId());
            const currentPivotsQuery = pivotClass.query().andWhere({ [fkColumn]: this.getId() });
            const currentTagIds: Array<number | null> = [];

            for await (const pivot of currentPivotsQuery.each()) {
                currentTagIds.push(pivot.getTagId());
                if (newTagIds.includes(pivot.getTagId()) === false) {
                    await pivot.delete();
                }
            }

            const toAttach = newTagIds.filter((tagId) => currentTagIds.includes(tagId) === false);

            for (const tag of tags) {
                if (toAttach.includes(tag.getId()) === true) {
                    await this.attachTag(tag);
                }
            }
        }

        protected abstract getTagPivotClass(): ITagPivotClass;

        protected abstract getTagPivotFkColumn(): string;

        /**
         * The name of the setter of the column of the pivot that holds the id of the record.
         */
        private getTagPivotSetterMethod(): string {
            return `set${phpUcfirst(this.getTagPivotFkColumn())}`;
        }
    }

    return TaggedRecord as unknown as TBase & ITagManagementBase;
}
