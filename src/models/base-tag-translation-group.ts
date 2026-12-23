/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { MagicActiveRecord } from '@blackcube/active-record';
import { WithModelKind } from '../traits/model-kind.mixin';

/**
 * BaseTagTranslationGroup — what the translations of a tag share
 * (`Blackcube\Dcore\Models\BaseTagTranslationGroup`).
 */
export abstract class BaseTagTranslationGroup extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    override tableName(): string {
        return '{{%tagTranslationGroups}}';
    }
}
