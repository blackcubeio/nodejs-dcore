/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ContentHelper } from '../src/helpers/content-helper';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave (`php-content-helper.json`) for each method of its ContentHelper: each string of a corpus —
 * written by hand, then drawn from tokens with a fixed seed — with what the method makes of it.
 */
interface IMeasure {
    cleanTitle: Array<[string, string]>;
    cleanHeadingLine: Array<[string, string]>;
    containsKnownHtml: Array<[string, boolean]>;
    htmlToMarkdown: Array<[string, string]>;
    markdownToHtml: Array<[string, string]>;
}

/**
 * The ContentHelper of blackcube/dcore has no Cest: every method is measured against the PHP.
 */
describe('ContentHelper', () => {
    let measured: IMeasure;

    beforeAll(async () => {
        measured = await fixture<IMeasure>('php-content-helper.json');
    });

    it('cleans a title as the PHP does', () => {
        expect(measured.cleanTitle.length).toBeGreaterThan(1400);
        expect(measured.cleanTitle.map(([text]) => [text, ContentHelper.cleanTitle(text)])).toEqual(measured.cleanTitle);
    });

    it('cleans a heading line as the PHP does', () => {
        expect(measured.cleanHeadingLine.length).toBeGreaterThan(500);
        expect(measured.cleanHeadingLine.map(([text]) => [text, ContentHelper.cleanHeadingLine(text)])).toEqual(measured.cleanHeadingLine);
    });

    it('tells the HTML it knows as the PHP does', () => {
        expect(measured.containsKnownHtml.length).toBeGreaterThan(1700);
        expect(measured.containsKnownHtml.map(([text]) => [text, ContentHelper.containsKnownHtml(text)])).toEqual(measured.containsKnownHtml);
    });

    it('converts HTML to markdown as the PHP does', () => {
        expect(measured.htmlToMarkdown.length).toBeGreaterThan(1600);
        expect(measured.htmlToMarkdown.map(([text]) => [text, ContentHelper.htmlToMarkdown(text)])).toEqual(measured.htmlToMarkdown);
    });

    it('converts markdown to HTML as the PHP does', () => {
        expect(measured.markdownToHtml.length).toBeGreaterThan(1300);
        expect(measured.markdownToHtml.map(([text]) => [text, ContentHelper.markdownToHtml(text)])).toEqual(measured.markdownToHtml);
    });

    it('gives the example of the PHP', () => {
        expect(ContentHelper.cleanTitle('ertyuy erty<br><em>ghfgh</em>')).toBe('ertyuy erty ghfgh');
        expect(ContentHelper.cleanHeadingLine('## <b>T</b> &amp; x')).toBe('## T & x');
        expect(ContentHelper.htmlToMarkdown('<p>Hello <strong>World</strong></p>')).toBe('Hello **World**');
        expect(ContentHelper.markdownToHtml('Hello **World**')).toBe('<p>Hello <strong>World</strong></p>');
    });
});
