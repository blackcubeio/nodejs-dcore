/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { SortDirection } from '@blackcube/query';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseXeo — the SEO/GEO metadata of a slug: properties and relations only (`Blackcube\Dcore\Models\BaseXeo`).
 */
export abstract class BaseXeo extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected slugId?: number;

    protected canonicalSlugId: number | null = null;

    protected title: string | null = null;

    protected image: string | null = null;

    protected description: string | null = null;

    protected noindex = false;

    protected nofollow = false;

    protected og = false;

    protected ogType: string | null = null;

    protected twitter = false;

    protected twitterCard: string | null = null;

    protected jsonldType = 'WebPage';

    protected speakable = false;

    protected keywords: string | null = null;

    protected accessibleForFree = true;

    protected active = false;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    /**
     * The blocs of the Xeo, in their order.
     */
    getBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Bloc'), { id: 'blocId' })
            .via('xeoBlocs')
            .alias('b')
            .innerJoin('{{%xeos_blocs}} xb', 'b.[[id]] = xb.[[blocId]] AND xb.[[xeoId]] = :xeoId', { ':xeoId': this.getId() })
            .orderBy({ 'xb.[[order]]': SortDirection.ASC });
    }

    getCanonicalSlugId(): number | null {
        return this.canonicalSlugId;
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getDescription(): string | null {
        return this.description;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getImage(): string | null {
        return this.image;
    }

    getJsonldType(): string {
        return this.jsonldType;
    }

    getKeywords(): string | null {
        return this.keywords;
    }

    getOgType(): string | null {
        return this.ogType;
    }

    getSlugId(): number {
        return this.slugId as number;
    }

    // No inverse relation: the PHP removed `inverseOf('xeo')` from this nullable relation to one model.
    getSlugQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Slug'), { id: 'slugId' });
    }

    getTitle(): string | null {
        return this.title;
    }

    getTwitterCard(): string | null {
        return this.twitterCard;
    }

    getXeoBlocsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'XeoBloc'), { xeoId: 'id' });
    }

    isAccessibleForFree(): boolean {
        return this.accessibleForFree;
    }

    isActive(): boolean {
        return this.active;
    }

    isCanonical(): boolean {
        return this.canonicalSlugId !== null && this.canonicalSlugId === this.slugId;
    }

    isNofollow(): boolean {
        return this.nofollow;
    }

    isNoindex(): boolean {
        return this.noindex;
    }

    isOg(): boolean {
        return this.og;
    }

    isSpeakable(): boolean {
        return this.speakable;
    }

    isTwitter(): boolean {
        return this.twitter;
    }

    setAccessibleForFree(accessibleForFree: boolean): void {
        this.accessibleForFree = accessibleForFree;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setCanonicalSlugId(canonicalSlugId: number | null): void {
        this.canonicalSlugId = canonicalSlugId;
    }

    setDescription(description: string | null): void {
        this.description = description;
    }

    setImage(image: string | null): void {
        this.image = image;
    }

    setJsonldType(jsonldType: string): void {
        this.jsonldType = jsonldType;
    }

    setKeywords(keywords: string | null): void {
        this.keywords = keywords;
    }

    setNofollow(nofollow: boolean): void {
        this.nofollow = nofollow;
    }

    setNoindex(noindex: boolean): void {
        this.noindex = noindex;
    }

    setOg(og: boolean): void {
        this.og = og;
    }

    setOgType(ogType: string | null): void {
        this.ogType = ogType;
    }

    setSlugId(slugId: number): void {
        this.slugId = slugId;
    }

    setSpeakable(speakable: boolean): void {
        this.speakable = speakable;
    }

    setTitle(title: string | null): void {
        this.title = title;
    }

    setTwitter(twitter: boolean): void {
        this.twitter = twitter;
    }

    setTwitterCard(twitterCard: string | null): void {
        this.twitterCard = twitterCard;
    }

    override tableName(): string {
        return '{{%xeos}}';
    }
}
