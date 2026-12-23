/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ConnectionProvider } from '@blackcube/active-record';
import { Connection, type Param } from '@blackcube/query';
import { QueryExpressions } from '../../src/helpers/query-expressions';
import { fixture } from './fixture-helper';

/**
 * A table of dcore as the migrations of the PHP create it: its statement, and the rows the migrations write in it.
 */
interface IMeasuredTable {
    name: string;
    create: string;
    rows: Array<Record<string, string | null>>;
}

/**
 * What the PHP gave for the tables of dcore (`php-tables.json`): the migrations were played with a table prefix,
 * and each table was described by the server.
 */
interface IMeasuredTables {
    prefix: string;
    tables: IMeasuredTable[];
}

/**
 * The prefix of the tables of the suite: `{{%slugs}}` is `nodeDcore_slugs`, beside the `slugs` of the PHP that the
 * test base holds and that the suite leaves alone.
 */
export const TABLE_PREFIX = 'nodeDcore_';

/**
 * A connection to the test database whose tables carry the prefix of the suite.
 */
export function dcoreConnection(): Connection {
    const connection = new Connection({ url: process.env.DB_URL as string, tablePrefix: TABLE_PREFIX });

    QueryExpressions.register(connection);

    return connection;
}

/**
 * Drop the tables of dcore of the suite and create them again, with the rows the migrations write: the wildcard
 * host, the languages, the built-in elastic schemas and their mappings. A column of bits takes a number.
 */
export async function resetDcoreTables(connection: Connection): Promise<void> {
    const measured = await fixture<IMeasuredTables>('php-tables.json');

    await connection.createCommand('SET FOREIGN_KEY_CHECKS = 0').execute();

    for (const table of measured.tables) {
        await connection.createCommand(`DROP TABLE IF EXISTS \`${table.name}\``).execute();
    }

    for (const table of measured.tables) {
        await connection.createCommand(table.create).execute();
        await insertRows(connection, table, table.rows);
    }

    await connection.createCommand('SET FOREIGN_KEY_CHECKS = 1').execute();
    connection.getSchema().refresh();
}

/**
 * Write rows into a table of the suite as the PHP read them from its own. A column of bits takes a number.
 */
async function insertRows(connection: Connection, table: IMeasuredTable, rows: Array<Record<string, string | number | null>>): Promise<void> {
    for (const row of rows) {
        const columns = Object.keys(row);
        const params: Record<string, Param> = {};

        columns.forEach((column, position) => {
            const value = row[column];
            const isBit = table.create.includes(`\`${column}\` bit(1)`) === true;

            params[`:v${position}`] = isBit === true && value !== null ? Number(value) : value;
        });

        await connection
            .createCommand(
                `INSERT INTO \`${table.name}\` (${columns.map((column) => `\`${column}\``).join(', ')}) VALUES (${columns.map((_column, position) => `:v${position}`).join(', ')})`,
                params,
            )
            .execute();
    }
}

/**
 * Write rows the PHP read from one of the tables of dcore into the same table of the suite, named without the prefix.
 */
export async function insertDcoreRows(connection: Connection, name: string, rows: Array<Record<string, string | number | null>>): Promise<void> {
    const measured = await fixture<IMeasuredTables>('php-tables.json');
    const table = measured.tables.find((candidate) => candidate.name === `${TABLE_PREFIX}${name}`) as IMeasuredTable;

    await insertRows(connection, table, rows);
}

/**
 * Give the cases of a suite the tables of dcore: a connection of the suite for the models, the tables dropped and
 * created again before each case, dropped after the last one.
 */
export function useDcoreTables(): void {
    let connection: Connection;

    beforeAll(() => {
        connection = dcoreConnection();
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
}

/**
 * Drop the tables of dcore of the suite.
 */
export async function dropDcoreTables(connection: Connection): Promise<void> {
    const measured = await fixture<IMeasuredTables>('php-tables.json');

    await connection.createCommand('SET FOREIGN_KEY_CHECKS = 0').execute();

    for (const table of measured.tables) {
        await connection.createCommand(`DROP TABLE IF EXISTS \`${table.name}\``).execute();
    }

    await connection.createCommand('SET FOREIGN_KEY_CHECKS = 1').execute();
}
