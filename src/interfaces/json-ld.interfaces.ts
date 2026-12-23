/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * Builds JSON-LD structured data for a given slug (`Blackcube\Dcore\Interfaces\JsonLdBuilderInterface`).
 */
export interface IJsonLdBuilder {
    /**
     * The JSON-LD objects of a slug on a given host.
     *
     * @param host hostname, used to choose the global Xeo
     */
    build(slugId: number, host: string): Promise<Array<Record<string, unknown>>>;
}
