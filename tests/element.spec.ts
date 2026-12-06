/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Element } from '../src/helpers/element';

/**
 * `Unit/ElementCest` of blackcube/dcore, case for case: the routes, read and written, without a database.
 */
describe('ElementCest', () => {
    it('createFromRouteParsesContent', () => {
        const result = Element.createFromRoute('dcore-c-12');

        expect(result).toBeInstanceOf(Element);
        expect(result?.getType()).toBe('content');
        expect(result?.getId()).toBe(12);
        expect(result?.toRoute()).toBe('dcore-c-12');
    });

    it('createFromRouteParsesTag', () => {
        const result = Element.createFromRoute('dcore-t-5');

        expect(result).toBeInstanceOf(Element);
        expect(result?.getType()).toBe('tag');
        expect(result?.getId()).toBe(5);
        expect(result?.toRoute()).toBe('dcore-t-5');
    });

    it('createFromRouteReturnsNullForInvalid', () => {
        expect(Element.createFromRoute('invalid')).toBeNull();
        expect(Element.createFromRoute('dcore-x-12')).toBeNull();
        expect(Element.createFromRoute('dcore-c-')).toBeNull();
        expect(Element.createFromRoute('dcore-c-abc')).toBeNull();
        expect(Element.createFromRoute('c-12')).toBeNull();
        expect(Element.createFromRoute('')).toBeNull();
    });

    it('createFromRouteHandlesLargeIds', () => {
        const result = Element.createFromRoute('dcore-c-999999999');

        expect(result).not.toBeNull();
        expect(result?.getType()).toBe('content');
        expect(result?.getId()).toBe(999999999);
    });

    it('createFromRouteHandlesIdOne', () => {
        const result = Element.createFromRoute('dcore-t-1');

        expect(result).not.toBeNull();
        expect(result?.getType()).toBe('tag');
        expect(result?.getId()).toBe(1);
    });

    it('toRouteRoundTrip', () => {
        const element = Element.createFromRoute('dcore-c-42') as Element;

        expect(element).not.toBeNull();
        expect(element.toRoute()).toBe('dcore-c-42');

        const reloaded = Element.createFromRoute(element.toRoute()) as Element;

        expect(reloaded.getType()).toBe(element.getType());
        expect(reloaded.getId()).toBe(element.getId());
    });
});
