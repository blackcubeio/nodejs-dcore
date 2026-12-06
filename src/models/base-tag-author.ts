/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseTagAuthor — the authors of a Tag, in their order (`Blackcube\Dcore\Models\BaseTagAuthor`).
 */
export abstract class BaseTagAuthor extends WithModelKind(MagicActiveRecord) {
    protected tagId?: number;

    protected authorId?: number;

    protected order = 0;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getAuthorId(): number {
        return this.authorId as number;
    }

    getAuthorQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Author'), { id: 'authorId' });
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getOrder(): number {
        return this.order;
    }

    getTagId(): number {
        return this.tagId as number;
    }

    getTagQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Tag'), { id: 'tagId' });
    }

    setAuthorId(authorId: number): void {
        this.authorId = authorId;
    }

    setOrder(order: number): void {
        this.order = order;
    }

    setTagId(tagId: number): void {
        this.tagId = tagId;
    }

    override tableName(): string {
        return '{{%tags_authors}}';
    }
}
