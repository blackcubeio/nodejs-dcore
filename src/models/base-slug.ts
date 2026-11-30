/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, type ActiveQuery, MagicActiveRecord } from '@blackcube/active-record';
import { Registry } from '../registry';
import { WithModelKind } from '../traits/model-kind.mixin';
import type { BaseHost } from './base-host';
import { Link } from './link';

/**
 * BaseSlug — properties and relations only (`Blackcube\Dcore\Models\BaseSlug`).
 *
 * The relations to one model that may have none — xeo, sitemap, content, tag — carry no inverse relation: the PHP
 * removed `inverseOf('slug')` from them.
 */
export abstract class BaseSlug extends WithModelKind(MagicActiveRecord) {
    protected id?: number;

    protected hostId = 1;

    protected path = '';

    protected targetUrl: string | null = null;

    protected httpCode: number | null = null;

    protected active = true;

    protected dateCreate: Date | null = null;

    protected dateUpdate: Date | null = null;

    getContentQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Content'), { slugId: 'id' });
    }

    getDateCreate(): Date | null {
        return this.dateCreate;
    }

    getDateUpdate(): Date | null {
        return this.dateUpdate;
    }

    /**
     * Polymorphic: the Content or the Tag linked to this slug.
     */
    async getElement(): Promise<AbstractActiveRecord | null> {
        return await this.getContentQuery().one() ?? await this.getTagQuery().one();
    }

    /**
     * Host scope of the slug: 1 = served on every domain; a specific host id = served only on that domain.
     */
    getHostId(): number {
        return this.hostId;
    }

    getHostQuery(): ActiveQuery<BaseHost> {
        return this.hasOne(Registry.sameKind<BaseHost>(this, 'Host'), { id: 'hostId' });
    }

    /**
     * Redirection status (301/302) when `targetUrl` is set.
     */
    getHttpCode(): number | null {
        return this.httpCode;
    }

    getId(): number | null {
        return this.id ?? null;
    }

    /**
     * The link of the slug. With a target URL and a HTTP code it is a redirection: the target URL as it is.
     * Otherwise `//{host}/<path>`, `{host}` kept so that it can be given on demand — and replaced by the name of
     * the host when the slug is served on one domain only.
     */
    async getLink(): Promise<Link> {
        let hostName: string | null = null;
        let uri: string;

        if (this.targetUrl !== null && this.httpCode !== null) {
            uri = this.targetUrl;
        } else {
            if (this.hostId > 1) {
                const host = await this.getHostQuery().one() as BaseHost;

                hostName = host.getName();
            }

            uri = `${Link.BASE_HREF}/${this.path.replace(/^\/+/, '')}`;
        }

        const link = new Link('', uri);

        return hostName === null ? link : link.withTemplate('host', hostName);
    }

    getPath(): string {
        return this.path;
    }

    getSitemapQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Sitemap'), { slugId: 'id' });
    }

    getTagQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Tag'), { slugId: 'id' });
    }

    /**
     * When set with `httpCode`, the slug is a redirection to this URL instead of an element.
     */
    getTargetUrl(): string | null {
        return this.targetUrl;
    }

    getXeoQuery(): ActiveQuery<AbstractActiveRecord> {
        return this.hasOne(Registry.sameKind(this, 'Xeo'), { slugId: 'id' });
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
    }

    setHostId(hostId: number): void {
        this.hostId = hostId;
    }

    setHttpCode(httpCode: number | null): void {
        this.httpCode = httpCode;
    }

    setPath(path: string): void {
        this.path = path;
    }

    setTargetUrl(targetUrl: string | null): void {
        this.targetUrl = targetUrl;
    }

    override tableName(): string {
        return '{{%slugs}}';
    }
}
