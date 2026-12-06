/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, AbstractHazeltreeActiveRecord, type ActiveQuery } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseMenu — an entry of a navigation tree: properties and relations only (`Blackcube\Dcore\Models\BaseMenu`). The
 * tree, which the PHP gives `Menu` by `HazeltreeTrait`, comes from the class it extends.
 */
export abstract class BaseMenu extends WithModelKind(AbstractHazeltreeActiveRecord) {
    protected id?: number;

    protected name = '';

    protected hostId: number | null = null;

    protected languageId = '';

    protected route: string | null = null;

    protected queryString: string | null = null;

    protected active = true;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getHostId(): number | null {
        return this.hostId;
    }

    getHostQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Host'), { id: 'hostId' });
    }

    getId(): number | null {
        return this.id ?? null;
    }

    getLanguageId(): string {
        return this.languageId;
    }

    getLanguageQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Language'), { id: 'languageId' });
    }

    getName(): string {
        return this.name;
    }

    getQueryString(): string | null {
        return this.queryString;
    }

    getRoute(): string | null {
        return this.route;
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setHostId(hostId: number | null): void {
        this.hostId = hostId;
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

    setLanguageId(languageId: string): void {
        this.languageId = languageId;
    }

    setName(name: string): void {
        this.name = name;
    }

    setQueryString(queryString: string | null): void {
        this.queryString = queryString;
    }

    setRoute(route: string | null): void {
        this.route = route;
    }

    override tableName(): string {
        return '{{%menus}}';
    }
}
