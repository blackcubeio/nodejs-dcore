/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseSitemap — properties and relations only (`Blackcube\Dcore\Models\BaseSitemap`).
 */
export abstract class BaseSitemap extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected slugId?: number;

    protected frequency = 'daily';

    protected priority = 0.5;

    protected active = false;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getFrequency(): string {
        return this.frequency;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getPriority(): number {
        return this.priority;
    }

    getSlugId(): number {
        return this.slugId as number;
    }

    // No inverse relation: the PHP removed `inverseOf('sitemap')` from this nullable relation to one model.
    getSlugQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Slug'), { id: 'slugId' });
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setFrequency(frequency: string): void {
        this.frequency = frequency;
    }

    setPriority(priority: number): void {
        this.priority = priority;
    }

    setSlugId(slugId: number): void {
        this.slugId = slugId;
    }

    override tableName(): string {
        return '{{%sitemaps}}';
    }
}
