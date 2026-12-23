/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { AbstractActiveRecord, ActiveQuery } from '@blackcube/active-record';
import type { ILinked } from '../interfaces/model.interfaces';
import type { IMixinArguments } from '../internal/mixin';
import type { BaseSlug } from '../models/base-slug';
import type { Link } from '../models/link';

/**
 * A class of records the mixin is applied to.
 */
type IRecordBase = abstract new (...values: IMixinArguments) => AbstractActiveRecord;

/**
 * What the mixin gives the instances of the class it is applied to.
 */
type ILinkedBase = abstract new (...values: IMixinArguments) => ILinked;

/**
 * Gives a record the link of its slug (`Blackcube\Dcore\Traits\LinkTrait`). Applied on the `BaseXxx` classes of the
 * elements.
 *
 *     export abstract class BaseContent extends WithLink(WithModelKind(AbstractHazeltreeElasticActiveRecord)) { … }
 *
 * As in the PHP, the record is asked whether it has a `getSlugQuery()` and a `getLanguageId()`: a record without
 * the first has no link, a record without the second has a link without `hrefLang`.
 */
export function WithLink<TBase extends IRecordBase>(Base: TBase): TBase & ILinkedBase {
    abstract class LinkedRecord extends Base implements ILinked {
        async getLink(): Promise<Link | null> {
            const slugQuery: unknown = Reflect.get(this, 'getSlugQuery');
            const languageId: unknown = Reflect.get(this, 'getLanguageId');
            let link: Link | null = null;

            if (typeof slugQuery === 'function') {
                const slug = await (Reflect.apply(slugQuery, this, []) as ActiveQuery<BaseSlug>).one();

                link = slug === null ? null : await slug.getLink();

                if (link !== null && typeof languageId === 'function') {
                    link = link.withAttribute('hrefLang', Reflect.apply(languageId, this, []));
                }
            }

            return link;
        }
    }

    return LinkedRecord as unknown as TBase & ILinkedBase;
}
