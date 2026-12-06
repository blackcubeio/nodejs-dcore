/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { DefaultDateTimeOnInsert, PopulateProperty, SetDateTimeOnUpdate } from '@blackcube/active-record';
import { InvalidArgumentError } from '@blackcube/query';
import { ResetQueryCacheOnWrite } from '../decorators/reset-query-cache-on-write';
import { ModelKind } from '../enums/model-kind.enums';
import type { IOrderedConfig, IOrderedPivotClass } from '../interfaces/model.interfaces';
import { Registry } from '../registry';
import { WithOrderedManagement } from '../traits/ordered-management.mixin';
import { WithScopedQuery } from '../traits/scoped-query.mixin';
import type { BaseBloc } from './base-bloc';
import { BaseXeo } from './base-xeo';

/**
 * Xeo model — the SEO/GEO metadata of a slug (`Blackcube\Dcore\Models\Xeo`).
 */
@DefaultDateTimeOnInsert(null, 'dateCreate')
@DefaultDateTimeOnInsert(null, 'dateUpdate')
@SetDateTimeOnUpdate(null, 'dateUpdate')
@ResetQueryCacheOnWrite()
@PopulateProperty()
export class Xeo extends WithOrderedManagement(WithScopedQuery(BaseXeo)) {
    async attachBloc(bloc: BaseBloc, position = 0): Promise<void> {
        await this.attachOrdered('bloc', bloc, position);
    }

    async detachBloc(bloc: BaseBloc): Promise<void> {
        await this.detachOrdered('bloc', bloc);
    }

    async getBlocCount(): Promise<number> {
        return await this.getOrderedCount('bloc');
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

    async reorderBlocs(): Promise<void> {
        await this.reorderOrdered('bloc');
    }

    protected override getOrderedConfig(entityType: string): IOrderedConfig {
        let config: IOrderedConfig;

        switch (entityType) {
            case 'bloc':
                config = {
                    pivotClass: Registry.get(ModelKind.MODEL, 'XeoBloc') as IOrderedPivotClass,
                    fkColumn: 'xeoId',
                    entityIdColumn: 'blocId',
                    owned: true,
                };
                break;
            default:
                throw new InvalidArgumentError(`Unknown entity type: ${entityType}`);
        }

        return config;
    }
}
