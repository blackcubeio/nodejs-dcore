/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ModelKind } from '../enums/model-kind.enums';
import { Registry } from '../registry';
import { Author } from './author';
import { ContentTranslationGroup } from './content-translation-group';
import { ElasticSchema } from './elastic-schema';
import { Host } from './host';
import { Language } from './language';
import { Parameter } from './parameter';
import { SchemaSchema } from './schema-schema';
import { Sitemap } from './sitemap';
import { Slug } from './slug';
import { TagTranslationGroup } from './tag-translation-group';
import { Type } from './type';
import { TypeElasticSchema } from './type-elastic-schema';
import { Xeo } from './xeo';
import { XeoBloc } from './xeo-bloc';

/**
 * The Models of dcore (`Blackcube\Dcore\Models`): the admin records, raw rows. Each is registered under its name: a
 * relation read from a Model gives Models.
 */
Registry.register(ModelKind.MODEL, {
    Author,
    ContentTranslationGroup,
    ElasticSchema,
    Host,
    Language,
    Parameter,
    SchemaSchema,
    Sitemap,
    Slug,
    TagTranslationGroup,
    Type,
    TypeElasticSchema,
    Xeo,
    XeoBloc,
});

export {
    Author,
    ContentTranslationGroup,
    ElasticSchema,
    Host,
    Language,
    Parameter,
    SchemaSchema,
    Sitemap,
    Slug,
    TagTranslationGroup,
    Type,
    TypeElasticSchema,
    Xeo,
    XeoBloc,
};
