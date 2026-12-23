/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseTagBloc — the blocs of a Tag, in their order (`Blackcube\Dcore\Models\BaseTagBloc`).
 */
export abstract class BaseTagBloc extends WithModelKind(MagicActiveRecord) {
    protected tagId?: number;

    protected blocId?: number;

    protected order = 0;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getBlocId(): number {
        return this.blocId as number;
    }

    getBlocQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Bloc'), { id: 'blocId' });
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

    setBlocId(blocId: number): void {
        this.blocId = blocId;
    }

    setOrder(order: number): void {
        this.order = order;
    }

    setTagId(tagId: number): void {
        this.tagId = tagId;
    }

    override tableName(): string {
        return '{{%tags_blocs}}';
    }
}
