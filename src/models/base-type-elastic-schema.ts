/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseTypeElasticSchema — the elastic schemas a type allows (`Blackcube\Dcore\Models\BaseTypeElasticSchema`).
 */
export abstract class BaseTypeElasticSchema extends WithModelKind(MagicActiveRecord) {
    protected typeId?: number;

    protected elasticSchemaId?: number;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getElasticSchemaId(): number {
        return this.elasticSchemaId as number;
    }

    getElasticSchemaQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'ElasticSchema'), { id: 'elasticSchemaId' });
    }

    getTypeId(): number {
        return this.typeId as number;
    }

    getTypeQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Type'), { id: 'typeId' });
    }

    setElasticSchemaId(elasticSchemaId: number): void {
        this.elasticSchemaId = elasticSchemaId;
    }

    setTypeId(typeId: number): void {
        this.typeId = typeId;
    }

    override tableName(): string {
        return '{{%types_elasticSchemas}}';
    }
}
