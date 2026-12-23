/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The token of a page of a paginator (`Yiisoft\Data\Paginator\PageToken`): its value, and whether it leads to the
 * previous page or to the next one.
 */
export class PageToken {
    protected constructor(
        readonly value: string,
        readonly isPrevious: boolean,
    ) {
    }

    static next(value: string): PageToken {
        return new this(value, false);
    }

    static previous(value: string): PageToken {
        return new this(value, true);
    }
}
