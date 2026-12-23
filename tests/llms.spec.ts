/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Dcore } from '../src/dcore';
import { Content, LlmMenu, Parameter, Slug, Tag } from '../src/models/index';
import { ElasticMdService } from '../src/services/elastic-md-service';
import { LlmsService } from '../src/services/xeo/llms-service';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { fixture } from './support/fixture-helper';
import { buildSeoSite, type IMeasuredSeo, useSeoFiles } from './support/seo-site';

interface IMeasuredLlms {
    llms: string;
    llmsFull: string;
}

async function createElement<TElement extends Content | Tag>(element: TElement, name: string, active = true, slugActive = true): Promise<TElement> {
    const slug = new Slug();

    slug.setHostId(1);
    slug.setPath(`llms-${name.toLowerCase()}`);
    slug.setActive(slugActive);
    await slug.save();

    element.setName(name);
    element.setLanguageId('fr');
    element.setActive(active);
    element.setSlugId(slug.getId());
    await element.save();

    return element;
}

async function createMenu(name: string, parent: LlmMenu | null, element: Content | Tag | null = null): Promise<LlmMenu> {
    const menu = new LlmMenu();

    menu.setName(name);
    if (element instanceof Content) {
        menu.setContentId(element.getId());
    } else if (element instanceof Tag) {
        menu.setTagId(element.getId());
    }
    if (parent === null) {
        await menu.save();
    } else {
        await menu.saveInto(parent);
    }

    return menu;
}

/**
 * LlmsService has no Cest: the site of the measure (`php-seo.json`) is written on a real database, and gives the
 * llms.txt and the llms-full.txt the PHP gave, byte for byte, for each language asked.
 */
dbDescribe('LlmsService', () => {
    useDcoreTables();

    const files = useSeoFiles();

    const LANGUAGES: Array<[string, string | null]> = [['none', null], ['fr', 'fr'], ['en', 'en'], ['de', 'de']];

    it('gives null without a root', async () => {
        const llms = new LlmsService(new ElasticMdService());

        expect(await llms.generate('https', 'www.site.test')).toBeNull();
        expect(await llms.generateFull('https', 'www.site.test', 'fr')).toBeNull();
    });

    it('gives the llms.txt and the llms-full.txt the PHP gives', async () => {
        const measured = await fixture<IMeasuredSeo>('php-seo.json');

        await buildSeoSite(files, measured);

        const llms = new LlmsService(new ElasticMdService());
        const given: Record<string, string | null> = {};
        const givenFull: Record<string, string | null> = {};

        await Dcore.scope(async () => {
            for (const [name, languageId] of LANGUAGES) {
                given[name] = await llms.generate('https', 'www.site.test', languageId);
                givenFull[name] = await llms.generateFull('https', 'www.site.test', languageId);
            }
        });

        expect(Object.keys(given)).toEqual(Object.keys(measured.llms));

        for (const name of Object.keys(measured.llms)) {
            expect([name, given[name]]).toEqual([name, measured.llms[name]]);
            expect([name, givenFull[name]]).toEqual([name, measured.llmsFull[name]]);
        }
    });

    it('leaves out a node whose content, tag or slug is not published, with its descendants', async () => {
        const measured = await fixture<IMeasuredLlms>('php-llms-unpublished.json');
        const parameter = new Parameter();

        parameter.setDomain('PROJECT');
        parameter.setName('NAME');
        parameter.setValue('Project');
        await parameter.save();

        const page = await createElement(new Content(), 'Page');
        const draft = await createElement(new Content(), 'Draft', false);
        const slugless = await createElement(new Content(), 'Slugless', true, false);
        const hiddenTag = await createElement(new Tag(), 'Hidden', false);

        const root = await createMenu('Root', null, page);
        const draftSection = await createMenu('Draft section', root, draft);
        const underDraft = await createMenu('Under the draft', draftSection, page);
        await createMenu('Deeper under the draft', underDraft, page);

        const heading = await createMenu('Heading', root);
        await createMenu('Under the heading', heading, page);

        const sluglessSection = await createMenu('Slugless section', root, slugless);
        await createMenu('Under the slugless', sluglessSection, page);

        const keptSection = await createMenu('Kept section', root, page);
        const hiddenNode = await createMenu('Hidden tag', keptSection, hiddenTag);
        await createMenu('Under the hidden tag', hiddenNode, page);
        await createMenu('After the hidden tag', keptSection, page);

        const llms = new LlmsService(new ElasticMdService());

        expect(await llms.generate('https', 'www.site.test', 'fr')).toBe(measured.llms);
        expect(await llms.generateFull('https', 'www.site.test', 'fr')).toBe(measured.llmsFull);
    });
});
