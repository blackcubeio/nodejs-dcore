/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseContentAuthor — the authors of a Content, in their order (`Blackcube\Dcore\Models\BaseContentAuthor`).
 */
export abstract class BaseContentAuthor extends WithModelKind(MagicActiveRecord) {
    protected contentId?: number;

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

    getContentId(): number {
        return this.contentId as number;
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

    getOrder(): number {
        return this.order;
    }

    setAuthorId(authorId: number): void {
        this.authorId = authorId;
    }

    setContentId(contentId: number): void {
        this.contentId = contentId;
    }

    setOrder(order: number): void {
        this.order = order;
    }

    override tableName(): string {
        return '{{%contents_authors}}';
    }
}
