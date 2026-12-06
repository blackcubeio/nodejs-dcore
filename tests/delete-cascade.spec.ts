/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import type { AbstractActiveRecord, ElasticSchema } from '@blackcube/active-record';
import { SortDirection } from '@blackcube/query';
import {
    Bloc,
    Content,
    ContentBloc,
    ContentTag,
    ContentTranslationGroup,
    Sitemap,
    Slug,
    Tag,
    TagBloc,
    TagTranslationGroup,
    Xeo,
} from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave for what is left around a tree of contents and a tree of tags: the names of the rows left, by
 * table, and the count of the rows of the pivots.
 */
interface IMeasuredState {
    contents: string[];
    contentSlugs: string[];
    contentXeos: string[];
    contentSitemaps: string[];
    contentGroups: string[];
    tags: string[];
    tagSlugs: string[];
    tagXeos: string[];
    tagSitemaps: string[];
    tagGroups: string[];
    blocs: string[];
    contentBlocs: number;
    tagBlocs: number;
    contentTags: number;
}

/**
 * What the PHP gave (`php-cascade.json`): the state before, then what `delete()` returned and the state after it for
 * a content, for a tag, and for a content whose instance was read before the tree changed; then an operation that
 * fails in the middle — the rows of the pivot before, the class raised, the rows after.
 */
interface IMeasure {
    initial: IMeasuredState;
    content: { returned: number; state: IMeasuredState };
    tag: { returned: number; state: IMeasuredState };
    sibling: { returned: number; state: IMeasuredState };
    failure: { before: Array<[number, number]>; raised: string; after: Array<[number, number]> };
}

/**
 * A record that has an id, of whatever class.
 */
type IRecord = AbstractActiveRecord & { getId(): number | null };

/**
 * A tree of contents or of tags, with what goes with it, by name.
 */
interface ITree<TRecord extends Content | Tag> {
    records: Record<string, TRecord>;
    slugs: Record<string, Slug>;
    groups: Record<string, IRecord>;
}

/**
 * `Models/DeleteCascadeCest` of blackcube/dcore, case for case, on a real database; then what the PHP measured
 * around a deleted content and a deleted tag, and an operation that fails in the middle.
 */
