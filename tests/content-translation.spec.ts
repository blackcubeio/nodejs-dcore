/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { InvalidArgumentError, LogicError, SortDirection } from '@blackcube/query';
import { Content, ContentTranslationGroup, Language, Tag, TagTranslationGroup } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave after a gesture: the group of each record as the base holds it and as the instance holds it —
 * a group is numbered by the order it was first seen in —, the languages of the translations of each record, and
 * the groups that are left.
 */
interface IMeasuredState {
    stored: Array<number | null>;
    held: Array<number | null>;
    translations: string[][];
    groups: number[];
}

/**
 * What a gesture is given: nothing, a record by its index — the model, its id or its id written —, an id no record
 * has, a language by its code or by its model.
 */
interface IMeasuredTarget {
    kind: 'none' | 'model' | 'id' | 'idString' | 'missingId' | 'language' | 'languageObject';
    value?: number | string;
}

/**
 * A gesture the PHP played: the method, the index of the record it is called on, what it is given, the error it
 * raised and the state after it.
 */
interface IMeasuredGesture {
    method: 'linkTranslation' | 'unlinkTranslation';
    on: number;
    target: IMeasuredTarget;
    error: { class: string; message: string } | null;
    state: IMeasuredState;
}

/**
 * What the PHP gave (`php-translations.json`) for a list of gestures on the translations of contents and of tags.
 */
interface IMeasure {
    contents: { initial: IMeasuredState; gestures: IMeasuredGesture[] };
    tags: { initial: IMeasuredState; gestures: IMeasuredGesture[] };
}

/**
 * The errors of the PHP and the ones of the port.
 */
const ERRORS: Record<string, new (message: string) => Error> = {
    InvalidArgumentException: InvalidArgumentError,
    LogicException: LogicError,
};

/**
 * `Models/ContentTranslationCest` of blackcube/dcore, case for case, on a real database; then the gestures the PHP
 * measured on contents and on tags, played again.
 */
