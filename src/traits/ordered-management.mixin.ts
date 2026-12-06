/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord } from '@blackcube/active-record';
import { phpUcfirst } from '@blackcube/php-js-toolkit';
import { SortDirection } from '@blackcube/query';
import type { IIdentified, IOrderedConfig } from '../interfaces/model.interfaces';
import type { IMixinArguments } from '../internal/mixin';

/**
 * A record that has an id: the one that keeps the order, and what is attached to it.
 */
type IIdentifiedRecord = AbstractActiveRecord & IIdentified;

/**
 * A class of records the mixin is applied to.
 */
type IIdentifiedRecordBase = abstract new (...values: IMixinArguments) => IIdentifiedRecord;

/**
 * What the mixin gives the instances of the class it is applied to: the class that applies it says how each type
 * is kept (`getOrderedConfig()`) and names its own methods (`attachBloc()`, `moveAuthor()`…) on these ones.
 */
export declare abstract class OrderedManagement {
    /**
     * How a type of what is attached is kept.
     *
     * @param entityType the type, as `bloc` or `author`
     */
    protected abstract getOrderedConfig(entityType: string): IOrderedConfig;

    /**
     * Attach a record at a place. A place of 0 or less, or beyond the end, is the end.
     */
    protected attachOrdered(type: string, entity: IIdentifiedRecord, position?: number): Promise<void>;

    /**
     * Detach a record. When it is owned, it is deleted once its row of the pivot is.
     */
    protected detachOrdered(type: string, entity: IIdentifiedRecord): Promise<void>;

    /**
     * How many records are attached.
     */
    protected getOrderedCount(type: string): Promise<number>;

    /**
     * Whether a record is attached.
     */
    protected hasOrdered(type: string, entity: IIdentifiedRecord): Promise<boolean>;

    /**
     * Move a record to a place, kept between 1 and the count.
     */
    protected moveOrdered(type: string, entity: IIdentifiedRecord, position: number): Promise<void>;

    /**
     * Move a record one place down.
     */
    protected moveOrderedDown(type: string, entity: IIdentifiedRecord): Promise<void>;

    /**
     * Move a record one place up.
     */
    protected moveOrderedUp(type: string, entity: IIdentifiedRecord): Promise<void>;

    /**
     * Number the rows again from 1, in their order.
     */
    protected reorderOrdered(type: string): Promise<void>;
}

/**
 * What the mixin gives the class it is applied to.
 */
type IOrderedManagementBase = abstract new (...values: IMixinArguments) => OrderedManagement;

/**
 * Keeps what is attached to a record in order, through a pivot (`Blackcube\Dcore\Traits\OrderedManagementTrait`).
 * Applied on Content, Tag and Xeo.
 *
 *     export class Xeo extends WithOrderedManagement(WithScopedQuery(BaseXeo)) { … }
 *
 * `owned` in the config says what a detach deletes: the row of the pivot and the record (blocs), or the row of
 * the pivot only (authors).
 */
