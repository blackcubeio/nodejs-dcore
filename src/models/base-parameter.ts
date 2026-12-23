/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { MagicActiveRecord } from '@blackcube/active-record';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseParameter — properties only (`Blackcube\Dcore\Models\BaseParameter`). Its key is its domain and its name.
 */
export abstract class BaseParameter extends WithModelKind(MagicActiveRecord) {
    protected domain = '';

    protected name = '';

    protected value: string | null = null;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getDomain(): string {
        return this.domain;
    }

    getName(): string {
        return this.name;
    }

    getValue(): string | null {
        return this.value;
    }

    setDomain(domain: string): void {
        this.domain = domain;
    }

    setName(name: string): void {
        this.name = name;
    }

    setValue(value: string | null): void {
        this.value = value;
    }

    override tableName(): string {
        return '{{%parameters}}';
    }
}
