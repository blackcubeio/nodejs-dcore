/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * Kind of an active record: admin Model (raw rows) or front-office Entity (filtered rows)
 * (`Blackcube\Dcore\Enums\ModelKind`).
 */
export enum ModelKind {
    MODEL = 'model',
    ENTITY = 'entity',
}
