/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseContentTag — the tags of a Content (`Blackcube\Dcore\Models\BaseContentTag`).
 */
export abstract class BaseContentTag extends WithModelKind(MagicActiveRecord) {
    protected contentId?: number;

    protected tagId?: number;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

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

    getTagId(): number {
        return this.tagId as number;
    }

    getTagQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Tag'), { id: 'tagId' });
    }

    setContentId(contentId: number): void {
        this.contentId = contentId;
    }

    setTagId(tagId: number): void {
        this.tagId = tagId;
    }

    override tableName(): string {
        return '{{%contents_tags}}';
    }
}
