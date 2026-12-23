/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * What a handler is given: a list of typed values for the handler of an element, values by name for a special
 * route (`path`, `redirectUrl`, `httpCode`).
 */
export type IHandlerData = unknown[] | Record<string, unknown>;

/**
 * What builds the data of a handler, when they are asked.
 */
export type IHandlerDataLoader = () => IHandlerData | Promise<IHandlerData>;
