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
 * BaseContent — a content of the tree of the site: properties and relations only
 * (`Blackcube\Dcore\Models\BaseContent`). The tree and the elastic properties, which the PHP gives `Content` by
 * `HazeltreeElasticTrait`, come from the class it extends.
 */
export abstract class BaseContent extends WithLink(WithSelectedColumns(WithModelKind(AbstractHazeltreeElasticActiveRecord))) {
    protected id?: number;

    protected name: string | null = null;

    protected slugId: number | null = null;

    protected languageId: string | null = null;

    protected translationGroupId: number | null = null;

    protected typeId: number | null = null;

    protected active = true;

    protected dateStart: Date | null = null;

    protected dateEnd: Date | null = null;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    /**
     * The authors of the content, in their order.
     */
    getAuthorsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Author'), { id: 'authorId' })
            .via('contentAuthors')
            .alias('a')
            .innerJoin('{{%contents_authors}} ca', 'a.[[id]] = ca.[[authorId]] AND ca.[[contentId]] = :contentId', { ':contentId': this.getId() })
            .orderBy({ 'ca.[[order]]': SortDirection.ASC });
    }

    /**
     * The blocs of the content, in their order; the inverse of the contents of a bloc.
     */
    getBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Bloc'), { id: 'blocId' })
            .via('contentBlocs')
            .alias('b')
            .innerJoin('{{%contents_blocs}} cb', 'b.[[id]] = cb.[[blocId]] AND cb.[[contentId]] = :contentId', { ':contentId': this.getId() })
            .orderBy({ 'cb.[[order]]': SortDirection.ASC });
    }

    getContentAuthorsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ContentAuthor'), { contentId: 'id' });
    }

    getContentBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ContentBloc'), { contentId: 'id' });
    }

    getContentTagsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ContentTag'), { contentId: 'id' });
    }

    getContentTranslationGroupQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'ContentTranslationGroup'), { id: 'translationGroupId' });
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    /**
     * The end of the publication window; `null` for no upper bound.
     */
    getDateEnd(): Date | null {
        return this.dateEnd;
    }

    /**
     * The start of the publication window; `null` for no lower bound.
     */
    getDateStart(): Date | null {
        return this.dateStart;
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

    getName(): string | null {
        return this.name;
    }

    getSlugId(): number | null {
        return this.slugId;
    }

    // No inverse relation: the PHP removed `inverseOf('content')` from this nullable relation to one model.
    getSlugQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Slug'), { id: 'slugId' });
    }

    /**
     * The tags of the content; the inverse of the contents of a tag.
     */
    getTagsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Tag'), { id: 'tagId' })
            .via('contentTags')
            .inverseOf('contents');
    }

    getTranslationGroupId(): number | null {
        return this.translationGroupId;
    }

    /**
     * The other contents of the translation group of the content; a query that reads nothing without a group.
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

    setDateEnd(dateEnd: Date | null): void {
        this.dateEnd = dateEnd;
    }

    setDateStart(dateStart: Date | null): void {
        this.dateStart = dateStart;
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

    setName(name: string | null): void {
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
        return '{{%contents}}';
    }
}
