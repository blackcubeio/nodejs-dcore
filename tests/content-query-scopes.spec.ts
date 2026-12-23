/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Content } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

const DAY = 24 * 60 * 60 * 1000;

/**
 * What a case gives a content before it saves it; a property left out keeps the value of a new content.
 */
interface IContentValues {
    active?: boolean;
    dateStart?: Date;
    dateEnd?: Date;
}

/**
 * `Models/ContentQueryScopesCest` of blackcube/dcore, case for case, on a real database: the scopes `active()`,
 * `available()`, `atDate()` and `publishable()` on Content.
 */
dbDescribe('ContentQueryScopesCest', () => {
    useDcoreTables();

    /**
     * A content saved as a root, or into its parent.
     */
    const createContent = async (name: string, values: IContentValues = {}, parent: Content | null = null): Promise<Content> => {
        const content = new Content();

        content.setName(name);

        if (values.active !== undefined) {
            content.setActive(values.active);
        }

        if (values.dateStart !== undefined) {
            content.setDateStart(values.dateStart);
        }

        if (values.dateEnd !== undefined) {
            content.setDateEnd(values.dateEnd);
        }

        if (parent === null) {
            await content.save();
        } else {
            await content.saveInto(parent);
        }

        return content;
    };

    const yesterday = (): Date => new Date(Date.now() - DAY);

    const tomorrow = (): Date => new Date(Date.now() + DAY);

    const ids = (contents: Content[]): Array<number | null> => contents.map((content) => content.getId());

    it('testActiveFiltersOnlyActiveRecords', async () => {
        const active = await createContent('Active', { active: true });
        const inactive = await createContent('Inactive', { active: false });
        const results = await Content.query().andWhere({ id: ids([active, inactive]) }).active().all() as Content[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(active.getId());
    });

    it('testActiveDoesNotCheckAncestors', async () => {
        const parent = await createContent('Parent Inactive', { active: false });
        const child = await createContent('Child Active', { active: true }, parent);
        const results = await Content.query().andWhere({ id: ids([parent, child]) }).active().all() as Content[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(child.getId());
    });

    it('testAvailableWithValidDates', async () => {
        const content1 = await createContent('Available', { dateStart: yesterday(), dateEnd: tomorrow() });
        const content2 = await createContent('Not Started', { dateStart: tomorrow() });
        const content3 = await createContent('Expired', { dateEnd: yesterday() });
        const results = await Content.query().andWhere({ id: ids([content1, content2, content3]) }).available().all() as Content[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content1.getId());
    });

    it('testAvailableNullDatesAlwaysValid', async () => {
        const content1 = await createContent('No Dates');
        const content2 = await createContent('Only Start', { dateStart: yesterday() });
        const content3 = await createContent('Only End', { dateEnd: tomorrow() });
        const results = await Content.query().andWhere({ id: ids([content1, content2, content3]) }).available().all();

        expect(results).toHaveLength(3);
    });

    it('testAtDateChangesReferenceDate', async () => {
        const content = await createContent('Future Content', { dateStart: new Date('2025-06-01T00:00:00'), dateEnd: new Date('2025-06-30T00:00:00') });
        const now = await Content.query().andWhere({ id: ids([content]) }).available().all();

        expect(now).toHaveLength(0);

        const results = await Content.query().andWhere({ id: ids([content]) }).atDate({ date: '2025-06-15' }).available().all() as Content[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content.getId());
    });

    it('testAtDateAloneDoesNotFilter', async () => {
        const content1 = await createContent('Content 1');
        const content2 = await createContent('Content 2');
        const results = await Content.query().andWhere({ id: ids([content1, content2]) }).atDate({ date: '2025-06-15' }).all();

        expect(results).toHaveLength(2);
    });

    it('testPublishableSingleActiveAndAvailable', async () => {
        const content = await createContent('Publishable', { active: true, dateStart: yesterday(), dateEnd: tomorrow() });
        const results = await Content.query().andWhere({ id: ids([content]) }).publishable().all() as Content[];

        expect(results).toHaveLength(1);
        expect(results[0].getId()).toBe(content.getId());
    });

    it('testPublishableInactiveExcluded', async () => {
        const content = await createContent('Inactive', { active: false });
        const results = await Content.query().andWhere({ id: ids([content]) }).publishable().all();

        expect(results).toHaveLength(0);
    });

    it('testPublishableInactiveParentBlocksChild', async () => {
        const parent = await createContent('Parent Inactive', { active: false });
        const child = await createContent('Child Active', { active: true }, parent);
        const results = await Content.query().andWhere({ id: ids([parent, child]) }).publishable().all();

        expect(results).toHaveLength(0);
    });

    it('testPublishableExpiredParentBlocksChild', async () => {
        const parent = await createContent('Parent Expired', { active: true, dateEnd: yesterday() });
        const child = await createContent('Child Valid', { active: true, dateStart: yesterday(), dateEnd: tomorrow() }, parent);
        const results = await Content.query().andWhere({ id: ids([parent, child]) }).publishable().all();

        expect(results).toHaveLength(0);
    });

    it('testPublishableValidChain', async () => {
        const grandparent = await createContent('Grandparent', { active: true, dateStart: yesterday(), dateEnd: tomorrow() });
        const parent = await createContent('Parent', { active: true, dateStart: yesterday(), dateEnd: tomorrow() }, grandparent);
        const child = await createContent('Child', { active: true, dateStart: yesterday(), dateEnd: tomorrow() }, parent);
        const results = await Content.query().andWhere({ id: ids([grandparent, parent, child]) }).publishable().all();

        expect(results).toHaveLength(3);
    });

    it('testPublishableRootNoAncestors', async () => {
        const content = await createContent('Root', { active: true });
        const results = await Content.query().andWhere({ id: ids([content]) }).publishable().all();

        expect(results).toHaveLength(1);
    });

    it('testPublishableFutureAncestorBlocks', async () => {
        const parent = await createContent('Parent Future', { active: true, dateStart: new Date(Date.now() + 31 * DAY) });
        const child = await createContent('Child Now', { active: true }, parent);
        const results = await Content.query().andWhere({ id: ids([parent, child]) }).publishable().all();

        expect(results).toHaveLength(0);
    });
});
