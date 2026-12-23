/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseSchemaSchema — the mapping of a regular elastic schema to a Xeo one
 * (`Blackcube\Dcore\Models\BaseSchemaSchema`).
 */
export abstract class BaseSchemaSchema extends WithModelKind(MagicActiveRecord) {
    protected regularElasticSchemaId?: number;

    protected xeoElasticSchemaId?: number;

    protected mapping: string | null = null;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getMapping(): string | null {
        return this.mapping;
    }

    getRegularElasticSchemaId(): number {
        return this.regularElasticSchemaId as number;
    }

    getRegularElasticSchemaQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'ElasticSchema'), { id: 'regularElasticSchemaId' });
    }

    getXeoElasticSchemaId(): number {
        return this.xeoElasticSchemaId as number;
    }

    getXeoElasticSchemaQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'ElasticSchema'), { id: 'xeoElasticSchemaId' });
    }

    setMapping(mapping: string | null): void {
        this.mapping = mapping;
    }

    setRegularElasticSchemaId(regularElasticSchemaId: number): void {
        this.regularElasticSchemaId = regularElasticSchemaId;
    }

    setXeoElasticSchemaId(xeoElasticSchemaId: number): void {
        this.xeoElasticSchemaId = xeoElasticSchemaId;
    }

    override tableName(): string {
        return '{{%schemas_schemas}}';
    }
}
