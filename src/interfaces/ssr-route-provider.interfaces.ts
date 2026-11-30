/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The handler behind an SSR route: its class, its mode, its method and the types it expects to be given.
 */
export interface IHandlerInfo {
    class: string;
    mode: string;
    method: string | null;
    expects: string[];
}

/**
 * The handler behind a status code, with the name of its route.
 */
export interface IErrorHandlerInfo extends IHandlerInfo {
    route: string;
}

/**
 * Provides the SSR routes available to the CMS: their names, and the handler behind a route or a status code
 * (`Blackcube\Dcore\Interfaces\SsrRouteProviderInterface`).
 */
export interface ISsrRouteProvider {
    /**
     * The names of the available SSR routes.
     */
    getAvailableRoutes(): string[];

    /**
     * The handler of the error route of a status code, `null` when there is none.
     */
    getErrorHandlerInfo(statusCode: number): IErrorHandlerInfo | null;

    /**
     * The handler of an error route by its name, `null` when there is none.
     */
    getErrorHandlerInfoByRoute(route: string): IHandlerInfo | null;

    /**
     * The handler of a route, `null` when there is none.
     */
    getHandlerInfo(route: string): IHandlerInfo | null;
}
