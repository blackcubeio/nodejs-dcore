/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PHP_ASCII_SPACE, PHP_SPACE, phpHtmlEntityDecode, phpStripTags, phpTrim } from '@blackcube/php-js-toolkit';

/**
 * Text conversions between HTML and markdown, title and heading cleanup (`Blackcube\Dcore\Helpers\ContentHelper`).
 *
 * The patterns are the ones of the PHP, written for JavaScript: the dot of a PHP pattern takes every character but
 * the line feed, its `\s` is the one of `@blackcube/php-js-toolkit`, its `$` also stands before a last line feed.
 */
export class ContentHelper {
    /**
     * Inline HTML tags supported by htmlToMarkdown. Drives containsKnownHtml.
     */
    protected static readonly KNOWN_HTML_TAGS = ['p', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'br', 'mark', 'code', 'del', 'ins'];

    /**
     * Post-strip pipeline used by cleanTitle. The HTML strip and entity decode run before this map (they must happen
     * first); these rules then drop markdown styling, control characters and collapse whitespace, in order.
     */
    protected static readonly CLEAN_TITLE_RULES: Array<[RegExp, string]> = [
        [/(==|\+\+)([^\n]+?)\1/gu, '$2'],
        [/\[([^\]]+)\]\([^)]+\)/g, '$1'],
        [/[`*_~#[\]>]+/gu, ''],
        [new RegExp('[\\x00-\\x1F\\x7F]', 'gu'), ' '],
        [new RegExp(`${PHP_SPACE}+`, 'gu'), ' '],
    ];

    /**
     * Symmetric HTML pairs <tag>content</tag> converted by htmlToMarkdown.
     * First: tag name. Second: replacement template where $1 is the inner content.
     */
    protected static readonly HTML_TO_MD_PAIRS: Array<[string, string]> = [
        ['p', '$1\n\n'],
        ['strong', '**$1**'],
        ['em', '*$1*'],
        ['u', '++$1++'],
        ['ins', '++$1++'],
        ['s', '~~$1~~'],
        ['del', '~~$1~~'],
        ['mark', '==$1=='],
        ['code', '`$1`'],
        ['li', '- $1\n'],
    ];

    /**
     * Post-processing applied at the end of htmlToMarkdown.
     */
    protected static readonly HTML_TO_MD_POSTPROCESS: Array<[RegExp, string]> = [
        [/\n{3,}/g, '\n\n'],
        [/[ \t]+\n/g, '\n'],
    ];

    /**
     * Markdown inline markers converted to HTML by markdownToHtml.
     * Order matters: multi-char markers (++, ~~, ==, **) must run before their single-char counterparts.
     */
    protected static readonly MD_INLINE_TO_HTML: Array<[RegExp, string]> = [
        [/\+\+([^\n]+?)\+\+/g, '<u>$1</u>'],
        [/~~([^\n]+?)~~/g, '<s>$1</s>'],
        [/==([^\n]+?)==/g, '<mark>$1</mark>'],
        [/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>'],
        [/`([^\n]+?)`/g, '<code>$1</code>'],
        [/\*([^\n]+?)\*/g, '<em>$1</em>'],
        [/\[([^\n]+?)\]\(([^\n]+?)\)/g, '<a href="$2" target="_blank">$1</a>'],
    ];

    /**
     * If `line` is a markdown heading (`# ...`, `## ...`, etc.), cleans its content via cleanTitle() while preserving
     * the leading `#` prefix. Otherwise returns `line` unchanged.
     */
    static cleanHeadingLine(line: string): string {
        const matches = new RegExp(`^(${PHP_ASCII_SPACE}*#+${PHP_ASCII_SPACE}+)([^\\n]*)\\n?$`).exec(line);
        let cleanedLine = line;

        if (matches !== null) {
            cleanedLine = `${matches[1]}${this.cleanTitle(matches[2])}`;
        }

        return cleanedLine;
    }

    /**
     * Cleans a string intended to be used as a title (heading, og:title, JSON-LD name, ...).
     *
     * Replaces every HTML tag with a single space (so adjacent inline tags don't collapse the surrounding words
     * together), decodes HTML entities, then runs CLEAN_TITLE_RULES to drop markdown styling, control characters and
     * collapse whitespace.
     *
     * Example: "ertyuy erty<br><em>ghfgh</em>" -> "ertyuy erty ghfgh"
     */
    static cleanTitle(html: string): string {
        let cleaned = html.replace(/<[^>]+>/g, ' ');

        cleaned = phpHtmlEntityDecode(cleaned);

        for (const [pattern, replacement] of this.CLEAN_TITLE_RULES) {
            cleaned = cleaned.replace(pattern, replacement);
        }

        return phpTrim(cleaned);
    }

    /**
     * Detects whether a string contains any of the inline HTML tags supported by htmlToMarkdown.
     */
    static containsKnownHtml(value: string): boolean {
        return new RegExp(`<(?:${this.KNOWN_HTML_TAGS.join('|')})\\b[^>]*>`, 'i').test(value);
    }

    /**
     * Converts a limited subset of HTML (rich text editor output) to markdown.
     *
     * Symmetric pairs come from HTML_TO_MD_PAIRS. Special cases (Quill artefacts, <br>, <a href="...">, list
     * wrappers) stay inline because they don't fit the simple <tag>content</tag> -> template shape.
     */
    static htmlToMarkdown(html: string): string {
        let md = html;

        md = md.replace(/<span class="ql-ui"[^>]*><\/span>/g, '');
        md = md.replace(
            new RegExp(`<ol>(${PHP_ASCII_SPACE}*<li${PHP_ASCII_SPACE}+data-list="(bullet|ordered)"[^>]*>[\\s\\S]*?)</ol>`, 'g'),
            (block: string, inner: string, type: string) => this.normalizeQuillListBlock([block, inner, type]),
        );

        for (const [tag, template] of this.HTML_TO_MD_PAIRS) {
            md = md.replace(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'), template);
        }

        md = md.replace(new RegExp(`<br${PHP_ASCII_SPACE}*/?>`, 'gi'), '  \n');
        md = md.replace(new RegExp(`<a${PHP_ASCII_SPACE}+href="([^"]*)"[^>]*>([\\s\\S]*?)</a>`, 'g'), '[$2]($1)');
        md = md.replace(/<\/?(?:ul|ol)>/g, '');

        md = phpStripTags(md);

        for (const [pattern, replacement] of this.HTML_TO_MD_POSTPROCESS) {
            md = md.replace(pattern, replacement);
        }

        return phpTrim(md);
    }

    /**
     * Converts a limited subset of markdown back to HTML. Inverse of htmlToMarkdown().
     */
    static markdownToHtml(markdown: string): string {
        const md = phpTrim(markdown);
        const lines = md.split('\n');

        const blocks: Array<{ type: string | null; lines: string[] }> = [];
        let currentBlock: string[] = [];
        let currentType: string | null = null;

        for (const line of lines) {
            const trimmed = phpTrim(line);

            if (trimmed === '') {
                if (currentBlock.length > 0) {
                    blocks.push({ type: currentType, lines: currentBlock });
                    currentBlock = [];
                    currentType = null;
                }
            } else {
                const lineType = trimmed.startsWith('- ') === true ? 'list' : 'text';

                if (currentType !== null && currentType !== lineType) {
                    blocks.push({ type: currentType, lines: currentBlock });
                    currentBlock = [];
                }

                currentType = lineType;
                currentBlock.push(trimmed);
            }
        }

        if (currentBlock.length > 0) {
            blocks.push({ type: currentType, lines: currentBlock });
        }

        let html = '';

        for (const block of blocks) {
            if (block.type === 'list') {
                let items = '';

                for (const line of block.lines) {
                    items += `<li>${line.slice(2)}</li>`;
                }

                html += `<ul>${items}</ul>`;
            } else {
                const content = block.lines.join(' ');

                html += `<p>${content}</p>`;
            }
        }

        for (const [pattern, replacement] of this.MD_INLINE_TO_HTML) {
            html = html.replace(pattern, replacement);
        }

        return html;
    }

    /**
     * A list block of Quill, `<ol>` whatever its kind, under the tag of its kind and without its `data-list`.
     *
     * @param matches the block, its inner HTML, the kind of its first item (`bullet` or `ordered`)
     */
    protected static normalizeQuillListBlock(matches: string[]): string {
        const tag = matches[2] === 'bullet' ? 'ul' : 'ol';
        const inner = matches[1].replace(/ data-list="[^"]*"/g, '');

        return `<${tag}>${inner}</${tag}>`;
    }
}
