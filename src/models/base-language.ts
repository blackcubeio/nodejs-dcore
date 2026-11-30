/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { MagicActiveRecord } from '@blackcube/active-record';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseLanguage — properties only (`Blackcube\Dcore\Models\BaseLanguage`). Its id is its code: `fr`, `en`…
 */
export abstract class BaseLanguage extends WithModelKind(MagicActiveRecord) {
    protected id?: string;

    protected name = '';

    protected main = false;

    protected active = true;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getId(): string | null {
        return this.id ?? null;
    }

    getName(): string {
        return this.name;
    }

    isActive(): boolean {
        return this.active;
    }

    isMain(): boolean {
        return this.main;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setId(id: string): void {
        this.id = id;
    }

    setMain(main: boolean): void {
        this.main = main;
    }

    setName(name: string): void {
        this.name = name;
    }

    override tableName(): string {
        return '{{%languages}}';
    }
}
