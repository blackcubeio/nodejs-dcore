/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Host } from '../entities/index';

/**
 * Finds the Host that serves a hostname (`Blackcube\Dcore\Helpers\HostHelper`).
 */
export class HostHelper {
    /**
     * Host for a hostname: exact name match, else the generic host (id 1).
     * One query (name OR id=1), specific wins over generic.
     */
    static async findByHostname(hostname: string): Promise<Host | null> {
        let specific: Host | null = null;
        let generic: Host | null = null;
        const hostsQuery = Host.query()
            .andWhere({ name: hostname })
            .orWhere({ id: 1 })
            .active();

        for await (const host of hostsQuery.each()) {
            if (host.getName() === hostname) {
                specific = host;
            } else {
                generic = host;
            }
        }

        return specific ?? generic;
    }
}
