/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseHost — properties and relations only (`Blackcube\Dcore\Models\BaseHost`).
 */
export abstract class BaseHost extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected siteName: string | null = null;

    protected siteAlternateName: string | null = null;

    protected siteDescription: string | null = null;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getGlobalXeosQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasMany(Registry.sameKind(this, 'GlobalXeo'), { hostId: 'id' });
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getName(): string {
        return this.name;
    }

    getSiteAlternateName(): string | null {
        return this.siteAlternateName;
    }

    getSiteDescription(): string | null {
        return this.siteDescription;
    }

    getSiteName(): string | null {
        return this.siteName;
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setName(name: string): void {
        this.name = name;
    }

    setSiteAlternateName(siteAlternateName: string | null): void {
        this.siteAlternateName = siteAlternateName;
    }

    setSiteDescription(siteDescription: string | null): void {
        this.siteDescription = siteDescription;
    }

    setSiteName(siteName: string | null): void {
        this.siteName = siteName;
    }

    override tableName(): string {
        return '{{%hosts}}';
    }
}
