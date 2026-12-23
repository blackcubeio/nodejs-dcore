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
 * BaseBloc — a bloc of elastic properties: properties and relations only (`Blackcube\Dcore\Models\BaseBloc`). The
 * elastic properties, which the PHP gives `Bloc` by `ElasticTrait`, come from the class it extends.
 */
export abstract class BaseBloc extends WithSelectedColumns(WithModelKind(AbstractElasticActiveRecord)) {
    protected id?: number;

    protected active = false;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getContentBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ContentBloc'), { blocId: 'id' });
    }

    /**
     * The contents the bloc belongs to; the inverse of the blocs of a content.
     */
    getContentsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Content'), { id: 'contentId' })
            .via('contentBlocs')
            .inverseOf('blocs');
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getElasticSchemaQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'ElasticSchema'), { id: 'elasticSchemaId' });
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getTagBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'TagBloc'), { blocId: 'id' });
    }

    /**
     * The tags the bloc belongs to; the inverse of the blocs of a tag.
     */
    getTagsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Tag'), { id: 'tagId' })
            .via('tagBlocs')
            .inverseOf('blocs');
    }

    getXeoBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'XeoBloc'), { blocId: 'id' });
    }

    /**
     * The Xeos the bloc belongs to.
     */
    getXeosQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Xeo'), { id: 'xeoId' }).via('xeoBlocs');
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    /**
     * @throws Error when the record already has another id
     */
    setId(id: number): void {
        if (this.id !== undefined && this.id !== id) {
            throw new Error('Cannot change ID on existing record');
        }

        this.id = id;
    }

    override tableName(): string {
        return '{{%blocs}}';
    }
}
