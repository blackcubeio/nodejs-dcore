/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseAuthor — properties and relations only (`Blackcube\Dcore\Models\BaseAuthor`).
 */
export abstract class BaseAuthor extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected firstname = '';

    protected lastname = '';

    protected email: string | null = null;

    protected jobTitle: string | null = null;

    protected worksFor: string | null = null;

    protected knowsAbout: string | null = null;

    protected sameAs: string | null = null;

    protected url: string | null = null;

    protected image: string | null = null;

    protected active = true;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getContentAuthorsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'ContentAuthor'), { authorId: 'id' });
    }

    getContentsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Content'), { id: 'contentId' }).via('contentAuthors');
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getEmail(): string | null {
        return this.email;
    }

    getFirstname(): string {
        return this.firstname;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getImage(): string | null {
        return this.image;
    }

    getJobTitle(): string | null {
        return this.jobTitle;
    }

    getKnowsAbout(): string | null {
        return this.knowsAbout;
    }

    getLastname(): string {
        return this.lastname;
    }

    getSameAs(): string | null {
        return this.sameAs;
    }

    getTagAuthorsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'TagAuthor'), { authorId: 'id' });
    }

    getTagsQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'Tag'), { id: 'tagId' }).via('tagAuthors');
    }

    getUrl(): string | null {
        return this.url;
    }

    getWorksFor(): string | null {
        return this.worksFor;
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setEmail(email: string | null): void {
        this.email = email;
    }

    setFirstname(firstname: string): void {
        this.firstname = firstname;
    }

    setImage(image: string | null): void {
        this.image = image;
    }

    setJobTitle(jobTitle: string | null): void {
        this.jobTitle = jobTitle;
    }

    setKnowsAbout(knowsAbout: string | null): void {
        this.knowsAbout = knowsAbout;
    }

    setLastname(lastname: string): void {
        this.lastname = lastname;
    }

    setSameAs(sameAs: string | null): void {
        this.sameAs = sameAs;
    }

    setUrl(url: string | null): void {
        this.url = url;
    }

    setWorksFor(worksFor: string | null): void {
        this.worksFor = worksFor;
    }

    override tableName(): string {
        return '{{%authors}}';
    }
}
