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
 * The Entities of dcore (`Blackcube\Dcore\Entities`): the front-office records, publishable rows kept in the cache.
 * Each is registered under the name of its Model: a relation read from an Entity gives Entities.
 */
Registry.register(ModelKind.ENTITY, {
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