dbDescribe('ContentTranslationCest', () => {
    useDcoreTables();

    let langEs: Language;
    let contentFr1: Content;
    let contentFr2: Content;
    let contentEn: Content;
    let contentEs: Content;

    const ensureLanguage = async (id: string): Promise<Language> => {
        let language = await Language.query().andWhere({ id }).one();

        if (language === null) {
            language = new Language();
            language.setId(id);
            await language.save();
        }

        return language;
    };

    const createContent = async (languageId: string, name: string): Promise<Content> => {
        const content = new Content();

        content.setLanguageId(languageId);
        content.setName(name);
        await content.save();

        return content;
    };

    const ensureTestData = async (): Promise<void> => {
        await ensureLanguage('fr');
        await ensureLanguage('en');
        langEs = await ensureLanguage('es');

        contentFr1 = await createContent('fr', `FR 1 ${randomUUID()}`);
        contentFr2 = await createContent('fr', `FR 2 ${randomUUID()}`);
        contentEn = await createContent('en', `EN ${randomUUID()}`);
        contentEs = await createContent('es', `ES ${randomUUID()}`);
    };

    it('testLinkTwoOrphans', async () => {
        await ensureTestData();
        await contentEn.linkTranslation(contentEs);

        await contentEn.refresh();
        await contentEs.refresh();

        expect(contentEn.getTranslationGroupId()).not.toBeNull();
        expect(contentEs.getTranslationGroupId()).toBe(contentEn.getTranslationGroupId());

        let translations = await contentEn.getTranslationsQuery().all() as Content[];

        expect(translations).toHaveLength(1);
        expect(translations[0].getLanguageId()).toBe('es');

        translations = await contentEs.getTranslationsQuery().all() as Content[];

        expect(translations).toHaveLength(1);
        expect(translations[0].getLanguageId()).toBe('en');
    });

    it('testLinkToExistingGroup', async () => {
        await ensureTestData();
        await contentEn.linkTranslation(contentEs);
        await contentEn.refresh();
        await contentEs.refresh();

        await contentFr1.linkTranslation(contentEn);
        await contentFr1.refresh();

        expect(contentFr1.getTranslationGroupId()).toBe(contentEn.getTranslationGroupId());

        const translations = await contentFr1.getTranslationsQuery().all();

        expect(translations).toHaveLength(2);

        const translationEn = await (contentFr1.getTranslationsQuery() as ReturnType<typeof Content.query>).language({ languageId: 'en' }).one() as Content | null;

        expect(translationEn).not.toBeNull();
        expect((translationEn as Content).getLanguageId()).toBe('en');
    });

    it('testLinkSameLanguageThrowsException', async () => {
        await ensureTestData();
        await contentEn.linkTranslation(contentEs);
        await contentFr1.linkTranslation(contentEn);

        await expect(contentFr2.linkTranslation(contentEn)).rejects.toBeInstanceOf(LogicError);
    });

    it('testUnlinkById', async () => {
        await ensureTestData();
        await contentEn.linkTranslation(contentEs);
        await contentFr1.linkTranslation(contentEn);
        await contentFr1.refresh();

        await contentFr1.unlinkTranslation(contentEs.getId());

        await contentEs.refresh();
        expect(contentEs.getTranslationGroupId()).toBeNull();

        await contentFr1.refresh();

        const translations = await contentFr1.getTranslationsQuery().all();

        expect(translations).toHaveLength(1);
    });

    it('testUnlinkByLanguageIdGroupDeleted', async () => {
        await ensureTestData();
        await contentFr1.linkTranslation(contentEn);
        await contentFr1.refresh();

        const groupId = contentFr1.getTranslationGroupId();

        await contentFr1.unlinkTranslation('en');

        await contentEn.refresh();
        expect(contentEn.getTranslationGroupId()).toBeNull();

        await contentFr1.refresh();
        expect(contentFr1.getTranslationGroupId()).toBeNull();

        const group = await ContentTranslationGroup.query().andWhere({ id: groupId }).one();

        expect(group).toBeNull();
    });

    it('testRelink', async () => {
        await ensureTestData();
        await contentFr1.linkTranslation(contentEn);
        await contentFr1.linkTranslation(contentEs);

        await contentFr1.refresh();

        expect(contentFr1.getTranslationGroupId()).not.toBeNull();
        expect(await contentFr1.getTranslationsQuery().all()).toHaveLength(2);
    });

    it('testUnlinkByLanguageObject', async () => {
        await ensureTestData();
        await contentFr1.linkTranslation(contentEn);
        await contentFr1.linkTranslation(contentEs);
        await contentFr1.refresh();

        await contentFr1.unlinkTranslation(langEs);

        await contentEs.refresh();
        expect(contentEs.getTranslationGroupId()).toBeNull();

        await contentFr1.refresh();
        expect(await contentFr1.getTranslationsQuery().all()).toHaveLength(1);
    });

    it('testUnlinkByContentObjectGroupDeleted', async () => {
        await ensureTestData();
        await contentFr1.linkTranslation(contentEn);
        await contentFr1.refresh();

        const groupId = contentFr1.getTranslationGroupId();

        await contentFr1.unlinkTranslation(contentEn);

        await contentEn.refresh();
        expect(contentEn.getTranslationGroupId()).toBeNull();

        await contentFr1.refresh();
        expect(contentFr1.getTranslationGroupId()).toBeNull();

        const group = await ContentTranslationGroup.query().andWhere({ id: groupId }).one();

        expect(group).toBeNull();
    });

    it('testUnlinkSelf', async () => {
        await ensureTestData();
        await contentFr1.linkTranslation(contentEn);
        await contentFr1.linkTranslation(contentEs);
        await contentFr1.refresh();

        await contentFr1.unlinkTranslation();

        await contentFr1.refresh();
        expect(contentFr1.getTranslationGroupId()).toBeNull();

        await contentEn.refresh();
        expect(contentEn.getTranslationGroupId()).not.toBeNull();
        expect(await contentEn.getTranslationsQuery().all()).toHaveLength(1);
    });

    it('testGetTranslationsQueryEmptyWhenNoGroup', async () => {
        await ensureTestData();

        const translations = await contentFr1.getTranslationsQuery().all();

        expect(translations).toHaveLength(0);
    });

    it('testLinkWithContentId', async () => {
        await ensureTestData();
        await contentEn.linkTranslation(contentEs.getId() as number);

        await contentEn.refresh();
        await contentEs.refresh();

        expect(contentEn.getTranslationGroupId()).not.toBeNull();
        expect(contentEs.getTranslationGroupId()).toBe(contentEn.getTranslationGroupId());
    });

    it('testLinkInvalidContentIdThrowsException', async () => {
        await ensureTestData();

        await expect(contentEn.linkTranslation(999999)).rejects.toBeInstanceOf(InvalidArgumentError);
    });

    it('testLinkBothWithGroupsThrowsException', async () => {
        await ensureTestData();
        await ensureLanguage('de');

        const contentDe = await createContent('de', 'DE');

        await contentFr1.linkTranslation(contentEn);
        await contentEs.linkTranslation(contentDe);

        await contentFr1.refresh();
        await contentEs.refresh();

        await expect(contentFr1.linkTranslation(contentEs)).rejects.toBeInstanceOf(LogicError);
    });

    /**
     * Play the gestures the PHP measured on records and compare the state after each.
     */
    const play = async (
        records: Array<Content | Tag>,
        measured: { initial: IMeasuredState; gestures: IMeasuredGesture[] },
        stored: (id: number) => Promise<Content | Tag>,
        groupLeft: (id: number) => Promise<boolean>,
    ): Promise<void> => {
        const ids = records.map((record) => record.getId() as number);
        const seen: number[] = [];

        const label = (groupId: number | null): number | null => {
            let index: number | null = null;

            if (groupId !== null) {
                if (seen.includes(groupId) === false) {
                    seen.push(groupId);
                }

                index = seen.indexOf(groupId);
            }

            return index;
        };

        const state = async (): Promise<IMeasuredState> => {
            const storedGroups: Array<number | null> = [];
            const translations: string[][] = [];
            const groups: number[] = [];

            for (const id of ids) {
                storedGroups.push(label((await stored(id)).getTranslationGroupId()));
            }

            const held = records.map((record) => label(record.getTranslationGroupId()));

            for (const id of ids) {
                const read = await (await stored(id)).getTranslationsQuery().orderBy({ languageId: SortDirection.ASC }).all() as Array<Content | Tag>;

                translations.push(read.map((translation) => translation.getLanguageId() as string));
            }

            for (const [index, groupId] of seen.entries()) {
                if (await groupLeft(groupId) === true) {
                    groups.push(index);
                }
            }

            return { stored: storedGroups, held, translations, groups };
        };

        expect(await state()).toEqual(measured.initial);

        for (const gesture of measured.gestures) {
            const record = records[gesture.on];
            const targets: Record<IMeasuredTarget['kind'], () => Promise<unknown>> = {
                none: async () => null,
                model: async () => records[gesture.target.value as number],
                id: async () => ids[gesture.target.value as number],
                idString: async () => String(ids[gesture.target.value as number]),
                missingId: async () => 999999999,
                language: async () => gesture.target.value,
                languageObject: async () => await Language.query().andWhere({ id: gesture.target.value }).one(),
            };
            const target = await targets[gesture.target.kind]();
            let raised: unknown = null;

            try {
                if (gesture.method === 'linkTranslation') {
                    await record.linkTranslation(target as never);
                } else if (gesture.target.kind === 'none') {
                    await record.unlinkTranslation();
                } else {
                    await record.unlinkTranslation(target as never);
                }
            } catch (error: unknown) {
                raised = error;
            }

            if (gesture.error === null) {
                expect(raised).toBeNull();
            } else if (ERRORS[gesture.error.class] === undefined) {
                // An error of the base: its message is the one of the server, with the statement and its date.
                expect(raised).toBeInstanceOf(Error);
            } else {
                expect(raised).toBeInstanceOf(ERRORS[gesture.error.class]);
                expect((raised as Error).message).toBe(gesture.error.message);
            }

            expect({ gesture: `${gesture.method} ${gesture.on} ${gesture.target.kind}`, state: await state() })
                .toEqual({ gesture: `${gesture.method} ${gesture.on} ${gesture.target.kind}`, state: gesture.state });
        }
    };

    it('gives after each gesture on the translations of contents what the PHP gives', async () => {
        const measured = (await fixture<IMeasure>('php-translations.json')).contents;
        const contents: Content[] = [];

        for (const [languageId, name] of [['fr', 'FR 1'], ['fr', 'FR 2'], ['en', 'EN'], ['es', 'ES'], ['de', 'DE'], ['it', 'IT']]) {
            contents.push(await createContent(languageId, name));
        }

        await play(
            contents,
            measured,
            async (id) => await Content.query().andWhere({ id }).one() as Content,
            async (id) => await ContentTranslationGroup.query().andWhere({ id }).one() !== null,
        );
    });

    it('gives after each gesture on the translations of tags what the PHP gives', async () => {
        const measured = (await fixture<IMeasure>('php-translations.json')).tags;
        const tags: Tag[] = [];

        const createTag = async (languageId: string, name: string, parent: Tag | null = null): Promise<Tag> => {
            const tag = new Tag();

            tag.setLanguageId(languageId);
            tag.setName(name);

            if (parent === null) {
                await tag.save();
            } else {
                await tag.saveInto(parent);
            }

            return tag;
        };

        for (const [languageId, name] of [['fr', 'FR 1'], ['fr', 'FR 2'], ['en', 'EN'], ['es', 'ES']]) {
            tags.push(await createTag(languageId, name));
        }

        tags.push(await createTag('en', 'EN child', tags[2]));
        tags.push(await createTag('it', 'IT'));

        await play(
            tags,
            measured,
            async (id) => await Tag.query().andWhere({ id }).one() as Tag,
            async (id) => await TagTranslationGroup.query().andWhere({ id }).one() !== null,
        );
    });
});