dbDescribe('DeleteCascadeCest', () => {
    useDcoreTables();

    const createSchema = async (): Promise<ElasticSchema> => await createElasticSchema(`test-schema-${randomUUID()}`, '{"type":"object"}');

    const createContent = async (name: string, parent: Content | null = null): Promise<Content> => {
        const content = new Content();

        content.setName(name);

        if (parent === null) {
            await content.save();
        } else {
            await content.saveInto(parent);
        }

        return content;
    };

    const createTag = async (name: string, parent: Tag | null = null): Promise<Tag> => {
        const tag = new Tag();

        tag.setName(name);

        if (parent === null) {
            await tag.save();
        } else {
            await tag.saveInto(parent);
        }

        return tag;
    };

    const createBloc = async (): Promise<Bloc> => {
        const schema = await createSchema();
        const bloc = new Bloc();

        properties(bloc).elasticSchemaId = schema.getId();
        await bloc.save();

        return bloc;
    };

    const createContentBloc = async (content: Content, bloc: Bloc, order = 1): Promise<void> => {
        const pivot = new ContentBloc();

        pivot.setContentId(content.getId() as number);
        pivot.setBlocId(bloc.getId() as number);
        pivot.setOrder(order);
        await pivot.save();
    };

    const createTagBloc = async (tag: Tag, bloc: Bloc, order = 1): Promise<void> => {
        const pivot = new TagBloc();

        pivot.setTagId(tag.getId() as number);
        pivot.setBlocId(bloc.getId() as number);
        pivot.setOrder(order);
        await pivot.save();
    };

    const createContentTag = async (content: Content, tag: Tag): Promise<void> => {
        const pivot = new ContentTag();

        pivot.setContentId(content.getId() as number);
        pivot.setTagId(tag.getId() as number);
        await pivot.save();
    };

    const createSlug = async (path: string): Promise<Slug> => {
        const slug = new Slug();

        slug.setPath(path);
        await slug.save();

        return slug;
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

    it('testDeleteContentCascadesContentBloc', async () => {
        const parent = await createContent('Parent');
        const content = await createContent('To Delete', parent);
        const content2 = await createContent('Keeps Bloc', parent);
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await createContentBloc(content, bloc);
        await createContentBloc(content2, bloc);

        const pivotExists = await ContentBloc.query().andWhere({ contentId: content.getId(), blocId }).one();

        expect(pivotExists).not.toBeNull();

        await content.delete();

        const pivotAfter = await ContentBloc.query().andWhere({ contentId: content.getId(), blocId }).one();

        expect(pivotAfter).toBeNull();

        const blocAfter = await Bloc.query().andWhere({ id: blocId }).one();

        expect(blocAfter).not.toBeNull();
    });

    it('testDeleteContentCascadesContentTag', async () => {
        const parent = await createContent('Parent');
        const content = await createContent('To Delete', parent);
        const tagParent = await createTag('Tag Parent');
        const tag = await createTag('Test Tag', tagParent);

        await createContentTag(content, tag);

        await content.delete();

        const pivotAfter = await ContentTag.query().andWhere({ contentId: content.getId(), tagId: tag.getId() }).one();

        expect(pivotAfter).toBeNull();

        const tagAfter = await Tag.query().andWhere({ id: tag.getId() }).one();

        expect(tagAfter).not.toBeNull();
    });

    it('testDeleteTagCascadesTagBloc', async () => {
        const tagParent = await createTag('Tag Parent');
        const tag = await createTag('To Delete', tagParent);
        const tag2 = await createTag('Keeps Bloc', tagParent);
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await createTagBloc(tag, bloc);
        await createTagBloc(tag2, bloc);

        await tag.delete();

        const pivotAfter = await TagBloc.query().andWhere({ tagId: tag.getId(), blocId }).one();

        expect(pivotAfter).toBeNull();

        const blocAfter = await Bloc.query().andWhere({ id: blocId }).one();

        expect(blocAfter).not.toBeNull();
    });

    it('testDeleteTagCascadesContentTag', async () => {
        const contentParent = await createContent('Content Parent');
        const content = await createContent('Test Content', contentParent);
        const tagParent = await createTag('Tag Parent');
        const tag = await createTag('To Delete', tagParent);

        await createContentTag(content, tag);

        await tag.delete();

        const pivotAfter = await ContentTag.query().andWhere({ contentId: content.getId(), tagId: tag.getId() }).one();

        expect(pivotAfter).toBeNull();

        const contentAfter = await Content.query().andWhere({ id: content.getId() }).one();

        expect(contentAfter).not.toBeNull();
    });

    it('testDeleteBlocCascadesPivots', async () => {
        const content = await createContent('Test Content');
        const tag = await createTag('Test Tag');
        const bloc = await createBloc();

        await createContentBloc(content, bloc);
        await createTagBloc(tag, bloc);

        await bloc.delete();

        expect(await ContentBloc.query().andWhere({ blocId: bloc.getId() }).one()).toBeNull();
        expect(await TagBloc.query().andWhere({ blocId: bloc.getId() }).one()).toBeNull();

        expect(await Content.query().andWhere({ id: content.getId() }).one()).not.toBeNull();
        expect(await Tag.query().andWhere({ id: tag.getId() }).one()).not.toBeNull();
    });

    it('testDeleteContentCascadesSlug', async () => {
        const slug = await createSlug(`/cascade-test-${randomUUID()}`);
        const slugId = slug.getId();
        const parent = await createContent('Parent');
        const content = new Content();

        content.setName('To Delete');
        content.setSlugId(slugId);
        await content.saveInto(parent);

        expect(content.getSlugId()).toBe(slugId);

        await content.delete();

        const slugAfter = await Slug.query().andWhere({ id: slugId }).one();

        expect(slugAfter).toBeNull();
    });

    it('testDeleteContentCascadesSeoAndSitemap', async () => {
        const slug = await createSlug(`/seo-test-${randomUUID()}`);
        const slugId = slug.getId();
        const seoId = (await createXeo(slug, 'Test SEO')).getId();
        const sitemapId = (await createSitemap(slug)).getId();
        const parent = await createContent('Parent');
        const content = new Content();

        content.setName('To Delete');
        content.setSlugId(slugId);
        await content.saveInto(parent);

        await content.delete();

        expect(await Slug.query().andWhere({ id: slugId }).one()).toBeNull();
        expect(await Xeo.query().andWhere({ id: seoId }).one()).toBeNull();
        expect(await Sitemap.query().andWhere({ id: sitemapId }).one()).toBeNull();
    });

    it('testDeleteContentCascadesOrphanedBloc', async () => {
        const parent = await createContent('Parent');
        const content = await createContent('To Delete', parent);
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await createContentBloc(content, bloc);

        await content.delete();

        expect(await Bloc.query().andWhere({ id: blocId }).one()).toBeNull();
    });

    it('testDeleteContentKeepsSharedBloc', async () => {
        const parent = await createContent('Parent');
        const content1 = await createContent('To Delete', parent);
        const content2 = await createContent('Keep', parent);
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await createContentBloc(content1, bloc);
        await createContentBloc(content2, bloc);

        await content1.delete();

        expect(await Bloc.query().andWhere({ id: blocId }).one()).not.toBeNull();
    });

    it('testDeleteContentCascadesOrphanedContentTranslationGroup', async () => {
        const translationGroup = new ContentTranslationGroup();

        await translationGroup.save();

        const groupId = translationGroup.getId();
        const parent = await createContent('Parent');
        const content = new Content();

        content.setName('To Delete');
        content.setTranslationGroupId(groupId);
        await content.saveInto(parent);

        await content.delete();

        expect(await ContentTranslationGroup.query().andWhere({ id: groupId }).one()).toBeNull();
    });

    it('testDeleteContentKeepsSharedContentTranslationGroup', async () => {
        const translationGroup = new ContentTranslationGroup();

        await translationGroup.save();

        const groupId = translationGroup.getId();
        const parent = await createContent('Parent');
        const content1 = new Content();

        content1.setName('To Delete FR');
        content1.setTranslationGroupId(groupId);
        await content1.saveInto(parent);

        const content2 = new Content();

        content2.setName('Keep EN');
        content2.setTranslationGroupId(groupId);
        await content2.saveInto(parent);

        await content1.delete();

        expect(await ContentTranslationGroup.query().andWhere({ id: groupId }).one()).not.toBeNull();
    });

    it('testDeleteTagCascadesSlugSeoSitemap', async () => {
        const slug = await createSlug(`/tag-cascade-${randomUUID()}`);
        const slugId = slug.getId();
        const seoId = (await createXeo(slug, 'Test SEO')).getId();
        const sitemapId = (await createSitemap(slug)).getId();
        const tagParent = await createTag('Tag Parent');
        const tag = new Tag();

        tag.setName('To Delete');
        tag.setSlugId(slugId);
        await tag.saveInto(tagParent);

        await tag.delete();

        expect(await Slug.query().andWhere({ id: slugId }).one()).toBeNull();
        expect(await Xeo.query().andWhere({ id: seoId }).one()).toBeNull();
        expect(await Sitemap.query().andWhere({ id: sitemapId }).one()).toBeNull();
    });

    it('testDeleteTagCascadesOrphanedBloc', async () => {
        const tagParent = await createTag('Tag Parent');
        const tag = await createTag('To Delete', tagParent);
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await createTagBloc(tag, bloc);

        await tag.delete();

        expect(await Bloc.query().andWhere({ id: blocId }).one()).toBeNull();
    });

    it('leaves around a deleted content and a deleted tag what the PHP leaves', async () => {
        const measured = await fixture<IMeasure>('php-cascade.json');

        const createSlugWithSeo = async (path: string): Promise<Slug> => {
            const slug = await createSlug(path);

            await createXeo(slug, `Xeo of ${path}`);
            await createSitemap(slug);

            return slug;
        };

        // The same tree for the contents and for the tags: `deleted` holds `child`, `sibling` is beside it. Each has
        // a slug with its xeo and its sitemap; `deleted` and `sibling` share a group, `child` is alone in its own.
        const build = async <TRecord extends Content | Tag>(create: () => TRecord, createGroup: () => IRecord, prefix: string): Promise<ITree<TRecord>> => {
            const createRecord = async (name: string, parent: TRecord | null, slug: Slug | null, group: IRecord | null, languageId = 'fr'): Promise<TRecord> => {
                const record = create();

                record.setName(name);
                record.setLanguageId(languageId);
                record.setSlugId(slug === null ? null : slug.getId());
                record.setTranslationGroupId(group === null ? null : group.getId());

                if (parent === null) {
                    await record.save();
                } else {
                    await record.saveInto(parent);
                }

                return record;
            };

            const groups = { shared: createGroup(), alone: createGroup() };

            await groups.shared.save();
            await groups.alone.save();

            const slugs = {
                deleted: await createSlugWithSeo(`/${prefix}-deleted`),
                child: await createSlugWithSeo(`/${prefix}-child`),
                sibling: await createSlugWithSeo(`/${prefix}-sibling`),
            };
            const parent = await createRecord(`${prefix} parent`, null, null, null);
            const deleted = await createRecord(`${prefix} deleted`, parent, slugs.deleted, groups.shared);
            const child = await createRecord(`${prefix} child`, deleted, slugs.child, groups.alone);
            const sibling = await createRecord(`${prefix} sibling`, parent, slugs.sibling, groups.shared, 'en');

            return { records: { parent, deleted, child, sibling }, slugs, groups };
        };

        const contents = await build<Content>(() => new Content(), () => new ContentTranslationGroup(), 'content');
        const tags = await build<Tag>(() => new Tag(), () => new TagTranslationGroup(), 'tag');
        const blocs: Record<string, Bloc> = {};

        for (const name of ['content own', 'content shared', 'content child', 'both trees', 'tag own', 'tag shared', 'tag child']) {
            blocs[name] = await createBloc();
        }

        await createContentBloc(contents.records.deleted, blocs['content own'], 1);
        await createContentBloc(contents.records.deleted, blocs['content shared'], 2);
        await createContentBloc(contents.records.deleted, blocs['both trees'], 3);
        await createContentBloc(contents.records.sibling, blocs['content shared'], 1);
        await createContentBloc(contents.records.child, blocs['content child'], 1);
        await createTagBloc(tags.records.deleted, blocs['tag own'], 1);
        await createTagBloc(tags.records.deleted, blocs['tag shared'], 2);
        await createTagBloc(tags.records.deleted, blocs['both trees'], 3);
        await createTagBloc(tags.records.sibling, blocs['tag shared'], 1);
        await createTagBloc(tags.records.child, blocs['tag child'], 1);
        await createContentTag(contents.records.deleted, tags.records.deleted);

        const living = async (read: (id: number | null) => Promise<unknown>, records: Record<string, IRecord>): Promise<string[]> => {
            const names: string[] = [];

            for (const [name, record] of Object.entries(records)) {
                if (await read(record.getId()) !== null) {
                    names.push(name);
                }
            }

            return names;
        };

        const state = async (): Promise<IMeasuredState> => {
            const blocIds = Object.values(blocs).map((bloc) => bloc.getId());

            return {
                contents: await living(async (id) => await Content.query().andWhere({ id }).one(), contents.records),
                contentSlugs: await living(async (id) => await Slug.query().andWhere({ id }).one(), contents.slugs),
                contentXeos: await living(async (slugId) => await Xeo.query().andWhere({ slugId }).one(), contents.slugs),
                contentSitemaps: await living(async (slugId) => await Sitemap.query().andWhere({ slugId }).one(), contents.slugs),
                contentGroups: await living(async (id) => await ContentTranslationGroup.query().andWhere({ id }).one(), contents.groups),
                tags: await living(async (id) => await Tag.query().andWhere({ id }).one(), tags.records),
                tagSlugs: await living(async (id) => await Slug.query().andWhere({ id }).one(), tags.slugs),
                tagXeos: await living(async (slugId) => await Xeo.query().andWhere({ slugId }).one(), tags.slugs),
                tagSitemaps: await living(async (slugId) => await Sitemap.query().andWhere({ slugId }).one(), tags.slugs),
                tagGroups: await living(async (id) => await TagTranslationGroup.query().andWhere({ id }).one(), tags.groups),
                blocs: await living(async (id) => await Bloc.query().andWhere({ id }).one(), blocs),
                contentBlocs: Number(await ContentBloc.query().andWhere({ blocId: blocIds }).count()),
                tagBlocs: Number(await TagBloc.query().andWhere({ blocId: blocIds }).count()),
                contentTags: Number(await ContentTag.query().andWhere({ tagId: tags.records.deleted.getId() }).count()),
            };
        };

        expect(await state()).toEqual(measured.initial);
        expect({ returned: await contents.records.deleted.delete(), state: await state() }).toEqual(measured.content);
        expect({ returned: await tags.records.deleted.delete(), state: await state() }).toEqual(measured.tag);
        // The instance of `sibling` was read before the tree changed around it.
        expect({ returned: await contents.records.sibling.delete(), state: await state() }).toEqual(measured.sibling);
    });

    it('leaves the rows as they were when an operation fails in the middle, as the PHP', async () => {
        const measured = (await fixture<IMeasure>('php-cascade.json')).failure;
        const holder = new Content();

        holder.setName('Holder');
        holder.setLanguageId('fr');
        await holder.save();

        const held = [await createBloc(), await createBloc()];

        await holder.attachBloc(held[0]);
        await holder.attachBloc(held[1]);

        const gone = await createBloc();
        const goneId = gone.getId();

        await gone.delete();

        const rows = async (): Promise<Array<[number, number]>> => {
            const ids = [held[0].getId(), held[1].getId(), goneId];
            const pivots = await ContentBloc.query().andWhere({ contentId: holder.getId() }).orderBy({ order: SortDirection.ASC }).all();

            return pivots.map((pivot) => [ids.indexOf(pivot.getBlocId()), pivot.getOrder()]);
        };

        const before = await rows();
        let raised: unknown = null;

        // The two rows are shifted, then the base refuses the row of the pivot: its bloc is gone.
        try {
            await holder.attachBloc(gone, 1);
        } catch (error: unknown) {
            raised = error;
        }

        expect(measured.raised).toBe('Yiisoft\\Db\\Exception\\IntegrityException');
        expect(raised).toBeInstanceOf(Error);
        expect({ before, after: await rows() }).toEqual({ before: measured.before, after: measured.after });
    });
});
