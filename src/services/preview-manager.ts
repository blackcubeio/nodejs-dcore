/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IPreviewContext, IPreviewManager } from '../interfaces/preview.interfaces';

/**
 * Preview manager (`Blackcube\Dcore\Services\PreviewManager`): reads the preview state from the context it is
 * given, once, then keeps it. Without a context the preview is off.
 *
 * A manager lives as long as an HTTP request: `Dcore.previewManager()` keeps one for each scope.
 */
export class PreviewManager implements IPreviewManager {
    static readonly SESSION_KEY = '_preview';

    protected active: boolean | null = null;

    protected simulateDate: string | null = null;

    constructor(
        protected readonly context: IPreviewContext | null,
    ) {
    }

    getSimulateDate(): string | null {
        this.ensureState();

        return this.simulateDate;
    }

    isActive(): boolean {
        this.ensureState();

        return this.active === true;
    }

    /**
     * Read the preview state once, then keep it in memory.
     */
    protected ensureState(): void {
        if (this.active === null) {
            this.active = false;
            this.simulateDate = null;

            const data = this.context?.getData() ?? null;

            if (data !== null && (data.active ?? false) !== false) {
                this.active = true;
                this.simulateDate = data.simulateDate ?? null;
            }
        }
    }
}
