/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, ElasticSchema as ActiveRecordElasticSchema } from '@blackcube/active-record';
import { ElasticSchemaKind } from '../enums/elastic-schema-kind.enums';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseElasticSchema — the elastic schema of `@blackcube/active-record` with the columns and the relations dcore
 * adds (`Blackcube\Dcore\Models\BaseElasticSchema`): where the schema can be used, its Markdown mapping, its order.
 */
export abstract class BaseElasticSchema extends WithModelKind(ActiveRecordElasticSchema) {
    protected override schema: string | null = '{"type": "object", "properties": {}, "required": []}';

    protected mdMapping: string | null = null;

    protected kind: ElasticSchemaKind = ElasticSchemaKind.COMMON;

    protected builtin = false;

    protected hidden = false;

    protected order = 0;

    protected active = true;

    getKind(): ElasticSchemaKind {
        return this.kind;
    }

    getMdMapping(): string | null {
        return this.mdMapping;
    }

    getOrder(): number {
        return this.order;
    }

    getSchemasSchemasQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'SchemaSchema'), { regularElasticSchemaId: 'id' });
    }

    getTypeElasticSchemasQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'TypeElasticSchema'), { elasticSchemaId: 'id' });
    }

    /**
     * The types that allow this schema.
     */
    getTypesQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Type'), { id: 'typeId' }).via('typeElasticSchemas');
    }

    getXeoSchemasSchemasQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'SchemaSchema'), { xeoElasticSchemaId: 'id' });
    }

    isActive(): boolean {
        return this.active;
    }

    isBuiltin(): boolean {
        return this.builtin;
    }

    isHidden(): boolean {
        return this.hidden;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setBuiltin(builtin: boolean): void {
        this.builtin = builtin;
    }

    setHidden(hidden: boolean): void {
        this.hidden = hidden;
    }

    /**
     * @throws RangeError when the kind is not one of `ElasticSchemaKind`
     */
    setKind(kind: ElasticSchemaKind | string): void {
        if (Object.values(ElasticSchemaKind).includes(kind as ElasticSchemaKind) === false) {
            throw new RangeError(`"${kind}" is not a valid backing value for enum ElasticSchemaKind`);
        }

        this.kind = kind as ElasticSchemaKind;
    }

    setMdMapping(mdMapping: string | null): void {
        this.mdMapping = mdMapping;
    }

    setOrder(order: number): void {
        this.order = order;
    }
}
