/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Slug } from '../../entities/index';
import type { BaseHost } from '../../models/base-host';
import type { BaseSlug } from '../../models/base-slug';
import type { Content, Tag } from '../../models/index';
import type { ElasticMdService } from '../elastic-md-service';

/**
 * Generates markdown content for a CMS element identified by path (`Blackcube\Dcore\Services\Xeo\MdService`).
 * Returns null if slug not found, inactive, or element missing.
 */
export class MdService {
    constructor(
        protected readonly elasticMdService: ElasticMdService,
    ) {
    }

    /**
     * @param host The host of the request
     * @param hostname Request hostname (used for URLs)
     * @param path Path WITHOUT .md suffix
     * @param scheme Request scheme (http/https)
     */
    async generate(host: BaseHost, hostname: string, path: string, scheme: string): Promise<string | null> {
        const slug = await Slug.query()
            .andWhere({
                hostId: host.getId(),
                path,
            })
            .active()
            .one() as BaseSlug | null;

        let markdown: string | null = null;
        const element = (await slug?.getElement() ?? null) as Content | Tag | null;

        if (element !== null) {
            markdown = await this.elasticMdService.renderMarkdown(element, scheme, hostname);
        }

        return markdown;
    }
}
