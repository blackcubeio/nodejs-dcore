/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Bloc } from '../src/models/index';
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
