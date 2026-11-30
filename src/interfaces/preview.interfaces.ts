/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The raw preview data of an HTTP context: whether the preview is on, and the date it simulates. The data is raw:
 * as in the PHP, the preview is on for any `active` but `false`, `null` and none.
 */
export interface IPreviewData {
    active?: unknown;
    /** `Y-m-d` or `Y-m-d H:i:s`; `null` when no date is simulated. */
    simulateDate?: string | null;
    signature?: string;
}

/**
 * Contract for providing raw preview data from the HTTP context
 * (`Blackcube\Dcore\Interfaces\PreviewContextInterface`). dcore consumes this interface; the application implements
 * it. The package gives no implementation: without one the preview is off.
 */
export interface IPreviewContext {
    /**
     * The raw preview data, `null` when there is none.
     */
    getData(): IPreviewData | null;

    /**
     * The raw JWT string from the HTTP context (cookie, header…), `null` when not available.
     */
    getJwt(): string | null;
}

/**
 * Read-only contract for preview state (`Blackcube\Dcore\Interfaces\PreviewManagerInterface`). Consumed by the
 * scopes and the queries to adapt publishable filtering.
 */
export interface IPreviewManager {
    /**
     * Simulated date for preview (`Y-m-d` or `Y-m-d H:i:s`), `null` if no simulation.
     */
    getSimulateDate(): string | null;

    /**
     * Whether preview mode is active and authenticated.
     */
    isActive(): boolean;
}
