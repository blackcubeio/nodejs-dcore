/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IHandlerData, IHandlerDataLoader } from '../interfaces/handler-descriptor.interfaces';

/**
 * Describes how to handle a given path: handler class + mode + lazy data
 * (`Blackcube\Dcore\Services\HandlerDescriptor`). Built by HandlerDescriptorFactory.
 */
export class HandlerDescriptor {
    protected data: IHandlerData = [];

    protected dataLoaded = false;

    constructor(
        protected readonly handlerClass: string,
        protected readonly mode: string,
        protected readonly method: string | null = null,
        protected readonly expects: string[] = [],
        protected readonly dataLoader: IHandlerDataLoader | null = null,
        protected readonly noLanguage = false,
    ) {
    }

    getClass(): string {
        return this.handlerClass;
    }

    /**
     * Lazy-loaded data for the handler: typed values ready to be given to it. They are built once.
     */
    async getData(): Promise<IHandlerData> {
        if (this.dataLoaded === false) {
            this.data = this.dataLoader !== null ? await this.dataLoader() : [];
            this.dataLoaded = true;
        }

        return this.data;
    }

    getExpects(): string[] {
        return this.expects;
    }

    getMethod(): string | null {
        return this.method;
    }

    getMode(): string {
        return this.mode;
    }

    /**
     * Whether the Type of the element asks that its language is not forced on the request.
     */
    isNoLanguage(): boolean {
        return this.noLanguage;
    }
}
