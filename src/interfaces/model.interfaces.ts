/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord } from '@blackcube/active-record';
import type { Link } from '../models/link';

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
 * A record that is reached by a link: an element, by the link of its slug.
 */
export interface ILinked {
    /**
     * The link of the slug of the record, with the language of the record as `hrefLang`; `null` without a slug.
     */
    getLink(): Promise<Link | null>;
}

/**
 * A class of records of dcore, as the registry keeps it.
 */
export type IRecordClass<TRecord extends AbstractActiveRecord = AbstractActiveRecord> = new () => TRecord;
