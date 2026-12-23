/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, AbstractHazeltreeElasticActiveRecord, type ActiveQuery, type IModelSource } from '@blackcube/active-record';
import { SortDirection } from '@blackcube/query';
import { Registry } from '../registry';
import { WithLink } from '../traits/link.mixin';
import { WithModelKind } from '../traits/model-kind.mixin';
import { WithSelectedColumns } from '../traits/selected-columns.mixin';

/**
 * BaseTag — a tag of the taxonomy of the site: properties and relations only (`Blackcube\Dcore\Models\BaseTag`).
 * The tree and the elastic properties, which the PHP gives `Tag` by `HazeltreeElasticTrait`, come from the class it
 * extends.
 */
export abstract class BaseTag extends WithLink(WithSelectedColumns(WithModelKind(AbstractHazeltreeElasticActiveRecord))) {
    protected id?: number;

    protected name = '';

    protected slugId: number | null = null;

    protected languageId: string | null = null;

    protected translationGroupId: number | null = null;

    protected typeId: number | null = null;

    protected active = true;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    /**
     * The authors of the tag, in their order.
     */
    getAuthorsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Author'), { id: 'authorId' })
            .via('tagAuthors')
            .alias('a')
            .innerJoin('{{%tags_authors}} ta', 'a.[[id]] = ta.[[authorId]] AND ta.[[tagId]] = :tagId', { ':tagId': this.getId() })
            .orderBy({ 'ta.[[order]]': SortDirection.ASC });
    }

    /**
     * The blocs of the tag, in their order; the inverse of the tags of a bloc.
     */
    getBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Bloc'), { id: 'blocId' })
            .via('tagBlocs')
            .alias('b')
            .innerJoin('{{%tags_blocs}} tb', 'b.[[id]] = tb.[[blocId]] AND tb.[[tagId]] = :tagId', { ':tagId': this.getId() })
            .orderBy({ 'tb.[[order]]': SortDirection.ASC });
    }

    getContentTagsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ContentTag'), { tagId: 'id' });
    }

    /**
     * The contents of the tag; the inverse of the tags of a content.
     */
    getContentsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Content'), { id: 'contentId' })
            .via('contentTags')
            .inverseOf('tags');
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getLanguageId(): string | null {
        return this.languageId;
    }

    getLanguageQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Language'), { id: 'languageId' });
    }

    getName(): string {
        return this.name;
    }

    getSlugId(): number | null {
        return this.slugId;
    }

    // No inverse relation: the PHP removed `inverseOf('tag')` from this nullable relation to one model.
    getSlugQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Slug'), { id: 'slugId' });
    }

    getTagAuthorsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'TagAuthor'), { tagId: 'id' });
    }

    getTagBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'TagBloc'), { tagId: 'id' });
    }

    getTagTranslationGroupQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'TagTranslationGroup'), { id: 'translationGroupId' });
    }

    getTranslationGroupId(): number | null {
        return this.translationGroupId;
    }

    /**
     * The other tags of the translation group of the tag; a query that reads nothing without a group.
     */
    getTranslationsQuery(): ActiveQuery<AbstractActiveRecord> {
        const query = this.createQuery(this.constructor as IModelSource<AbstractActiveRecord>);

        if (this.translationGroupId === null) {
            query.emulateExecution().multiple(true);
        } else {
            query.andWhere({ translationGroupId: this.translationGroupId })
                .andWhere(['!=', 'id', this.getId()])
                .multiple(true);
        }

        return query;
    }

    getTypeId(): number | null {
        return this.typeId;
    }

    getTypeQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Type'), { id: 'typeId' });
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

    setLanguageId(languageId: string | null): void {
        this.languageId = languageId;
    }

    setName(name: string): void {
        this.name = name;
    }

    setSlugId(slugId: number | null): void {
        this.slugId = slugId;
    }

    setTranslationGroupId(translationGroupId: number | null): void {
        this.translationGroupId = translationGroupId;
    }

    setTypeId(typeId: number | null): void {
        this.typeId = typeId;
    }

    override tableName(): string {
        return '{{%tags}}';
    }
}