export function WithOrderedManagement<TBase extends IIdentifiedRecordBase>(Base: TBase): TBase & IOrderedManagementBase {
    abstract class OrderedRecord extends Base {
        protected abstract getOrderedConfig(entityType: string): IOrderedConfig;

        protected async attachOrdered(type: string, entity: IIdentifiedRecord, position = 0): Promise<void> {
            const config = this.getOrderedConfig(type);
            const existing = await config.pivotClass
                .query()
                .andWhere({
                    [config.fkColumn]: this.getId(),
                    [config.entityIdColumn]: entity.getId(),
                })
                .one();

            if (existing === null) {
                const count = await this.getOrderedCount(type);
                let target = position;

                if (target <= 0 || target > count + 1) {
                    target = count + 1;
                }

                const transaction = await this.db().beginTransaction();

                try {
                    if (target <= count) {
                        await this.shiftOrderedFrom(type, target, 1);
                    }

                    const pivot = new config.pivotClass();

                    Reflect.apply(Reflect.get(pivot, `set${phpUcfirst(config.fkColumn)}`) as (id: number | null) => void, pivot, [this.getId()]);
                    Reflect.apply(Reflect.get(pivot, `set${phpUcfirst(config.entityIdColumn)}`) as (id: number | null) => void, pivot, [entity.getId()]);
                    pivot.setOrder(target);
                    await pivot.save();

                    await transaction.commit();
                } catch (error: unknown) {
                    await transaction.rollBack();
                    throw error;
                }
            }
        }

        protected async detachOrdered(type: string, entity: IIdentifiedRecord): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivot = await config.pivotClass
                .query()
                .andWhere({
                    [config.fkColumn]: this.getId(),
                    [config.entityIdColumn]: entity.getId(),
                })
                .one();

            if (pivot !== null) {
                const order = pivot.getOrder();
                const transaction = await this.db().beginTransaction();

                try {
                    await pivot.delete();

                    if (config.owned === true) {
                        await entity.delete();
                    }

                    await this.shiftOrderedFrom(type, order + 1, -1);

                    await transaction.commit();
                } catch (error: unknown) {
                    await transaction.rollBack();
                    throw error;
                }
            }
        }

        protected async getOrderedCount(type: string): Promise<number> {
            const config = this.getOrderedConfig(type);

            return Number(
                await config.pivotClass
                    .query()
                    .andWhere({ [config.fkColumn]: this.getId() })
                    .count(),
            );
        }

        protected async hasOrdered(type: string, entity: IIdentifiedRecord): Promise<boolean> {
            const config = this.getOrderedConfig(type);

            return await config.pivotClass
                .query()
                .andWhere({
                    [config.fkColumn]: this.getId(),
                    [config.entityIdColumn]: entity.getId(),
                })
                .exists();
        }

        protected async moveOrdered(type: string, entity: IIdentifiedRecord, position: number): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivot = await config.pivotClass
                .query()
                .andWhere({
                    [config.fkColumn]: this.getId(),
                    [config.entityIdColumn]: entity.getId(),
                })
                .one();

            if (pivot !== null) {
                const currentOrder = pivot.getOrder();
                const count = await this.getOrderedCount(type);
                let target = position;

                if (target < 1) {
                    target = 1;
                }
                if (target > count) {
                    target = count;
                }

                if (currentOrder !== target) {
                    const transaction = await this.db().beginTransaction();

                    try {
                        if (currentOrder < target) {
                            await this.shiftOrderedBetween(type, currentOrder + 1, target, -1);
                        } else {
                            await this.shiftOrderedBetween(type, target, currentOrder - 1, 1);
                        }

                        pivot.setOrder(target);
                        await pivot.save();

                        await transaction.commit();
                    } catch (error: unknown) {
                        await transaction.rollBack();
                        throw error;
                    }
                }
            }
        }

        protected async moveOrderedDown(type: string, entity: IIdentifiedRecord): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivot = await config.pivotClass
                .query()
                .andWhere({
                    [config.fkColumn]: this.getId(),
                    [config.entityIdColumn]: entity.getId(),
                })
                .one();

            if (pivot !== null) {
                const currentOrder = pivot.getOrder();
                const count = await this.getOrderedCount(type);

                if (currentOrder < count) {
                    const targetOrder = currentOrder + 1;
                    const otherPivot = await config.pivotClass
                        .query()
                        .andWhere({
                            [config.fkColumn]: this.getId(),
                            order: targetOrder,
                        })
                        .one();

                    if (otherPivot !== null) {
                        const transaction = await this.db().beginTransaction();

                        try {
                            otherPivot.setOrder(currentOrder);
                            await otherPivot.save();

                            pivot.setOrder(targetOrder);
                            await pivot.save();

                            await transaction.commit();
                        } catch (error: unknown) {
                            await transaction.rollBack();
                            throw error;
                        }
                    }
                }
            }
        }

        protected async moveOrderedUp(type: string, entity: IIdentifiedRecord): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivot = await config.pivotClass
                .query()
                .andWhere({
                    [config.fkColumn]: this.getId(),
                    [config.entityIdColumn]: entity.getId(),
                })
                .one();

            if (pivot !== null && pivot.getOrder() > 1) {
                const currentOrder = pivot.getOrder();
                const targetOrder = currentOrder - 1;
                const otherPivot = await config.pivotClass
                    .query()
                    .andWhere({
                        [config.fkColumn]: this.getId(),
                        order: targetOrder,
                    })
                    .one();

                if (otherPivot !== null) {
                    const transaction = await this.db().beginTransaction();

                    try {
                        otherPivot.setOrder(currentOrder);
                        await otherPivot.save();

                        pivot.setOrder(targetOrder);
                        await pivot.save();

                        await transaction.commit();
                    } catch (error: unknown) {
                        await transaction.rollBack();
                        throw error;
                    }
                }
            }
        }

        protected async reorderOrdered(type: string): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivotsQuery = config.pivotClass
                .query()
                .andWhere({ [config.fkColumn]: this.getId() })
                .orderBy({ order: SortDirection.ASC });
            const transaction = await this.db().beginTransaction();

            try {
                let order = 1;

                for await (const pivot of pivotsQuery.each()) {
                    if (pivot.getOrder() !== order) {
                        pivot.setOrder(order);
                        await pivot.save();
                    }
                    order++;
                }

                await transaction.commit();
            } catch (error: unknown) {
                await transaction.rollBack();
                throw error;
            }
        }

        /**
         * Shift the rows from a place, this place included, by a delta: down when it is positive, up otherwise.
         */
        private async shiftOrderedFrom(type: string, fromPosition: number, delta: number): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivotsQuery = config.pivotClass
                .query()
                .andWhere({ [config.fkColumn]: this.getId() })
                .andWhere(['>=', 'order', fromPosition])
                .orderBy({ order: delta > 0 ? SortDirection.DESC : SortDirection.ASC });

            for await (const pivot of pivotsQuery.each()) {
                pivot.setOrder(pivot.getOrder() + delta);
                await pivot.save();
            }
        }

        /**
         * Shift the rows between two places, both included, by a delta: down when it is positive, up otherwise.
         */
        private async shiftOrderedBetween(type: string, fromPosition: number, toPosition: number, delta: number): Promise<void> {
            const config = this.getOrderedConfig(type);
            const pivotsQuery = config.pivotClass
                .query()
                .andWhere({ [config.fkColumn]: this.getId() })
                .andWhere(['>=', 'order', fromPosition])
                .andWhere(['<=', 'order', toPosition])
                .orderBy({ order: delta > 0 ? SortDirection.DESC : SortDirection.ASC });

            for await (const pivot of pivotsQuery.each()) {
                pivot.setOrder(pivot.getOrder() + delta);
                await pivot.save();
            }
        }
    }

    return OrderedRecord as unknown as TBase & IOrderedManagementBase;
}
