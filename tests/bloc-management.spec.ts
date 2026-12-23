/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { SortDirection } from '@blackcube/query';
import { Author, Bloc, Content, ContentAuthor, ContentBloc, Slug, Tag, TagBloc, Xeo, XeoBloc } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, methods } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave after a gesture: the rows of both pivots as `[index, order]`, the counts, whether each author is
 * attached, and the indexes of the blocs and of the authors that are left.
 */
interface IMeasuredState {
    blocs: Array<[number, number]>;
    authors: Array<[number, number]>;
    blocCount: number;
    authorCount: number;
    hasAuthor: boolean[];
    livingBlocs: number[];
    livingAuthors: number[];
}

/**
 * A gesture the PHP played: the method of the content, the index of the bloc or of the author it takes, the place
 * when it takes one, and the state after it.
 */
interface IMeasuredGesture {
    method: string;
    target?: number;
    position?: number;
    state: IMeasuredState;
}

/**
 * What the PHP gave (`php-ordered.json`) for a list of gestures on the blocs and the authors of a content.
 */
interface IMeasure {
    initial: IMeasuredState;
    gestures: IMeasuredGesture[];
}

/**
 * `Models/BlocManagementCest` of blackcube/dcore, case for case, on a real database; then the gestures the PHP
 * measured, played again.
 */
