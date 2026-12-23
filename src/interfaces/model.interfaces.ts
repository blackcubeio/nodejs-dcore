/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord } from '@blackcube/active-record';
import type { Link } from '../models/link';
import type { IScopedQueryStatic } from '../traits/scoped-query.mixin';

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
 * A record that has an id.
 */
export interface IIdentified {
    /**
     * The id of the record; `null` before it is saved.
     */
    getId(): number | null;
}

/**
 * A class of records that have an id: built without an argument, and queried.
 */
export type IIdentifiedClass = (new () => AbstractActiveRecord & IIdentified) & IScopedQueryStatic;

/**
 * A row of an ordered pivot: what is attached to a record, at its place.
 */
export interface IOrderedPivot {
    /**
     * The place of the row among the ones of its record, from 1.
     */
    getOrder(): number;

    setOrder(order: number): void;
}

/**
 * A class of ordered pivots: built without an argument, and queried.
 */
export type IOrderedPivotClass = (new () => AbstractActiveRecord & IOrderedPivot) & IScopedQueryStatic;

/**
 * How a record keeps what is attached to it in order, for one type of what is attached
 * (`OrderedManagementTrait::getOrderedConfig()`).
 */
export interface IOrderedConfig {
    /** The class of the pivot. */
    pivotClass: IOrderedPivotClass;

    /** The column of the pivot that holds the id of the record. */
    fkColumn: string;

    /** The column of the pivot that holds the id of what is attached. */
    entityIdColumn: string;

    /** Whether what is attached belongs to the record: it is deleted when it is detached. */
    owned: boolean;
}

/**
 * A row of a pivot of tags: a tag attached to a record.
 */
export interface ITagPivot {
    getTagId(): number;

    setTagId(tagId: number): void;
}

/**
 * A class of pivots of tags: built without an argument, and queried.
 */
export type ITagPivotClass = (new () => AbstractActiveRecord & ITagPivot) & IScopedQueryStatic;

/**
 * A class of records of dcore, as the registry keeps it.
 */
export type IRecordClass<TRecord extends AbstractActiveRecord = AbstractActiveRecord> = new () => TRecord;
