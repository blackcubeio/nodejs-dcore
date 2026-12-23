/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { Link } from '../models/link';

/**
 * A page in one of its languages: the page itself, or one of its translations.
 */
export interface IXeoAlternate {
    language: string;
    link: Link;
}

/**
 * A URL of the sitemap, as it is written.
 */
export interface ISitemapUrl {
    loc: string;
    lastmod: string | null;
    changefreq?: string;
    priority: string | null;
}
