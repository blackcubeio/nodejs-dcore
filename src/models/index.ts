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
 * The Models of dcore (`Blackcube\Dcore\Models`): the admin records, raw rows. Each is registered under its name: a
 * relation read from a Model gives Models.
 */
Registry.register(ModelKind.MODEL, {
    Host,
    Language,
    Parameter,
    Sitemap,
    Slug,
    Type,
});

export { Host, Language, Parameter, Sitemap, Slug, Type };
