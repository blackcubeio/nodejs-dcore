/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * A link to an element (`Blackcube\Dcore\Models\Link`, a PSR-13 evolvable link): a href, relations and attributes.
 * It is immutable: each `with…()` gives another link.
 *
 * The href of an element starts with `//{host}`, kept so that the host can be given on demand: `getHref()` gives
 * the href without it, `withTemplate('host', 'www.example.com')` puts the host in its place.
 */
export class Link {
    static readonly BASE_HREF = '//{host}';

    protected rel: Record<string, true> = {};

    protected attributes: Record<string, unknown> = {};

    constructor(
        rel = '',
        protected href = '',
    ) {
        // As `empty()` in the PHP: no relation for an empty name, nor for '0'.
        if (rel !== '' && rel !== '0') {
            this.rel[rel] = true;
        }
    }

    getAttributes(): Record<string, unknown> {
        return { ...this.attributes };
    }

    getHref(): string {
        return this.href.replaceAll(Link.BASE_HREF, '');
    }

    getRels(): string[] {
        return Object.keys(this.rel);
    }

    isTemplated(): boolean {
        return this.href.includes('{') === true || this.href.includes('}') === true;
    }

    withAttribute(attribute: string, value: unknown): this {
        const clone = this.clone();

        clone.attributes[attribute] = value;

        return clone;
    }

    withHref(href: string): this {
        const clone = this.clone();

        clone.href = href;

        return clone;
    }

    withoutAttribute(attribute: string): this {
        const clone = this.clone();

        delete clone.attributes[attribute];

        return clone;
    }

    withoutRel(rel: string): this {
        const clone = this.clone();

        delete clone.rel[rel];

        return clone;
    }

    withRel(rel: string): this {
        const clone = this.clone();

        clone.rel[rel] = true;

        return clone;
    }

    /**
     * The link with a value in the place of a token of its href: `{host}` for the template `host`.
     */
    withTemplate(template: string, value: string): this {
        const clone = this.clone();

        clone.href = clone.href.replaceAll(`{${template}}`, value);

        return clone;
    }

    protected clone(): this {
        const clone = Object.create(Object.getPrototypeOf(this) as object) as this;

        clone.href = this.href;
        clone.rel = { ...this.rel };
        clone.attributes = { ...this.attributes };

        return clone;
    }
}
