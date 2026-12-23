/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, AbstractElasticActiveRecord, type ActiveQuery } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';
import { WithSelectedColumns } from '../traits/selected-columns.mixin';

/**
 * BaseGlobalXeo — the site-wide SEO/GEO configuration of a host: properties and relations only
 * (`Blackcube\Dcore\Models\BaseGlobalXeo`). The elastic properties, which the PHP gives `GlobalXeo` by
 * `ElasticTrait`, come from the class it extends.
 */
export abstract class BaseGlobalXeo extends WithSelectedColumns(WithModelKind(AbstractElasticActiveRecord)) {
    protected hostId?: number;

    protected name = '';

    protected kind = '';

    protected active = false;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getElasticSchemaQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'ElasticSchema'), { id: 'elasticSchemaId' });
    }

    getHostId(): number {
        return this.hostId as number;
    }

    getHostQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Host'), { id: 'hostId' });
    }

    getKind(): string {
        return this.kind;
    }

    getName(): string {
        return this.name;
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setHostId(hostId: number): void {
        this.hostId = hostId;
    }

    setKind(kind: string): void {
        this.kind = kind;
    }

    setName(name: string): void {
        this.name = name;
    }

    override tableName(): string {
        return '{{%globalXeos}}';
    }
}
