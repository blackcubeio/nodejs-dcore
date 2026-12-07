/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPhpTruthy, phpFloat, phpTrim } from '@blackcube/php-js-toolkit';
import { DOMParser } from '@xmldom/xmldom';
import type { Element as XmlElement, Node as XmlNode } from '@xmldom/xmldom';
import { Content, GlobalXeo, Tag } from '../../entities/index';
import type { ISitemapUrl } from '../../interfaces/xeo.interfaces';
import type { BaseHost } from '../../models/base-host';
import type { BaseSitemap } from '../../models/base-sitemap';
import type { BaseSlug } from '../../models/base-slug';

const ELEMENT_NODE = 1;

const TEXT_NODE = 3;

const CDATA_SECTION_NODE = 4;

const BYTE_ORDER_MARK = '﻿';

/**
 * A published element of the sitemap: a Content or a Tag.
 */
interface ISitemapElement {
    getDateUpdate(): Date | null;

    getSlugQuery(): { one(): Promise<unknown> };
}

/**
 * Generates sitemap.xml content from CMS entities and GlobalXeo data
 * (`Blackcube\Dcore\Services\Xeo\SitemapService`).
 * Returns null if no URLs are found.
 */
export class SitemapService {
    async generate(host: BaseHost, hostname: string, scheme: string): Promise<string | null> {
        const urls = await this.getCmsUrls(scheme, hostname);

        await new GlobalXeo().readTableSchema();

        const globalXeo = await GlobalXeo.query()
            .andWhere({
                hostId: host.getId(),
                kind: 'Sitemap',
            })
            .one();

        if (globalXeo !== null) {
            const rawData = ((globalXeo as unknown as Record<string, unknown>).rawData ?? '') as string;
            const additional = this.parseRawSitemap(rawData);

            for (const [loc, data] of additional) {
                if (urls.has(loc) === false) {
                    urls.set(loc, data);
                }
            }
        }

        let sitemapXml: string | null = null;

        if (urls.size > 0) {
            sitemapXml = this.generateXml(urls);
        }

        return sitemapXml;
    }

    /**
     * The elements of a name among the children of a node, the ones written without a prefix: what `$node->name`
     * gives in SimpleXML.
     */
    protected childElements(node: XmlNode, name: string): XmlElement[] {
        const elements: XmlElement[] = [];

        for (let child = node.firstChild; child !== null; child = child.nextSibling) {
            if (child.nodeType === ELEMENT_NODE) {
                const element = child as XmlElement;

                if ((element.prefix ?? '') === '' && element.localName === name) {
                    elements.push(element);
                }
            }
        }

        return elements;
    }

    /**
     * A text as `htmlspecialchars($text, ENT_XML1)` writes it: the quotes stay.
     */
    protected encodeXml(text: string): string {
        return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    /**
     * A date as `format('Y-m-d')` writes it. The date of a model holds what the column holds, read as UTC.
     */
    protected formatDay(date: Date): string {
        const pad = (part: number, length = 2): string => String(part).padStart(length, '0');

        return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }

    protected generateXml(urls: Map<string, ISitemapUrl>): string {
        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';

        xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

        for (const data of urls.values()) {
            xml += '  <url>\n';
            xml += `    <loc>${this.encodeXml(data.loc)}</loc>\n`;
            if (isPhpTruthy(data.lastmod) === true) {
                xml += `    <lastmod>${data.lastmod}</lastmod>\n`;
            }
            if (isPhpTruthy(data.changefreq ?? null) === true) {
                xml += `    <changefreq>${data.changefreq}</changefreq>\n`;
            }
            if (isPhpTruthy(data.priority) === true) {
                xml += `    <priority>${data.priority}</priority>\n`;
            }
            xml += '  </url>\n';
        }

        xml += '</urlset>';

        return xml;
    }

    protected async getCmsUrls(scheme: string, hostname: string): Promise<Map<string, ISitemapUrl>> {
        const urls = new Map<string, ISitemapUrl>();

        const contentsQuery = Content.query();

        for await (const content of contentsQuery.each()) {
            await this.addUrl(urls, content as unknown as ISitemapElement, scheme, hostname);
        }

        const tagsQuery = Tag.query();

        for await (const tag of tagsQuery.each()) {
            await this.addUrl(urls, tag as unknown as ISitemapElement, scheme, hostname);
        }

        return urls;
    }

    /**
     * Add the URL of an element whose slug and sitemap are active.
     */
    protected async addUrl(urls: Map<string, ISitemapUrl>, element: ISitemapElement, scheme: string, hostname: string): Promise<void> {
        const slug = await element.getSlugQuery().one() as BaseSlug | null;
        const sitemap = slug !== null && slug.isActive() === true
            ? await slug.getSitemapQuery().one() as BaseSitemap | null
            : null;

        if (slug !== null && sitemap !== null && sitemap.isActive() === true) {
            const loc = `${scheme}:${(await slug.getLink()).withTemplate('host', hostname).getHref()}`;
            const dateUpdate = element.getDateUpdate();

            urls.set(loc, {
                loc,
                lastmod: dateUpdate === null ? null : this.formatDay(dateUpdate),
                changefreq: sitemap.getFrequency(),
                priority: phpFloat(sitemap.getPriority()),
            });
        }
    }

    protected parseRawSitemap(rawData: string): Map<string, ISitemapUrl> {
        const urls = new Map<string, ISitemapUrl>();

        if (phpTrim(rawData) !== '') {
            const xml = this.parseXml(rawData);

            if (xml !== null) {
                for (const url of this.childElements(xml, 'url')) {
                    const loc = this.text(this.childElements(url, 'loc')[0] ?? null);
                    const lastmod = this.childElements(url, 'lastmod')[0] ?? null;
                    const priority = this.childElements(url, 'priority')[0] ?? null;

                    urls.set(loc, {
                        loc,
                        lastmod: lastmod !== null ? this.text(lastmod) : null,
                        priority: priority !== null ? this.text(priority) : null,
                    });
                }
            }
        }

        return urls;
    }

    /**
     * The root element of an XML, `null` when it is not well formed: whatever the parser reports, a warning
     * included, is a refusal.
     */
    protected parseXml(source: string): XmlElement | null {
        let root: XmlElement | null = null;
        let isWellFormed = true;

        try {
            const parser = new DOMParser({
                onError: () => {
                    isWellFormed = false;
                },
            });
            const parsed = parser.parseFromString(source.startsWith(BYTE_ORDER_MARK) === true ? source.slice(1) : source, 'text/xml');

            if (isWellFormed === true) {
                root = parsed.documentElement;
            }
        } catch {
            root = null;
        }

        return root;
    }

    /**
     * The text of an element as SimpleXML casts it to a string: its own text and CDATA, not the text of the
     * elements it holds. Empty without an element.
     */
    protected text(element: XmlElement | null): string {
        let text = '';

        for (let child = element?.firstChild ?? null; child !== null; child = child.nextSibling) {
            if (child.nodeType === TEXT_NODE || child.nodeType === CDATA_SECTION_NODE) {
                text += child.nodeValue ?? '';
            }
        }

        return text;
    }
}
