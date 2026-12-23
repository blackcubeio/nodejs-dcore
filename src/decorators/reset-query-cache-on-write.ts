/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    AfterDelete,
    AfterInsert,
    AfterUpdate,
    AfterUpsert,
    AttributeHandlerProvider,
    EventHandlers,
    type IEventHandler,
    type IEventHandlersDecorator,
} from '@blackcube/active-record';
import { ReusableDependency } from '../helpers/reusable-dependency';

/**
 * Resets the reusable cache dependencies after every write of the record
 * (`Blackcube\Dcore\Attributes\ResetQueryCacheOnWrite`).
 *
 * The per-table `ReusableDependency` (MAX(dateUpdate), see `QueryCache`) is read once for a request and reused;
 * without this reset, a cached Entity query read again AFTER a write in the SAME request keeps serving the result
 * of before the write.
 */
export class ResetQueryCacheOnWriteHandler extends AttributeHandlerProvider {
    getEventHandlers(): IEventHandler[] {
        return [
            this.handler(AfterInsert, () => this.afterWrite()),
            this.handler(AfterUpdate, () => this.afterWrite()),
            this.handler(AfterUpsert, () => this.afterWrite()),
            this.handler(AfterDelete, () => this.afterWrite()),
        ];
    }

    protected afterWrite(): void {
        ReusableDependency.resetReusableData();
    }
}

/**
 * Posed on every Model of dcore, next to the handlers of its dates:
 *
 *     @ResetQueryCacheOnWrite()
 *     class Content extends BaseContent { … }
 */
export function ResetQueryCacheOnWrite(): IEventHandlersDecorator {
    return EventHandlers(new ResetQueryCacheOnWriteHandler());
}
