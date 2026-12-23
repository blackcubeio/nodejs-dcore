/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ModelKind } from '../enums/model-kind.enums';
import { Registry } from '../registry';
import { Author } from './author';
import { Bloc } from './bloc';
import { Content } from './content';
import { ContentAuthor } from './content-author';
import { ContentBloc } from './content-bloc';
import { ContentTag } from './content-tag';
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
import { Tag } from './tag';
import { TagAuthor } from './tag-author';
import { TagBloc } from './tag-bloc';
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
    Bloc,
    Content,
    ContentAuthor,
    ContentBloc,
    ContentTag,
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
    Tag,
    TagAuthor,
    TagBloc,
    TagTranslationGroup,
    Type,
    TypeElasticSchema,
    Xeo,
    XeoBloc,
});

export {
    Author,
    Bloc,
    Content,
    ContentAuthor,
    ContentBloc,
    ContentTag,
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
    Tag,
    TagAuthor,
    TagBloc,
    TagTranslationGroup,
    Type,
    TypeElasticSchema,
    Xeo,
    XeoBloc,
};
