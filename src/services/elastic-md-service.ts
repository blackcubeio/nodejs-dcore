/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PHP_ASCII_SPACE, PHP_SPACE, phpInteger, phpString, phpStrtr, phpTrim } from '@blackcube/php-js-toolkit';
import { Dcore } from '../dcore';
import { ContentHelper } from '../helpers/content-helper';
import { Element } from '../helpers/element';
import type { BaseElasticSchema } from '../models/base-elastic-schema';
import { type Bloc, type Content, ElasticSchema, type Tag } from '../models/index';

type IElasticValues = Record<string, unknown>;

/**
 * Renders Content and Tag entities as markdown (`Blackcube\Dcore\Services\ElasticMdService`, its public rendering:
 * the export to and the import from a LLM stay with the PHP).
 *
 * The markdown of a schema is its `mdMapping` template, read line by line:
 * - `{field}` -> value (empty string if missing)
 * - `{?field}` -> value, the line is removed if empty
 * - `{field:rich}` -> HTML converted to markdown
 * - `{a} OR {b}` -> first non-empty value, the line is removed if both are empty
 * - `{#field}` -> heading prefix, as many `#` as the value
 */
export class ElasticMdService {
    /** A markdown image whose file is stored: `![alt](@blfs/...)`. */
    protected static readonly STORED_IMAGE = /!\[([^\]]*)\]\((@blfs\/[^)]+)\)/g;

    protected static readonly EMPTY_IMAGE = /!\[[^\]]*\]\(\)/g;

    /** A markdown link that is not an image: its text, what makes it external, its path. */
    protected static readonly LINK = /(?<!!)\[(?<text>[^\]]+)\]\((?<scheme>https?:\/\/|\/\/|mailto:|tel:|#)?(?<path>[^)]+)\)/g;

    protected static readonly ABSOLUTE_URL = /^(?:https?:)?\/\//;

    protected static readonly HEADING_TEMPLATE = new RegExp(`^${PHP_ASCII_SPACE}*(?:#+|\\{#\\w+\\})${PHP_ASCII_SPACE}+`);

    protected static readonly ALTERNATIVE = new RegExp(`\\{(\\??)(\\w+)(?::rich)?\\}${PHP_ASCII_SPACE}+OR${PHP_ASCII_SPACE}+\\{(\\??)(\\w+)(?::rich)?\\}`, 'g');

    protected static readonly HEADING_LEVEL = /\{#(\w+)\}/g;

    protected static readonly FIELD = /\{(\??)(\w+)(:rich)?\}/g;

    /** A line break of a value, with the spaces around it: `\s*\R\s*` of a PHP pattern with the `u` modifier. */
    protected static readonly LINE_BREAK = new RegExp(`${PHP_SPACE}*(?:\\r\\n|[\\n\\v\\f\\r\\u0085\\u2028\\u2029])${PHP_SPACE}*`, 'gu');

    /**
     * Render a Content or Tag as clean, public-facing markdown.
     *
     * No front matter, no LLM instructions, no :::start:/:::end delimiters.
     * File references (@blfs/) become public URLs via CacheFile.
     * Internal links become absolute URLs.
     *
     * @param model The entity to render
     * @param scheme URL scheme (http/https)
     * @param hostname Host name
     * @returns Clean markdown document
     */
    async renderMarkdown(model: Content | Tag, scheme: string, hostname: string): Promise<string> {
        const articleSchema = await this.getArticleSchema(model);

        let md = '';

        if (articleSchema !== null && Object.keys(model.getElasticValues()).length > 0) {
            const articleMd = this.stripDelimiters(this.dataToMarkdown(model.getElasticValues(), articleSchema));

            if (articleMd !== '') {
                md += `${articleMd}\n\n`;
            }
        }

        for await (const bloc of model.getBlocsQuery().each()) {
            const schema = await ElasticSchema.query()
                .andWhere({ id: (bloc as Bloc).getElasticSchemaId() })
                .one() as BaseElasticSchema | null;

            if (schema !== null && schema.getMdMapping() !== null) {
                const blocMd = this.stripDelimiters(this.dataToMarkdown((bloc as Bloc).getData(), schema));

                if (blocMd !== '') {
                    md += `${blocMd}\n\n`;
                }
            }
        }

        md = await this.rewriteFileUrls(md, scheme, hostname);
        md = this.removeEmptyImages(md);
        md = await this.rewriteInternalLinks(md, scheme, hostname);

        return `${phpTrim(md)}\n`;
    }

    /**
     * Markdown image of a @blfs/ match with its public URL, empty when the file has no URL.
     */
    protected async buildImageMarkdown(matches: RegExpMatchArray, scheme: string, hostname: string): Promise<string> {
        let image = '';
        const alt = matches[1];
        const path = matches[2];
        let url = await Dcore.cacheFile().from(path).getUrl();

        if (url !== '') {
            if (url.startsWith('http') === false) {
                url = `${scheme}://${hostname}${url}`;
            }
            image = `![${alt}](${url})`;
        }

        return image;
    }

    /**
     * Convert elastic data to markdown using a schema's mdMapping template.
     *
     * @param data Elastic values
     * @returns Markdown for this data
     */
    protected dataToMarkdown(data: IElasticValues, schema: BaseElasticSchema): string {
        const template = schema.getMdMapping() as string;

        const lines = template.split('\n');
        const result: string[] = [];

        for (const line of lines) {
            if (phpTrim(line).startsWith(':::') === true) {
                result.push(line);
            } else {
                const processedLine = this.processTemplateLine(line, data);

                if (processedLine !== null) {
                    result.push(processedLine);
                }
            }
        }

        const md = result.join('\n').replace(/\n{3,}/g, '\n\n');

        return phpTrim(md);
    }

    /**
     * Get the ElasticSchema for the article properties (Content's own elastic).
     * Returns null if the model has no elasticSchemaId or the schema has no mdMapping.
     */
    protected async getArticleSchema(model: Content | Tag): Promise<BaseElasticSchema | null> {
        let schema: BaseElasticSchema | null = null;
        const elasticSchemaId = model.getElasticSchemaId() ?? null;

        if (elasticSchemaId !== null) {
            schema = await ElasticSchema.query()
                .andWhere({ id: elasticSchemaId })
                .andWhere([
                    'not',
                    { mdMapping: null },
                ])
                .one() as BaseElasticSchema | null;
        }

        return schema;
    }

    /**
     * Get a field value from bloc data, with safe fallback.
     */
    protected getFieldValue(data: IElasticValues, field: string): string {
        return phpString(data[field] ?? '');
    }

    /**
     * A markdown link with its href made absolute: an element route gives the URL of its slug, a path is put on the
     * host. An external href (http://, https://, //, #, mailto:, tel:) is left as it is.
     */
    protected async processInternalLink(matches: RegExpMatchArray, scheme: string, hostname: string): Promise<string> {
        const linkScheme = matches.groups?.scheme ?? '';
        const path = matches.groups?.path ?? '';
        let href = `${linkScheme}${path}`;

        if (linkScheme === '') {
            const link = await Element.getLink(path);

            if (link !== null) {
                href = link;
            }
            if (ElasticMdService.ABSOLUTE_URL.test(href) === false) {
                href = `${scheme}://${hostname}/${href.replace(/^\/+/, '')}`;
            }
        }

        return `[${matches.groups?.text ?? ''}](${href})`;
    }

    /**
     * Process a single template line, substituting all placeholders.
     *
     * @param line Template line
     * @param data Bloc elastic values
     * @returns Processed line, or null if line should be removed
     */
    protected processTemplateLine(line: string, data: IElasticValues): string | null {
        let removeLine = false;
        let processed = line;
        const headingTemplate = ElasticMdService.HEADING_TEMPLATE.test(line);

        let replacements = new Map<string, string>();

        for (const matches of processed.matchAll(ElasticMdService.ALTERNATIVE)) {
            const value1 = this.getFieldValue(data, matches[2]);
            const value2 = this.getFieldValue(data, matches[4]);
            const value = value1 !== '' ? value1 : value2;

            if (value === '') {
                removeLine = true;
            }
            replacements.set(matches[0], value);
        }
        processed = phpStrtr(processed, replacements);

        replacements = new Map<string, string>();
        for (const matches of processed.matchAll(ElasticMdService.HEADING_LEVEL)) {
            const level = Number(phpInteger(this.getFieldValue(data, matches[1])));

            replacements.set(matches[0], level > 0 ? '#'.repeat(level) : '');
        }
        processed = phpStrtr(processed, replacements);

        replacements = new Map<string, string>();
        for (const matches of processed.matchAll(ElasticMdService.FIELD)) {
            const optional = matches[1] === '?';
            const rich = matches[3] === ':rich';
            let value = this.getFieldValue(data, matches[2]);

            if (optional === true && value === '') {
                removeLine = true;
            } else if (value !== '' && (rich === true || ContentHelper.containsKnownHtml(value) === true)) {
                value = ContentHelper.htmlToMarkdown(value);
            }
            replacements.set(matches[0], value);
        }
        processed = phpStrtr(processed, replacements);

        let processedLine: string | null = null;

        if (removeLine === false) {
            if (headingTemplate === true) {
                processed = processed.replace(ElasticMdService.LINE_BREAK, ' ');
            }
            processedLine = ContentHelper.cleanHeadingLine(processed);
        }

        return processedLine;
    }

    /**
     * Remove image tags with empty src: ![...]()
     */
    protected removeEmptyImages(md: string): string {
        return md.replace(ElasticMdService.EMPTY_IMAGE, '');
    }

    /**
     * Replace each match of a pattern by what an asynchronous callback makes of it, one after the other.
     */
    protected async replaceMatches(md: string, pattern: RegExp, callback: (matches: RegExpMatchArray) => Promise<string>): Promise<string> {
        let written = '';
        let position = 0;

        for (const matches of md.matchAll(pattern)) {
            const index = matches.index ?? 0;

            written += md.slice(position, index);
            written += await callback(matches);
            position = index + matches[0].length;
        }

        return `${written}${md.slice(position)}`;
    }

    /**
     * Replace @blfs/ file references by public CacheFile URLs.
     */
    protected async rewriteFileUrls(md: string, scheme: string, hostname: string): Promise<string> {
        return await this.replaceMatches(
            md,
            ElasticMdService.STORED_IMAGE,
            async (matches) => await this.buildImageMarkdown(matches, scheme, hostname),
        );
    }

    /**
     * Make internal links (non-external hrefs) absolute URLs.
     * Skips external URLs (http://, https://, //, #, mailto:, tel:).
     */
    protected async rewriteInternalLinks(md: string, scheme: string, hostname: string): Promise<string> {
        return await this.replaceMatches(
            md,
            ElasticMdService.LINK,
            async (matches) => await this.processInternalLink(matches, scheme, hostname),
        );
    }

    /**
     * Strip :::start:xxx and :::end delimiter lines from rendered markdown.
     */
    protected stripDelimiters(md: string): string {
        const lines = md.split('\n');
        const kept: string[] = [];

        for (const line of lines) {
            if (phpTrim(line).startsWith(':::') === false) {
                kept.push(line);
            }
        }

        return phpTrim(kept.join('\n'));
    }
}
