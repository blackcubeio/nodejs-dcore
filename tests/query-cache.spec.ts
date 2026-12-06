/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConnectionProvider, ElasticSchemaCache, MemoryCache } from '@blackcube/active-record';
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import type { Connection } from '@blackcube/query';
import { Dcore } from '../src/dcore';
import { XeoBloc as EntityXeoBloc } from '../src/entities/index';
import { Bloc, ElasticSchema, Slug, Xeo, XeoBloc } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { dcoreConnection, dropDcoreTables, resetDcoreTables } from './support/dcore-tables';

/**
 * `Models/QueryCacheCest` of blackcube/dcore, on a real database: an Entity query kept in the cache and read again
 * after a write of the same request sees the written row. The request of the PHP is a scope here, and the cache the
 * Cest binds is the one given to `Dcore.configure()`.
 *
 * The Cest writes the pivot by `$xeo->attachBloc($bloc, 0)`. On a xeo without a bloc that method saves one `XeoBloc`
 * of order 1 (`OrderedManagementTrait::attachOrdered()`): the case saves that pivot itself.
 */
dbDescribe('QueryCacheCest', () => {
    let connection: Connection;
    let fileProvider: FileProvider;
    let directory: string;

    beforeAll(async () => {
        connection = dcoreConnection();
        directory = await mkdtemp(join(tmpdir(), 'node-dcore-query-cache-'));
        fileProvider = new FileProvider({
            filesystems: {
                '@blfs': { type: FilesystemType.LOCAL, path: join(directory, 'files') },
                '@bltmp': { type: FilesystemType.LOCAL, path: join(directory, 'tmp') },
            },
        });
    });

    beforeEach(async () => {
        await resetDcoreTables(connection);
        Dcore.configure({ connection, fileProvider, cache: new MemoryCache() });
    });

    afterAll(async () => {
        await dropDcoreTables(connection);
        Dcore.clear();
        ConnectionProvider.clear();
        await connection.close();
        await rm(directory, { recursive: true, force: true });
    });

    it('entityQuerySeesTheWritesOfTheSameRequest', async () => {
        await Dcore.scope(async () => {
            const slug = new Slug();

            slug.setPath(`/xeo-cache-${randomUUID()}`);
            await slug.save();

            const xeo = new Xeo();

            xeo.setSlugId(slug.getId() as number);
            await xeo.save();

            const xeoId = xeo.getId() as number;
            const schema = new ElasticSchema();

            schema.setName(`xeo-cache-schema-${randomUUID()}`);
            schema.setSchema('{"type":"object"}');
            await schema.save();
            // In the PHP a model reads the schemas when it needs them, here reading them is a promise.
            await ElasticSchemaCache.clearSchemaCache();
            await ElasticSchemaCache.preloadAllSchemas();

            const bloc = new Bloc();

            bloc.setElasticSchemaId(schema.getId());
            await bloc.save();

            const primed = await EntityXeoBloc.query().andWhere({ xeoId }).all();

            expect(primed).toHaveLength(0);

            const pivot = new XeoBloc();

            pivot.setXeoId(xeoId);
            pivot.setBlocId(bloc.getId() as number);
            pivot.setOrder(1);
            await pivot.save();

            const reRead = await EntityXeoBloc.query().andWhere({ xeoId }).all();

            expect(reRead).toHaveLength(1);
        });
    });
});
