/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Bloc, Content, Tag } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { createElasticSchema, properties } from './support/elastic-helper';

/**
 * `Models/SetIdCest` of blackcube/dcore, case for case, on a real database: `setId()` on Content, Tag and Bloc.
 *
 * - a new record takes the id it is given;
 * - a saved record takes its own id again;
 * - a saved record refuses another id.
 */
dbDescribe('SetIdCest', () => {
    useDcoreTables();

    it('testContentSetIdOnNewRecord', () => {
        const content = new Content();

        content.setId(123);

        expect(content.getId()).toBe(123);
    });

    it('testContentSetIdIdempotent', async () => {
        const content = new Content();

        content.setName('Test Content');
        content.setLanguageId('fr');
        await content.save();

        const savedId = content.getId() as number;

        expect(savedId).not.toBeNull();

        content.setId(savedId);

        expect(content.getId()).toBe(savedId);
    });

    it('testContentSetIdThrowsOnDifferentId', async () => {
        const content = new Content();

        content.setName('Test Content');
        content.setLanguageId('fr');
        await content.save();

        const savedId = content.getId() as number;

        expect(savedId).not.toBeNull();
        expect(() => {
            content.setId(savedId + 1);
        }).toThrow('Cannot change ID on existing record');
    });

    it('testTagSetIdOnNewRecord', () => {
        const tag = new Tag();

        tag.setId(456);

        expect(tag.getId()).toBe(456);
    });

    it('testTagSetIdIdempotent', async () => {
        const tag = new Tag();

        tag.setName('Test Tag');
        await tag.save();

        const savedId = tag.getId() as number;

        expect(savedId).not.toBeNull();

        tag.setId(savedId);

        expect(tag.getId()).toBe(savedId);
    });

    it('testTagSetIdThrowsOnDifferentId', async () => {
        const tag = new Tag();

        tag.setName('Test Tag');
        await tag.save();

        const savedId = tag.getId() as number;

        expect(savedId).not.toBeNull();
        expect(() => {
            tag.setId(savedId + 1);
        }).toThrow('Cannot change ID on existing record');
    });

    it('testBlocSetIdOnNewRecord', () => {
        const bloc = new Bloc();

        bloc.setId(789);

        expect(bloc.getId()).toBe(789);
    });

    it('testBlocSetIdIdempotent', async () => {
        const schema = await createElasticSchema('TestSchema', '{"type":"object","properties":{}}');
        const bloc = new Bloc();

        bloc.setActive(true);
        properties(bloc).elasticSchemaId = schema.getId();
        await bloc.save();

        const savedId = bloc.getId() as number;

        expect(savedId).not.toBeNull();

        bloc.setId(savedId);

        expect(bloc.getId()).toBe(savedId);
    });

    it('testBlocSetIdThrowsOnDifferentId', async () => {
        const schema = await createElasticSchema('TestSchema2', '{"type":"object","properties":{}}');
        const bloc = new Bloc();

        bloc.setActive(true);
        properties(bloc).elasticSchemaId = schema.getId();
        await bloc.save();

        const savedId = bloc.getId() as number;

        expect(savedId).not.toBeNull();
        expect(() => {
            bloc.setId(savedId + 1);
        }).toThrow('Cannot change ID on existing record');
    });
});
