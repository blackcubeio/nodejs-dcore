/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { ElasticSchema } from '@blackcube/active-record';
import { Bloc, Content, ContentBloc, ContentTag, Host, Language, Sitemap, Slug, Tag, TagBloc, Type, Xeo } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, properties } from './support/elastic-helper';

/**
 * The languages written so far: each takes a number behind its id, as the static counter of the Cest gives it.
 */
let languageCounter = 0;

/**
 * `Models/RelationsCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('RelationsCest', () => {
    useDcoreTables();

    const createHost = async (name = 'test-host'): Promise<Host> => {
        const host = new Host();

        host.setName(`${name}-${randomUUID()}`);
        await host.save();

        return host;
    };

    const createSlug = async (path: string, host: Host | null = null): Promise<Slug> => {
        const slug = new Slug();

        slug.setPath(`${path}-${randomUUID()}`);

        if (host !== null) {
            slug.setHostId(host.getId() as number);
        }

        await slug.save();

        return slug;
    };

    const createType = async (name = 'test-type'): Promise<Type> => {
        const type = new Type();

        type.setName(`${name}-${randomUUID()}`);
        await type.save();

        return type;
    };

    const createLanguage = async (id = 'fr'): Promise<Language> => {
        const language = new Language();

        languageCounter += 1;
        language.setId(`${id}${languageCounter}`);
        language.setName('Test Language');
        await language.save();

        return language;
    };

    const createSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-schema-${randomUUID()}`, '{"type":"object"}');

    const createContent = async (slug: Slug | null = null, type: Type | null = null, language: Language | null = null): Promise<Content> => {
        const content = new Content();

        content.setName(`Test Content ${randomUUID()}`);

        if (slug !== null) {
            content.setSlugId(slug.getId());
        }

        if (type !== null) {
            content.setTypeId(type.getId());
        }

        if (language !== null) {
            content.setLanguageId(language.getId());
        }

        await content.save();

        return content;
    };

    const createTag = async (slug: Slug | null = null, type: Type | null = null): Promise<Tag> => {
        const tag = new Tag();

        tag.setName(`Test Tag ${randomUUID()}`);

        if (slug !== null) {
            tag.setSlugId(slug.getId());
        }

        if (type !== null) {
            tag.setTypeId(type.getId());
        }

        await tag.save();

        return tag;
    };

    const createBloc = async (schema: ElasticSchema | null = null): Promise<Bloc> => {
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = (schema ?? await createSchema()).getId();
        await bloc.save();

        return bloc;
    };

    const createContentBloc = async (content: Content, bloc: Bloc, order: number): Promise<ContentBloc> => {
        const pivot = new ContentBloc();

        pivot.setContentId(content.getId() as number);
        pivot.setBlocId(bloc.getId() as number);
        pivot.setOrder(order);
        await pivot.save();

        return pivot;
    };

    const createTagBloc = async (tag: Tag, bloc: Bloc, order: number): Promise<TagBloc> => {
        const pivot = new TagBloc();

        pivot.setTagId(tag.getId() as number);
        pivot.setBlocId(bloc.getId() as number);
        pivot.setOrder(order);
        await pivot.save();

        return pivot;
    };

    const createContentTag = async (content: Content, tag: Tag): Promise<ContentTag> => {
        const pivot = new ContentTag();

        pivot.setContentId(content.getId() as number);
        pivot.setTagId(tag.getId() as number);
        await pivot.save();

        return pivot;
    };

    const createXeo = async (slug: Slug, title: string): Promise<Xeo> => {
        const xeo = new Xeo();

        xeo.setSlugId(slug.getId() as number);
        xeo.setTitle(title);
        await xeo.save();

        return xeo;
    };

    const createSitemap = async (slug: Slug): Promise<Sitemap> => {
        const sitemap = new Sitemap();

        sitemap.setSlugId(slug.getId() as number);
        await sitemap.save();

        return sitemap;
    };

    const oneContent = async (content: Content): Promise<Content> => await Content.query().andWhere({ id: content.getId() }).one() as Content;

    const oneTag = async (tag: Tag): Promise<Tag> => await Tag.query().andWhere({ id: tag.getId() }).one() as Tag;

    const oneBloc = async (bloc: Bloc): Promise<Bloc> => await Bloc.query().andWhere({ id: bloc.getId() }).one() as Bloc;

    const oneSlug = async (slug: Slug): Promise<Slug> => await Slug.query().andWhere({ id: slug.getId() }).one() as Slug;

    const ids = (records: unknown[]): Array<number | null> => records.map((record) => (record as Bloc).getId());

    it('testHasOneSlugHost', async () => {
        const host = await createHost('relation-host');
        const slug = await createSlug('/test-path', host);
        const loadedSlug = await oneSlug(slug);
        const relatedHost = await loadedSlug.getHostQuery().one();

        expect(relatedHost).toBeInstanceOf(Host);
        expect((relatedHost as Host).getId()).toBe(host.getId());
        expect((relatedHost as Host).getName()).toBe(host.getName());
    });

    it('testHasOneContentSlug', async () => {
        const slug = await createSlug('/content-path');
        const content = await createContent(slug);
        const loadedContent = await oneContent(content);
        const relatedSlug = await loadedContent.getSlugQuery().one();

        expect(relatedSlug).toBeInstanceOf(Slug);
        expect((relatedSlug as Slug).getId()).toBe(slug.getId());
    });

    it('testHasOneContentType', async () => {
        const type = await createType('content-type');
        const content = await createContent(null, type);
        const loadedContent = await oneContent(content);
        const relatedType = await loadedContent.getTypeQuery().one();

        expect(relatedType).toBeInstanceOf(Type);
        expect((relatedType as Type).getId()).toBe(type.getId());
    });

    it('testHasOneContentLanguage', async () => {
        const language = await createLanguage('en');
        const content = await createContent(null, null, language);
        const loadedContent = await oneContent(content);
        const relatedLanguage = await loadedContent.getLanguageQuery().one();

        expect(relatedLanguage).toBeInstanceOf(Language);
        expect((relatedLanguage as Language).getId()).toBe(language.getId());
    });

    it('testHasOneTagSlug', async () => {
        const slug = await createSlug('/tag-path');
        const tag = await createTag(slug);
        const loadedTag = await oneTag(tag);
        const relatedSlug = await loadedTag.getSlugQuery().one();

        expect(relatedSlug).toBeInstanceOf(Slug);
        expect((relatedSlug as Slug).getId()).toBe(slug.getId());
    });

    it('testHasOneTagType', async () => {
        const type = await createType('tag-type');
        const tag = await createTag(null, type);
        const loadedTag = await oneTag(tag);
        const relatedType = await loadedTag.getTypeQuery().one();

        expect(relatedType).toBeInstanceOf(Type);
        expect((relatedType as Type).getId()).toBe(type.getId());
    });

    it('testHasOneBlocElasticSchema', async () => {
        const schema = await createSchema();
        const bloc = await createBloc(schema);
        const loadedBloc = await oneBloc(bloc);
        const relatedSchema = await loadedBloc.getElasticSchemaQuery().one();

        expect(relatedSchema).toBeInstanceOf(ElasticSchema);
        expect((relatedSchema as ElasticSchema).getId()).toBe(schema.getId());
    });

    it('testHasOneXeoSlug', async () => {
        const slug = await createSlug('/xeo-path');
        const xeo = await createXeo(slug, 'XEO Title');
        const loadedXeo = await Xeo.query().andWhere({ id: xeo.getId() }).one() as Xeo;
        const relatedSlug = await loadedXeo.getSlugQuery().one();

        expect(relatedSlug).toBeInstanceOf(Slug);
        expect((relatedSlug as Slug).getId()).toBe(slug.getId());
    });

    it('testHasOneSitemapSlug', async () => {
        const slug = await createSlug('/sitemap-path');
        const sitemap = await createSitemap(slug);
        const loadedSitemap = await Sitemap.query().andWhere({ id: sitemap.getId() }).one() as Sitemap;
        const relatedSlug = await loadedSitemap.getSlugQuery().one();

        expect(relatedSlug).toBeInstanceOf(Slug);
        expect((relatedSlug as Slug).getId()).toBe(slug.getId());
    });

    it('testHasOneInverseSlugXeo', async () => {
        const slug = await createSlug('/inverse-xeo');
        const xeo = await createXeo(slug, 'Inverse XEO');
        const loadedSlug = await oneSlug(slug);
        const relatedXeo = await loadedSlug.getXeoQuery().one();

        expect(relatedXeo).toBeInstanceOf(Xeo);
        expect((relatedXeo as Xeo).getId()).toBe(xeo.getId());
    });

    it('testHasOneInverseSlugSitemap', async () => {
        const slug = await createSlug('/inverse-sitemap');
        const sitemap = await createSitemap(slug);
        const loadedSlug = await oneSlug(slug);
        const relatedSitemap = await loadedSlug.getSitemapQuery().one();

        expect(relatedSitemap).toBeInstanceOf(Sitemap);
        expect((relatedSitemap as Sitemap).getId()).toBe(sitemap.getId());
    });

    it('testHasOneInverseSlugContent', async () => {
        const slug = await createSlug('/inverse-content');
        const content = await createContent(slug);
        const loadedSlug = await oneSlug(slug);
        const relatedContent = await loadedSlug.getContentQuery().one();

        expect(relatedContent).toBeInstanceOf(Content);
        expect((relatedContent as Content).getId()).toBe(content.getId());
    });

    it('testHasOneInverseSlugTag', async () => {
        const slug = await createSlug('/inverse-tag');
        const tag = await createTag(slug);
        const loadedSlug = await oneSlug(slug);
        const relatedTag = await loadedSlug.getTagQuery().one();

        expect(relatedTag).toBeInstanceOf(Tag);
        expect((relatedTag as Tag).getId()).toBe(tag.getId());
    });

    it('testHasManyContentBlocs', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await createContentBloc(content, bloc1, 3);
        await createContentBloc(content, bloc2, 1);
        await createContentBloc(content, bloc3, 2);

        const loadedContent = await oneContent(content);
        const blocs = await loadedContent.getBlocsQuery().all();

        expect(blocs).toHaveLength(3);
        expect(blocs[0]).toBeInstanceOf(Bloc);
        expect(ids(blocs)).toEqual([bloc2.getId(), bloc3.getId(), bloc1.getId()]);
    });

    it('testHasManyContentTags', async () => {
        const content = await createContent();
        const tag1 = await createTag();
        const tag2 = await createTag();

        await createContentTag(content, tag1);
        await createContentTag(content, tag2);

        const loadedContent = await oneContent(content);
        const tags = await loadedContent.getTagsQuery().all();

        expect(tags).toHaveLength(2);
        expect(tags[0]).toBeInstanceOf(Tag);
    });

    it('testHasManyTagBlocs', async () => {
        const tag = await createTag();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();

        await createTagBloc(tag, bloc1, 2);
        await createTagBloc(tag, bloc2, 1);

        const loadedTag = await oneTag(tag);
        const blocs = await loadedTag.getBlocsQuery().all();

        expect(blocs).toHaveLength(2);
        expect(ids(blocs)).toEqual([bloc2.getId(), bloc1.getId()]);
    });

    it('testHasManyTagContents', async () => {
        const tag = await createTag();
        const content1 = await createContent();
        const content2 = await createContent();

        await createContentTag(content1, tag);
        await createContentTag(content2, tag);

        const loadedTag = await oneTag(tag);
        const contents = await loadedTag.getContentsQuery().all();

        expect(contents).toHaveLength(2);
        expect(contents[0]).toBeInstanceOf(Content);
    });

    it('testHasManyBlocContents', async () => {
        const bloc = await createBloc();
        const content1 = await createContent();
        const content2 = await createContent();

        await createContentBloc(content1, bloc, 1);
        await createContentBloc(content2, bloc, 2);

        const loadedBloc = await oneBloc(bloc);
        const contents = await loadedBloc.getContentsQuery().all();

        expect(contents).toHaveLength(2);
        expect(contents[0]).toBeInstanceOf(Content);
    });

    it('testHasManyBlocTags', async () => {
        const bloc = await createBloc();
        const tag1 = await createTag();
        const tag2 = await createTag();

        await createTagBloc(tag1, bloc, 1);
        await createTagBloc(tag2, bloc, 2);

        const loadedBloc = await oneBloc(bloc);
        const tags = await loadedBloc.getTagsQuery().all();

        expect(tags).toHaveLength(2);
        expect(tags[0]).toBeInstanceOf(Tag);
    });

    it('testPolymorphicSlugElementContent', async () => {
        const slug = await createSlug('/element-content');
        const content = await createContent(slug);
        const loadedSlug = await oneSlug(slug);
        const element = await loadedSlug.getElement();

        expect(element).toBeInstanceOf(Content);
        expect((element as Content).getId()).toBe(content.getId());
    });

    it('testPolymorphicSlugElementTag', async () => {
        const slug = await createSlug('/element-tag');
        const tag = await createTag(slug);
        const loadedSlug = await oneSlug(slug);
        const element = await loadedSlug.getElement();

        expect(element).toBeInstanceOf(Tag);
        expect((element as Tag).getId()).toBe(tag.getId());
    });

    it('testPolymorphicSlugElementOrphan', async () => {
        const slug = await createSlug('/orphan');
        const loadedSlug = await oneSlug(slug);
        const element = await loadedSlug.getElement();

        expect(element).toBeNull();
    });

    it('testPivotContentBlocRelations', async () => {
        const content = await createContent();
        const bloc = await createBloc();

        await createContentBloc(content, bloc, 1);

        const loadedPivot = await ContentBloc.query().andWhere({ contentId: content.getId(), blocId: bloc.getId() }).one() as ContentBloc;
        const relatedContent = await loadedPivot.getContentQuery().one();
        const relatedBloc = await loadedPivot.getBlocQuery().one();

        expect(relatedContent).toBeInstanceOf(Content);
        expect(relatedBloc).toBeInstanceOf(Bloc);
        expect((relatedContent as Content).getId()).toBe(content.getId());
        expect((relatedBloc as Bloc).getId()).toBe(bloc.getId());
    });

    it('testPivotTagBlocRelations', async () => {
        const tag = await createTag();
        const bloc = await createBloc();

        await createTagBloc(tag, bloc, 1);

        const loadedPivot = await TagBloc.query().andWhere({ tagId: tag.getId(), blocId: bloc.getId() }).one() as TagBloc;
        const relatedTag = await loadedPivot.getTagQuery().one();
        const relatedBloc = await loadedPivot.getBlocQuery().one();

        expect(relatedTag).toBeInstanceOf(Tag);
        expect(relatedBloc).toBeInstanceOf(Bloc);
    });

    it('testPivotContentTagRelations', async () => {
        const content = await createContent();
        const tag = await createTag();

        await createContentTag(content, tag);

        const loadedPivot = await ContentTag.query().andWhere({ contentId: content.getId(), tagId: tag.getId() }).one() as ContentTag;
        const relatedContent = await loadedPivot.getContentQuery().one();
        const relatedTag = await loadedPivot.getTagQuery().one();

        expect(relatedContent).toBeInstanceOf(Content);
        expect(relatedTag).toBeInstanceOf(Tag);
    });

    it('testEmptyHasOneRelation', async () => {
        const content = await createContent();
        const loadedContent = await oneContent(content);
        const slug = await loadedContent.getSlugQuery().one();

        expect(slug).toBeNull();
    });

    it('testEmptyHasManyRelation', async () => {
        const content = await createContent();
        const loadedContent = await oneContent(content);
        const blocs = await loadedContent.getBlocsQuery().all();

        expect(Array.isArray(blocs)).toBe(true);
        expect(blocs).toHaveLength(0);
    });

    it('testEagerLoadingHasOne', async () => {
        const slug = await createSlug('/eager-one');
        const content = await createContent(slug);
        const loadedContent = await Content.query().with('slug').andWhere({ id: content.getId() }).one() as Content;

        expect(await loadedContent.relation('slug')).toBeInstanceOf(Slug);
    });

    it('testEagerLoadingHasMany', async () => {
        const content = await createContent();
        const bloc = await createBloc();

        await createContentBloc(content, bloc, 1);

        const loadedContent = await Content.query().with('blocs').andWhere({ id: content.getId() }).one() as Content;
        const blocs = await loadedContent.relation('blocs');

        expect(Array.isArray(blocs)).toBe(true);
        expect(blocs).toHaveLength(1);
    });

    it('testEagerLoadingMultiple', async () => {
        const slug = await createSlug('/eager-multi');
        const type = await createType('eager-type');
        const content = await createContent(slug, type);
        const loadedContent = await Content.query().with('slug', 'type').andWhere({ id: content.getId() }).one() as Content;

        expect(await loadedContent.relation('slug')).toBeInstanceOf(Slug);
        expect(await loadedContent.relation('type')).toBeInstanceOf(Type);
    });
});
