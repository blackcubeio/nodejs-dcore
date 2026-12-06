/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { SortDirection } from '@blackcube/query';
import { Content, ContentTag, Tag } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave after a gesture: the indexes of the tags attached, the count, whether each tag is attached, and
 * the indexes of the tags that are left.
 */
interface IMeasuredState {
    tags: number[];
    tagCount: number;
    hasTag: boolean[];
    livingTags: number[];
}

/**
 * A gesture the PHP played: the method of the content, the indexes of the tags it takes — one for `attachTag` and
 * `detachTag`, a list for `syncTags` — and the state after it.
 */
interface IMeasuredGesture {
    method: 'attachTag' | 'detachTag' | 'syncTags';
    targets: number[];
    state: IMeasuredState;
}

/**
 * What the PHP gave (`php-tags.json`) for a list of gestures on the tags of a content.
 */
interface IMeasure {
    initial: IMeasuredState;
    gestures: IMeasuredGesture[];
}

/**
 * `Models/TagManagementCest` of blackcube/dcore, case for case, on a real database; then the gestures the PHP
 * measured, played again.
 */
dbDescribe('TagManagementCest', () => {
    useDcoreTables();

    const createContent = async (): Promise<Content> => {
        const content = new Content();

        content.setName(`Test Content ${randomUUID()}`);
        await content.save();

        return content;
    };

    const createTag = async (): Promise<Tag> => {
        const tag = new Tag();

        tag.setName(`Test Tag ${randomUUID()}`);
        await tag.save();

        return tag;
    };

    it('testAttachTag', async () => {
        const content = await createContent();
        const tag = await createTag();

        await content.attachTag(tag);

        const pivot = await ContentTag.query().andWhere({ contentId: content.getId(), tagId: tag.getId() }).one();

        expect(pivot).not.toBeNull();
    });

    it('testAttachTagAlreadyAttached', async () => {
        const content = await createContent();
        const tag = await createTag();

        await content.attachTag(tag);
        await content.attachTag(tag);

        const pivots = await ContentTag.query().andWhere({ contentId: content.getId() }).all();

        expect(pivots).toHaveLength(1);
    });

    it('testAttachMultipleTags', async () => {
        const content = await createContent();
        const tag1 = await createTag();
        const tag2 = await createTag();
        const tag3 = await createTag();

        await content.attachTag(tag1);
        await content.attachTag(tag2);
        await content.attachTag(tag3);

        const pivots = await ContentTag.query().andWhere({ contentId: content.getId() }).all();

        expect(pivots).toHaveLength(3);
    });

    it('testDetachTag', async () => {
        const content = await createContent();
        const tag = await createTag();
        const tagId = tag.getId();

        await content.attachTag(tag);
        await content.detachTag(tag);

        const pivot = await ContentTag.query().andWhere({ contentId: content.getId(), tagId }).one();

        expect(pivot).toBeNull();

        const tagAfter = await Tag.query().andWhere({ id: tagId }).one();

        expect(tagAfter).not.toBeNull();
    });

    it('testDetachTagNotAttached', async () => {
        const content = await createContent();
        const tag = await createTag();

        await expect(content.detachTag(tag)).resolves.toBeUndefined();
    });

    it('testHasTag', async () => {
        const content = await createContent();
        const tag = await createTag();

        expect(await content.hasTag(tag)).toBe(false);

        await content.attachTag(tag);

        expect(await content.hasTag(tag)).toBe(true);
    });

    it('testHasTagAfterDetach', async () => {
        const content = await createContent();
        const tag = await createTag();

        await content.attachTag(tag);
        expect(await content.hasTag(tag)).toBe(true);

        await content.detachTag(tag);
        expect(await content.hasTag(tag)).toBe(false);
    });

    it('testSyncTagsAttachNew', async () => {
        const content = await createContent();
        const tag1 = await createTag();
        const tag2 = await createTag();

        await content.syncTags([tag1, tag2]);

        expect(await content.hasTag(tag1)).toBe(true);
        expect(await content.hasTag(tag2)).toBe(true);
        expect(await content.getTagCount()).toBe(2);
    });

    it('testSyncTagsDetachRemoved', async () => {
        const content = await createContent();
        const tag1 = await createTag();
        const tag2 = await createTag();
        const tag3 = await createTag();

        await content.attachTag(tag1);
        await content.attachTag(tag2);
        await content.attachTag(tag3);

        await content.syncTags([tag2]);

        expect(await content.hasTag(tag1)).toBe(false);
        expect(await content.hasTag(tag2)).toBe(true);
        expect(await content.hasTag(tag3)).toBe(false);
        expect(await content.getTagCount()).toBe(1);
    });

    it('testSyncTagsMixed', async () => {
        const content = await createContent();
        const tag1 = await createTag();
        const tag2 = await createTag();
        const tag3 = await createTag();
        const tag4 = await createTag();

        await content.attachTag(tag1);
        await content.attachTag(tag2);

        await content.syncTags([tag2, tag3, tag4]);

        expect(await content.hasTag(tag1)).toBe(false);
        expect(await content.hasTag(tag2)).toBe(true);
        expect(await content.hasTag(tag3)).toBe(true);
        expect(await content.hasTag(tag4)).toBe(true);
        expect(await content.getTagCount()).toBe(3);
    });

    it('testSyncTagsEmpty', async () => {
        const content = await createContent();
        const tag1 = await createTag();
        const tag2 = await createTag();

        await content.attachTag(tag1);
        await content.attachTag(tag2);

        await content.syncTags([]);

        expect(await content.getTagCount()).toBe(0);
    });

    it('testGetTagCount', async () => {
        const content = await createContent();

        expect(await content.getTagCount()).toBe(0);

        await content.attachTag(await createTag());
        expect(await content.getTagCount()).toBe(1);

        await content.attachTag(await createTag());
        expect(await content.getTagCount()).toBe(2);

        await content.attachTag(await createTag());
        expect(await content.getTagCount()).toBe(3);
    });

    it('gives after each gesture on the tags of a content what the PHP gives', async () => {
        const measured = await fixture<IMeasure>('php-tags.json');
        const content = new Content();

        content.setName('Tagged');
        content.setLanguageId('fr');
        await content.save();

        const tags: Tag[] = [];

        for (let index = 0; index < measured.initial.livingTags.length; index++) {
            const tag = new Tag();

            tag.setName(`Tag ${index}`);
            tag.setLanguageId('fr');
            await tag.save();
            tags.push(tag);
        }

        const tagIds = tags.map((tag) => tag.getId());

        const state = async (): Promise<IMeasuredState> => {
            const pivots = await ContentTag.query().andWhere({ contentId: content.getId() }).orderBy({ tagId: SortDirection.ASC }).all();
            const livingTags = await Tag.query().andWhere({ id: tagIds }).orderBy({ id: SortDirection.ASC }).all();
            const hasTag: boolean[] = [];

            for (const tag of tags) {
                hasTag.push(await content.hasTag(tag));
            }

            return {
                tags: pivots.map((pivot) => tagIds.indexOf(pivot.getTagId())),
                tagCount: await content.getTagCount(),
                hasTag,
                livingTags: livingTags.map((tag) => tagIds.indexOf(tag.getId())),
            };
        };

        expect(await state()).toEqual(measured.initial);

        for (const gesture of measured.gestures) {
            if (gesture.method === 'syncTags') {
                await content.syncTags(gesture.targets.map((index) => tags[index]));
            } else if (gesture.method === 'attachTag') {
                await content.attachTag(tags[gesture.targets[0]]);
            } else {
                await content.detachTag(tags[gesture.targets[0]]);
            }

            expect({ method: gesture.method, targets: gesture.targets, state: await state() }).toEqual(gesture);
        }
    });
});
