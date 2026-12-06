/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseContentBloc — the blocs of a Content, in their order (`Blackcube\Dcore\Models\BaseContentBloc`).
 */
export abstract class BaseContentBloc extends WithModelKind(MagicActiveRecord) {
    protected contentId?: number;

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

    setBlocId(blocId: number): void {
        this.blocId = blocId;
    }

    setContentId(contentId: number): void {
        this.contentId = contentId;
    }

    setOrder(order: number): void {
        this.order = order;
    }

    override tableName(): string {
        return '{{%contents_blocs}}';
    }
}
