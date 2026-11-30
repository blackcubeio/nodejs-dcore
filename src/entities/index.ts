/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ModelKind } from '../enums/model-kind.enums';
import { Registry } from '../registry';
import { Host } from './host';
import { Language } from './language';
import { Parameter } from './parameter';
import { Sitemap } from './sitemap';
import { Slug } from './slug';
import { Type } from './type';

/**
 * The Entities of dcore (`Blackcube\Dcore\Entities`): the front-office records, publishable rows kept in the cache.
 * Each is registered under the name of its Model: a relation read from an Entity gives Entities.
 */
Registry.register(ModelKind.ENTITY, {
    Host,
    Language,
    Parameter,
    Sitemap,
    Slug,
    Type,
});

export { Host, Language, Parameter, Sitemap, Slug, Type };
