/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { GlobalXeo } from '../../entities/index';
import type { BaseHost } from '../../models/base-host';

/**
 * Generates robots.txt content from GlobalXeo data (`Blackcube\Dcore\Services\Xeo\RobotsService`).
 * Returns null if no active Robots entry exists for the host.
 */
export class RobotsService {
    async generate(host: BaseHost): Promise<string | null> {
        await new GlobalXeo().readTableSchema();

        const globalXeo = await GlobalXeo.query()
            .andWhere({
                hostId: host.getId(),
                kind: 'Robots',
            })
            .active()
            .one();

        let robots: string | null = null;

        if (globalXeo !== null) {
            robots = ((globalXeo as unknown as Record<string, unknown>).rawData ?? '') as string;
        }

        return robots;
    }
}
