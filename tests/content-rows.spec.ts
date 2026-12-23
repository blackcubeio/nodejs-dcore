/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { randomUUID } from 'node:crypto';
import { ConnectionProvider, ElasticSchemaCache } from '@blackcube/active-record';
import { Connection, type IStatementResult, type Param } from '@blackcube/query';
import { Bloc, Content, ContentBloc } from '../src/models/index';
import { dbDescribe } from './support/database-helper';
import { dropDcoreTables, insertDcoreRows, resetDcoreTables, TABLE_PREFIX } from './support/dcore-tables';
import { createElasticSchema, properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';

/**
 * What the PHP gave for `each()` on the blocs of a content: the id of the content, the ids of the blocs given, in
 * their order, and the statements sent to the server; with blocs, their ids in the order they were written.
 */
interface IMeasuredEach {
    content: number;
    given: number[];
    statements: string[];
    blocs?: number[];
}

/**
 * What the PHP gave (`php-content.json`) for `each()` on a relation that goes through a pivot, and for a content it
 * wrote: the rows as the server holds them, by table, the id of the content and what the model gives of it.
 */
interface IMeasure {
    each: Record<string, IMeasuredEach>;
    row: {
        rows: Record<string, Array<Record<string, string | number | null>>>;
        id: number;
        model: Record<string, unknown>;
    };
}

/**
 * A connection that keeps the statements it sends to the server, each with its values in it.
 */
class RecordingConnection extends Connection {
    statements: string[] = [];

    override async send(sql: string, params: Record<string, Param> = {}): Promise<IStatementResult> {
        this.statements.push(this.createCommand(sql, params).getRawSql());

        return await super.send(sql, params);
    }
}

/**
 * Whether a statement reads the rows of a table: the ones that read the schema of a table are not compared, the PHP
 * and the port do not read it at the same time.
 */
function isData(statement: string): boolean {
    return statement.startsWith('SHOW ') === false && statement.toUpperCase().includes('INFORMATION_SCHEMA') === false;
}

/**
 * A date as `format('Y-m-d H:i:s')` writes it in the PHP of the measure, whose time zone is UTC: a `DATETIME` is
 * read in UTC here (`@blackcube/query`).
 */
function formatted(date: Date | null): string | null {
    const two = (value: number): string => String(value).padStart(2, '0');

    return date === null
        ? null
        : `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`;
}

/**
 * Content on rows the PHP measured, on a real database: `each()` on a relation that goes through a pivot, and a row
 * of `contents` written by the PHP, read by the port.
 */
dbDescribe('the rows of a content, against the PHP', () => {
    let connection: RecordingConnection;

    beforeAll(() => {
        connection = new RecordingConnection({ url: process.env.DB_URL as string, tablePrefix: TABLE_PREFIX });
        ConnectionProvider.set(connection);
    });

    beforeEach(async () => {
        await resetDcoreTables(connection);
    });

    afterAll(async () => {
        await dropDcoreTables(connection);
        ConnectionProvider.clear();
        await connection.close();
    });

    /**
     * A content saved under the id the PHP gave its own: the statements carry the ids.
     */
    const createContent = async (id: number, name: string): Promise<Content> => {
        const content = new Content();

        content.setId(id);
        content.setName(name);
        content.setLanguageId('fr');
        await content.save();

        return content;
    };

    /**
     * What `each()` gives for the blocs of a content read from its table, and the statements it sends.
     */
    const played = async (id: number): Promise<{ given: Array<number | null>; statements: string[] }> => {
        const found = await Content.query().andWhere({ id }).one() as Content;
        const given: Array<number | null> = [];

        connection.statements = [];

        for await (const bloc of found.getBlocsQuery().each()) {
            given.push((bloc as Bloc).getId());
        }

        return { given, statements: connection.statements.filter(isData).map((statement) => statement.replaceAll(TABLE_PREFIX, '')) };
    };

    it('gives nothing and reads only the pivot for each() on the blocs of a content without a bloc, as the PHP', async () => {
        const measured = (await fixture<IMeasure>('php-content.json')).each['empty pivot'];

        await createContent(measured.content, 'Alone');

        expect(await played(measured.content)).toEqual({ given: measured.given, statements: measured.statements });
    });

    it('gives the blocs of a content in their order for each(), by the statements of the PHP', async () => {
        const measured = (await fixture<IMeasure>('php-content.json')).each['two blocs'];
        const schema = await createElasticSchema(`each-schema-${randomUUID()}`, '{"type":"object"}');
        const content = await createContent(measured.content, 'With blocs');
        const orders = [2, 1];

        for (const [position, id] of (measured.blocs as number[]).entries()) {
            const bloc = new Bloc();

            bloc.setId(id);
            properties(bloc).elasticSchemaId = schema.getId();
            await bloc.save();

            const pivot = new ContentBloc();

            pivot.setContentId(content.getId() as number);
            pivot.setBlocId(id);
            pivot.setOrder(orders[position]);
            await pivot.save();
        }

        expect(await played(measured.content)).toEqual({ given: measured.given, statements: measured.statements });
    });

    it('reads a row of contents written by the PHP as the PHP reads it', async () => {
        const measured = (await fixture<IMeasure>('php-content.json')).row;

        for (const [table, rows] of Object.entries(measured.rows)) {
            await insertDcoreRows(connection, table, rows);
        }

        await ElasticSchemaCache.clearSchemaCache();
        await ElasticSchemaCache.preloadAllSchemas();
        // No model wrote the table in this case: its schema is read before the first query.
        await new Content().readTableSchema();

        const found = await Content.query().andWhere({ id: measured.id }).one() as Content;
        const parent = await found.relativeQuery().parent().one() as Content;

        expect({
            id: found.getId(),
            name: found.getName(),
            slugId: found.getSlugId(),
            languageId: found.getLanguageId(),
            translationGroupId: found.getTranslationGroupId(),
            typeId: found.getTypeId(),
            active: found.isActive(),
            dateStart: formatted(found.getDateStart()),
            dateEnd: formatted(found.getDateEnd()),
            dateCreate: formatted(found.getDateCreate()),
            dateUpdate: formatted(found.getDateUpdate()),
            path: properties(found).path,
            level: properties(found).level,
            left: properties(found).left,
            right: properties(found).right,
            treePath: found.getTreePath(),
            elasticSchemaId: found.getElasticSchemaId(),
            data: found.getData(),
            email: properties(found).email,
            parent: parent.getName(),
        }).toEqual(measured.model);
    });
});
