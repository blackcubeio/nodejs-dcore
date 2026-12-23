/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * Where an elastic schema can be used (`Blackcube\Dcore\Enums\ElasticSchemaKind`).
 */
export enum ElasticSchemaKind {
    /** Usable everywhere (blocs, contents, tags) except xeo. */
    COMMON = 'common',
    /** Usable only for contents and tags. */
    PAGE = 'page',
    /** Usable only for blocs. */
    BLOC = 'bloc',
    /** Only for the Xeo part. */
    XEO = 'xeo',
}
