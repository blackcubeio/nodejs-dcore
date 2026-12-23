/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { Content } from '../models/content';
import type { Tag } from '../models/tag';

/**
 * The record behind an element: a Content or a Tag, the Model or the Entity that extends it.
 */
export type IElementModel = Content | Tag;

/**
 * A class of records an element stands for.
 */
export type IElementClass = typeof Content | typeof Tag;

/**
 * What a route of dcore names: the type of the element (`content`, `tag`) and its id, as the route writes it.
 */
export interface IElementType {
    type: string;
    id: string;
}
