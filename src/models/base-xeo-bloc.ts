/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseXeoBloc — the blocs of a Xeo, in their order (`Blackcube\Dcore\Models\BaseXeoBloc`).
 */
export abstract class BaseXeoBloc extends WithModelKind(MagicActiveRecord) {
    protected xeoId?: number;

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

    getXeoId(): number {
        return this.xeoId as number;
    }

    getXeoQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Xeo'), { id: 'xeoId' });
    }

    setBlocId(blocId: number): void {
        this.blocId = blocId;
    }

    setOrder(order: number): void {
        this.order = order;
    }

    setXeoId(xeoId: number): void {
        this.xeoId = xeoId;
    }

    override tableName(): string {
        return '{{%xeos_blocs}}';
    }
}
