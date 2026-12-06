/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, AbstractHazeltreeActiveRecord, type ActiveQuery } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseLlmMenu — an entry of the navigation tree given to the LLMs: properties and relations only
 * (`Blackcube\Dcore\Models\BaseLlmMenu`). The tree, which the PHP gives `LlmMenu` by `HazeltreeTrait`, comes from
 * the class it extends.
 */
export abstract class BaseLlmMenu extends WithModelKind(AbstractHazeltreeActiveRecord) {
    protected id?: number;

    protected name = '';

    protected description: string | null = null;

    protected contentId: number | null = null;

    protected tagId: number | null = null;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getContentId(): number | null {
        return this.contentId;
    }

    getContentQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Content'), { id: 'contentId' });
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getDescription(): string | null {
        return this.description;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getName(): string {
        return this.name;
    }

    getTagId(): number | null {
        return this.tagId;
    }

    getTagQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Tag'), { id: 'tagId' });
    }

    setContentId(contentId: number | null): void {
        this.contentId = contentId;
    }

    setDescription(description: string | null): void {
        this.description = description;
    }

    /**
     * @throws Error when the record already has another id
     */
    setId(id: number): void {
        if (this.id !== undefined && this.id !== id) {
            throw new Error('Cannot change ID on existing record');
        }

        this.id = id;
    }

    setName(name: string): void {
        this.name = name;
    }

    setTagId(tagId: number | null): void {
        this.tagId = tagId;
    }

    override tableName(): string {
        return '{{%llmMenus}}';
    }
}
