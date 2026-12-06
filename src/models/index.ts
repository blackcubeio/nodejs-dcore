/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ModelKind } from '../enums/model-kind.enums';
import { Registry } from '../registry';
import { Author } from './author';
import { Bloc } from './bloc';
import { ContentTranslationGroup } from './content-translation-group';
import { ElasticSchema } from './elastic-schema';
import { GlobalXeo } from './global-xeo';
import { Host } from './host';
import { Language } from './language';
import { LlmMenu } from './llm-menu';
import { Menu } from './menu';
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
    Bloc,
    ContentTranslationGroup,
    ElasticSchema,
    GlobalXeo,
    Host,
    Language,
    LlmMenu,
    Menu,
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
    Bloc,
    ContentTranslationGroup,
    ElasticSchema,
    GlobalXeo,
    Host,
    Language,
    LlmMenu,
    Menu,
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
