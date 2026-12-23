/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IActiveRecordConstructor, IScopableQuery, IScope, IScopeParameters } from '@blackcube/active-record';

/**
 * Filter by languageId (`Blackcube\Dcore\Models\Scopes\LanguageScope`).
 *
 * Skips silently if the model has no `languageId` property, or without a value.
 */
export class LanguageScope implements IScope {
    static name(): string {
        return 'language';
    }

    process(query: IScopableQuery, modelClass: IActiveRecordConstructor, parameters: IScopeParameters | null = null): void {
        const languageId = parameters?.value('languageId') ?? null;

        if ('languageId' in new modelClass() && languageId !== null) {
            query.andWhere({ languageId });
        }
    }
}
