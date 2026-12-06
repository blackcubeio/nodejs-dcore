/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Slug } from '../entities/index';
import type { IXeoAlternate } from '../interfaces/xeo.interfaces';
import { BaseContent } from '../models/base-content';
import type { BaseSlug } from '../models/base-slug';
import type { BaseXeo } from '../models/base-xeo';
import type { Content, Tag } from '../models/index';
import type { Link } from '../models/link';
import { XeoOg } from './xeo-og';
import { XeoTwitter } from './xeo-twitter';

/**
 * SEO data of a page (title, description, canonical, alternates, JSON-LD, Open Graph, Twitter), built from a slug or
 * an element (`Blackcube\Dcore\Helpers\Xeo`).
 */
export class Xeo {
    language: string | null = null;

    alternates: IXeoAlternate[] = [];

    canonicalLink: Link | null = null;

    title: string | null = null;

    description: string | null = null;

    image: string | null = null;

    noIndex: boolean | null = null;

    noFollow: boolean | null = null;

    keywords: string | null = null;

    jsonLds: Array<Record<string, unknown>> | null = null;

    twitter: XeoTwitter | null = null;

    og: XeoOg | null = null;

    protected constructor() {
    }

    static async from(slugIdOrElement: number | Content | Tag): Promise<Xeo | null> {
        return typeof slugIdOrElement === 'number'
            ? await this.buildFromSlugId(slugIdOrElement)
            : this.buildFromElement(slugIdOrElement);
    }

    protected static buildFromElement(element: Content | Tag): Xeo {
        const xeo = new this();

        xeo.language = element.getLanguageId();

        return xeo;
    }

    protected static async buildFromSlugId(slugId: number): Promise<Xeo | null> {
        let xeo: Xeo | null = null;
        const slug = await Slug.query().andWhere({ id: slugId }).one() as BaseSlug | null;

        if (slug !== null) {
            xeo = new this();

            const xeoModel = await slug.getXeoQuery().one() as BaseXeo | null;

            if (xeoModel !== null && xeoModel.isActive() === true) {
                xeo.title = xeoModel.getTitle();
                xeo.description = xeoModel.getDescription();
                xeo.image = xeoModel.getImage();
                xeo.noIndex = xeoModel.isNoindex();
                xeo.noFollow = xeoModel.isNofollow();
                xeo.keywords = xeoModel.getKeywords();

                if (xeoModel.getCanonicalSlugId() !== null) {
                    const canonicalSlug = await Slug.query().andWhere({ id: xeoModel.getCanonicalSlugId() }).one() as BaseSlug | null;

                    if (canonicalSlug !== null) {
                        xeo.canonicalLink = await canonicalSlug.getLink();
                    }
                }

                if (xeoModel.isOg() === true) {
                    xeo.og = new XeoOg();
                    xeo.og.type = xeoModel.getOgType() ?? 'website';
                }

                if (xeoModel.isTwitter() === true) {
                    xeo.twitter = new XeoTwitter();
                    xeo.twitter.type = xeoModel.getTwitterCard() ?? 'summary';
                }
            }

            const element = await slug.getElement();
            const languageId = element instanceof BaseContent ? element.getLanguageId() : null;

            if (element instanceof BaseContent && languageId !== null) {
                xeo.language = languageId;
                xeo.alternates.push({
                    language: languageId,
                    link: await slug.getLink(),
                });

                const translationsQuery = element.getTranslationsQuery();

                for await (const translation of translationsQuery.each()) {
                    const translationLanguageId = (translation as BaseContent).getLanguageId();
                    const translationSlugId = (translation as BaseContent).getSlugId();

                    if (translationLanguageId !== null && translationSlugId !== null) {
                        const translationSlug = await Slug.query().andWhere({ id: translationSlugId }).one() as BaseSlug | null;

                        if (translationSlug !== null) {
                            xeo.alternates.push({
                                language: translationLanguageId,
                                link: await translationSlug.getLink(),
                            });
                        }
                    }
                }
            }

            xeo.jsonLds = null;
        }

        return xeo;
    }
}