dbDescribe('BlocManagementCest', () => {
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

    const createBloc = async (): Promise<Bloc> => {
        const schema = await createElasticSchema(`test-schema-${randomUUID()}`, '{"type":"object"}');
        const bloc = new Bloc();

        bloc.setElasticSchemaId(schema.getId());
        await bloc.save();

        return bloc;
    };

    const createXeo = async (): Promise<Xeo> => {
        const slug = new Slug();

        slug.setPath(`/xeo-bloc-test-${randomUUID()}`);
        await slug.save();

        const xeo = new Xeo();

        xeo.setSlugId(slug.getId() as number);
        await xeo.save();

        return xeo;
    };

    const contentPivots = async (content: Content): Promise<ContentBloc[]> => await ContentBloc.query().andWhere({ contentId: content.getId() }).orderBy({ order: SortDirection.ASC }).all();

    const tagPivots = async (tag: Tag): Promise<TagBloc[]> => await TagBloc.query().andWhere({ tagId: tag.getId() }).orderBy({ order: SortDirection.ASC }).all();

    const xeoPivots = async (xeo: Xeo): Promise<XeoBloc[]> => await XeoBloc.query().andWhere({ xeoId: xeo.getId() }).orderBy({ order: SortDirection.ASC }).all();

    it('testAttachBlocAtEnd', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(2);
        expect(pivots[0].getOrder()).toBe(1);
        expect(pivots[0].getBlocId()).toBe(bloc1.getId());
        expect(pivots[1].getOrder()).toBe(2);
        expect(pivots[1].getBlocId()).toBe(bloc2.getId());
    });

    it('testAttachBlocAtPosition', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);
        await content.attachBloc(bloc3, 2);

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(3);
        expect(pivots[0].getBlocId()).toBe(bloc1.getId());
        expect(pivots[1].getBlocId()).toBe(bloc3.getId());
        expect(pivots[2].getBlocId()).toBe(bloc2.getId());
    });

    it('testAttachBlocAtFirstPosition', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);
        await content.attachBloc(bloc3, 1);

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(3);
        expect(pivots[0].getBlocId()).toBe(bloc3.getId());
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
        expect(pivots[2].getBlocId()).toBe(bloc2.getId());
    });

    it('testAttachBlocAlreadyAttached', async () => {
        const content = await createContent();
        const bloc = await createBloc();

        await content.attachBloc(bloc);
        await content.attachBloc(bloc);

        const pivots = await ContentBloc.query().andWhere({ contentId: content.getId() }).all();

        expect(pivots).toHaveLength(1);
    });

    it('testDetachBlocDeletesPivotAndBloc', async () => {
        const content = await createContent();
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await content.attachBloc(bloc);
        await content.detachBloc(bloc);

        const pivot = await ContentBloc.query().andWhere({ contentId: content.getId(), blocId }).one();

        expect(pivot).toBeNull();

        const blocAfter = await Bloc.query().andWhere({ id: blocId }).one();

        expect(blocAfter).toBeNull();
    });

    it('testDetachBlocReordersRemaining', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);
        await content.attachBloc(bloc3);

        await content.detachBloc(bloc2);

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(2);
        expect(pivots[0].getOrder()).toBe(1);
        expect(pivots[0].getBlocId()).toBe(bloc1.getId());
        expect(pivots[1].getOrder()).toBe(2);
        expect(pivots[1].getBlocId()).toBe(bloc3.getId());
    });

    it('testMoveBlocToNewPosition', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);
        await content.attachBloc(bloc3);

        await content.moveBloc(bloc1, 3);

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(3);
        expect(pivots[0].getBlocId()).toBe(bloc2.getId());
        expect(pivots[1].getBlocId()).toBe(bloc3.getId());
        expect(pivots[2].getBlocId()).toBe(bloc1.getId());
    });

    it('testMoveBlocUp', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);
        await content.attachBloc(bloc3);

        await content.moveBloc(bloc3, 1);

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(3);
        expect(pivots[0].getBlocId()).toBe(bloc3.getId());
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
        expect(pivots[2].getBlocId()).toBe(bloc2.getId());
    });

    it('testMoveBlocSamePosition', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);

        await content.moveBloc(bloc1, 1);

        const pivots = await contentPivots(content);

        expect(pivots[0].getBlocId()).toBe(bloc1.getId());
        expect(pivots[1].getBlocId()).toBe(bloc2.getId());
    });

    it('testMoveBlocUpOnePosition', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);

        await content.moveBlocUp(bloc2);

        const pivots = await contentPivots(content);

        expect(pivots[0].getBlocId()).toBe(bloc2.getId());
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
    });

    it('testMoveBlocDownOnePosition', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();

        await content.attachBloc(bloc1);
        await content.attachBloc(bloc2);

        await content.moveBlocDown(bloc1);

        const pivots = await contentPivots(content);

        expect(pivots[0].getBlocId()).toBe(bloc2.getId());
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
    });

    it('testMoveBlocUpAtTop', async () => {
        const content = await createContent();
        const bloc = await createBloc();

        await content.attachBloc(bloc);
        await content.moveBlocUp(bloc);

        const pivot = await ContentBloc.query().andWhere({ contentId: content.getId() }).one() as ContentBloc;

        expect(pivot.getOrder()).toBe(1);
    });

    it('testMoveBlocDownAtBottom', async () => {
        const content = await createContent();
        const bloc = await createBloc();

        await content.attachBloc(bloc);
        await content.moveBlocDown(bloc);

        const pivot = await ContentBloc.query().andWhere({ contentId: content.getId() }).one() as ContentBloc;

        expect(pivot.getOrder()).toBe(1);
    });

    it('testReorderBlocs', async () => {
        const content = await createContent();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        for (const [bloc, order] of [[bloc1, 10], [bloc2, 5], [bloc3, 20]] as Array<[Bloc, number]>) {
            const pivot = new ContentBloc();

            pivot.setContentId(content.getId() as number);
            pivot.setBlocId(bloc.getId() as number);
            pivot.setOrder(order);
            await pivot.save();
        }

        await content.reorderBlocs();

        const pivots = await contentPivots(content);

        expect(pivots).toHaveLength(3);
        expect(pivots[0].getOrder()).toBe(1);
        expect(pivots[0].getBlocId()).toBe(bloc2.getId());
        expect(pivots[1].getOrder()).toBe(2);
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
        expect(pivots[2].getOrder()).toBe(3);
        expect(pivots[2].getBlocId()).toBe(bloc3.getId());
    });

    it('testGetBlocCount', async () => {
        const content = await createContent();

        expect(await content.getBlocCount()).toBe(0);

        await content.attachBloc(await createBloc());
        expect(await content.getBlocCount()).toBe(1);

        await content.attachBloc(await createBloc());
        expect(await content.getBlocCount()).toBe(2);

        await content.attachBloc(await createBloc());
        expect(await content.getBlocCount()).toBe(3);
    });

    it('testTagAttachBloc', async () => {
        const tag = await createTag();
        const bloc = await createBloc();

        await tag.attachBloc(bloc);

        const pivot = await TagBloc.query().andWhere({ tagId: tag.getId(), blocId: bloc.getId() }).one();

        expect(pivot).not.toBeNull();
        expect((pivot as TagBloc).getOrder()).toBe(1);
    });

    it('testTagDetachBloc', async () => {
        const tag = await createTag();
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await tag.attachBloc(bloc);
        await tag.detachBloc(bloc);

        const pivot = await TagBloc.query().andWhere({ tagId: tag.getId(), blocId }).one();

        expect(pivot).toBeNull();

        const blocAfter = await Bloc.query().andWhere({ id: blocId }).one();

        expect(blocAfter).toBeNull();
    });

    it('testTagMoveBloc', async () => {
        const tag = await createTag();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await tag.attachBloc(bloc1);
        await tag.attachBloc(bloc2);
        await tag.attachBloc(bloc3);

        await tag.moveBloc(bloc3, 1);

        const pivots = await tagPivots(tag);

        expect(pivots[0].getBlocId()).toBe(bloc3.getId());
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
        expect(pivots[2].getBlocId()).toBe(bloc2.getId());
    });

    it('testXeoAttachBloc', async () => {
        const xeo = await createXeo();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();

        await xeo.attachBloc(bloc1);
        await xeo.attachBloc(bloc2);

        const pivots = await xeoPivots(xeo);

        expect(pivots).toHaveLength(2);
        expect(pivots[0].getOrder()).toBe(1);
        expect(pivots[0].getBlocId()).toBe(bloc1.getId());
        expect(pivots[1].getOrder()).toBe(2);
        expect(pivots[1].getBlocId()).toBe(bloc2.getId());
    });

    it('testXeoDetachBloc', async () => {
        const xeo = await createXeo();
        const bloc = await createBloc();
        const blocId = bloc.getId();

        await xeo.attachBloc(bloc);
        await xeo.detachBloc(bloc);

        const pivot = await XeoBloc.query().andWhere({ xeoId: xeo.getId(), blocId }).one();

        expect(pivot).toBeNull();

        const blocAfter = await Bloc.query().andWhere({ id: blocId }).one();

        expect(blocAfter).toBeNull();
    });

    it('testXeoMoveBloc', async () => {
        const xeo = await createXeo();
        const bloc1 = await createBloc();
        const bloc2 = await createBloc();
        const bloc3 = await createBloc();

        await xeo.attachBloc(bloc1);
        await xeo.attachBloc(bloc2);
        await xeo.attachBloc(bloc3);

        await xeo.moveBloc(bloc3, 1);

        const pivots = await xeoPivots(xeo);

        expect(pivots[0].getBlocId()).toBe(bloc3.getId());
        expect(pivots[1].getBlocId()).toBe(bloc1.getId());
        expect(pivots[2].getBlocId()).toBe(bloc2.getId());
    });

    it('gives after each gesture on the blocs and the authors of a content what the PHP gives', async () => {
        const measured = await fixture<IMeasure>('php-ordered.json');
        const content = new Content();

        content.setName('Ordered');
        content.setLanguageId('fr');
        await content.save();

        const blocs: Bloc[] = [];
        const authors: Author[] = [];

        for (let index = 0; index < measured.initial.livingBlocs.length; index++) {
            blocs.push(await createBloc());
        }

        for (let index = 0; index < measured.initial.livingAuthors.length; index++) {
            const author = new Author();

            author.setFirstname(`Author ${index}`);
            author.setLastname('Probe');
            await author.save();
            authors.push(author);
        }

        const blocIds = blocs.map((bloc) => bloc.getId());
        const authorIds = authors.map((author) => author.getId());

        const state = async (): Promise<IMeasuredState> => {
            const blocRows = await ContentBloc.query().andWhere({ contentId: content.getId() }).orderBy({ order: SortDirection.ASC, blocId: SortDirection.ASC }).all();
            const authorRows = await ContentAuthor.query().andWhere({ contentId: content.getId() }).orderBy({ order: SortDirection.ASC, authorId: SortDirection.ASC }).all();
            const livingBlocs = await Bloc.query().andWhere({ id: blocIds }).orderBy({ id: SortDirection.ASC }).all();
            const livingAuthors = await Author.query().andWhere({ id: authorIds }).orderBy({ id: SortDirection.ASC }).all();
            const hasAuthor: boolean[] = [];

            for (const author of authors) {
                hasAuthor.push(await content.hasAuthor(author));
            }

            return {
                blocs: blocRows.map((pivot) => [blocIds.indexOf(pivot.getBlocId()), pivot.getOrder()]),
                authors: authorRows.map((pivot) => [authorIds.indexOf(pivot.getAuthorId()), pivot.getOrder()]),
                blocCount: await content.getBlocCount(),
                authorCount: await content.getAuthorCount(),
                hasAuthor,
                livingBlocs: livingBlocs.map((bloc) => blocIds.indexOf(bloc.getId())),
                livingAuthors: livingAuthors.map((author) => authorIds.indexOf(author.getId())),
            };
        };

        // The probe's own gesture: each row of a pivot takes ten times its place.
        const scatter = async (pivots: Array<ContentBloc | ContentAuthor>): Promise<void> => {
            for (const pivot of pivots) {
                pivot.setOrder(pivot.getOrder() * 10);
                await pivot.save();
            }
        };

        expect(await state()).toEqual(measured.initial);

        for (const gesture of measured.gestures) {
            if (gesture.method === 'scatterBlocs') {
                await scatter(await ContentBloc.query().andWhere({ contentId: content.getId() }).orderBy({ order: SortDirection.DESC }).all());
            } else if (gesture.method === 'scatterAuthors') {
                await scatter(await ContentAuthor.query().andWhere({ contentId: content.getId() }).orderBy({ order: SortDirection.DESC }).all());
            } else if (gesture.target === undefined) {
                await methods(content)[gesture.method]();
            } else {
                const target = gesture.method.includes('Author') === true ? authors[gesture.target] : blocs[gesture.target];

                if (gesture.position === undefined) {
                    await methods(content)[gesture.method](target);
                } else {
                    await methods(content)[gesture.method](target, gesture.position);
                }
            }

            expect({ method: gesture.method, target: gesture.target, position: gesture.position, state: await state() }).toEqual(gesture);
        }
    });
});
