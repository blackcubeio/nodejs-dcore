/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseType — properties and relations only (`Blackcube\Dcore\Models\BaseType`).
 */
export abstract class BaseType extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected name = '';

    protected handler: string | null = null;

    protected contentAllowed = true;

    protected tagAllowed = true;

    protected noLanguage = false;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    /**
     * The elastic schemas this type allows.
     */
    getElasticSchemasQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ElasticSchema'), { id: 'elasticSchemaId' }).via('typeElasticSchemas');
    }

    getHandler(): string | null {
        return this.handler;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getName(): string {
        return this.name;
    }

    getTypeElasticSchemasQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'TypeElasticSchema'), { typeId: 'id' });
    }

    isContentAllowed(): boolean {
        return this.contentAllowed;
    }

    /**
     * Whether the language of an element of this type is left out of the request.
     */
    isNoLanguage(): boolean {
        return this.noLanguage;
    }

    isTagAllowed(): boolean {
        return this.tagAllowed;
    }

    setContentAllowed(contentAllowed: boolean): void {
        this.contentAllowed = contentAllowed;
    }

    setHandler(handler: string | null): void {
        this.handler = handler;
    }

    setName(name: string): void {
        this.name = name;
    }

    setNoLanguage(noLanguage: boolean): void {
        this.noLanguage = noLanguage;
    }

    setTagAllowed(tagAllowed: boolean): void {
        this.tagAllowed = tagAllowed;
    }

    override tableName(): string {
        return '{{%types}}';
    }
}
