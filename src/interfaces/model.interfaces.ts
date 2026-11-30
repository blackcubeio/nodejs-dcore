/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord } from '@blackcube/active-record';

/**
 * A record of dcore: an admin Model, or the front-office Entity that extends it.
 */
export interface IKinded {
    /**
     * Whether the record is an Entity: its queries and the ones of its relations are limited to what is publishable.
     */
    isEntityKind(): boolean;
}

/**
 * A class of records of dcore, as the registry keeps it.
 */
export type IRecordClass<TRecord extends AbstractActiveRecord = AbstractActiveRecord> = new () => TRecord;
