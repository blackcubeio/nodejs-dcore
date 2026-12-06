/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPlainObject, phpJsonMembers } from '@blackcube/php-js-toolkit';
import { Expression, type IParams } from '@blackcube/query';
import { Dcore } from '../dcore';
import { Content as ContentEntity, Tag as TagEntity } from '../entities/index';
import { ElasticSchemaKind } from '../enums/elastic-schema-kind.enums';
import type { IScopedQuery } from '../interfaces/query.interfaces';
import { Bloc, Content as ContentModel, ContentBloc, ElasticSchema, Tag as TagModel, TagBloc } from '../models/index';

/**
 * Full-text search helper across elastic JSON fields with relevance scoring
 * (`Blackcube\Dcore\Helpers\SearchHelper`).
 *
 * Builds queries with occurrence-based relevance ranking on Content/Tag and their associated Blocs. Results are
 * ordered by total occurrence count (DESC).
 *
 * The searchable fields are read once for an HTTP request — once for the scope opened by `Dcore.scope()`: the PHP
 * keeps them in a static variable. Outside any scope they are read at each call.
 */
export class SearchHelper {
    /** The key the searchable fields are kept under, in the memory of a scope. */
    static readonly MEMORY_KEY = 'dcore.searchTextFields';

    /**
     * Return a Content query ranked by relevance.
     *
     * Scores occurrences across:
     * - Content.name (physical column)
     * - Content elastic text fields (Page + Common schemas)
     * - Bloc elastic text fields via ContentBloc pivot (correlated subquery)
     *
     * Results are ordered by total occurrence count (DESC). No pagination is applied. Publishability follows
     * `modelClass`: Entities apply the publishable scope, Models return every row.
     *
     * @param modelClass Content class to query (Entity by default = published only)
     */
    static async contentQuery(search: string, modelClass: typeof ContentModel = ContentEntity): Promise<IScopedQuery<ContentModel>> {
        const pageFields = await this.getPageTextFields();
        const blocFields = await this.getBlocTextFields();
        const occurrences = this.occurrenceCallback();
        const params: IParams = { ':search': search };

        await new modelClass().readTableSchema();

        const query = modelClass.query();
        const tableName = new modelClass().tableName();
        const contentScore = query.buildFormulae(occurrences, ['name', ...pageFields], params);
        let relevanceExpr: Expression;

        if (blocFields.length > 0) {
            await new Bloc().readTableSchema();

            const blocQuery = Bloc.query().alias('b');
            const blocScore = blocQuery.buildFormulae(occurrences, blocFields, params);

            const contentBlocsQuery = ContentBloc.query()
                .alias('cb')
                .select('cb.blocId')
                .andWhere({ 'cb.contentId': new Expression(`${tableName}.[[id]]`) });

            const blocScoreQuery = blocQuery
                .select(new Expression(`COALESCE(SUM(${String(blocScore)}), 0)`, params))
                .andWhere(['in', 'b.id', contentBlocsQuery]);

            relevanceExpr = new Expression(`(${String(contentScore)}) + :blocScore`, { ...params, ':blocScore': blocScoreQuery });
        } else {
            relevanceExpr = contentScore;
        }

        return query
            .addSelect([`${tableName}.*`, { relevance: relevanceExpr }])
            .having(['>', 'relevance', 0])
            .orderBy(new Expression('relevance DESC')) as IScopedQuery<ContentModel>;
    }

    /**
     * Return a Tag query ranked by relevance.
     *
     * Scores occurrences across:
     * - Tag.name (physical column)
     * - Tag elastic text fields (Page + Common schemas)
     * - Bloc elastic text fields via TagBloc pivot (correlated subquery)
     *
     * Results are ordered by total occurrence count (DESC). No pagination is applied. Publishability follows
     * `modelClass`: Entities apply the publishable scope, Models return every row.
     *
     * @param modelClass Tag class to query (Entity by default = published only)
     */
    static async tagQuery(search: string, modelClass: typeof TagModel = TagEntity): Promise<IScopedQuery<TagModel>> {
        const pageFields = await this.getPageTextFields();
        const blocFields = await this.getBlocTextFields();
        const occurrences = this.occurrenceCallback();
        const params: IParams = { ':search': search };

        await new modelClass().readTableSchema();

        const query = modelClass.query();
        const tableName = new modelClass().tableName();
        const tagScore = query.buildFormulae(occurrences, ['name', ...pageFields], params);
        let relevanceExpr: Expression;

        if (blocFields.length > 0) {
            await new Bloc().readTableSchema();

            const blocQuery = Bloc.query().alias('b');
            const blocScore = blocQuery.buildFormulae(occurrences, blocFields, params);

            const tagBlocsQuery = TagBloc.query()
                .alias('tb')
                .select('tb.blocId')
                .andWhere({ 'tb.tagId': new Expression(`${tableName}.[[id]]`) });

            const blocScoreQuery = blocQuery
                .select(new Expression(`COALESCE(SUM(${String(blocScore)}), 0)`, params))
                .andWhere(['in', 'b.id', tagBlocsQuery]);

            relevanceExpr = new Expression(`(${String(tagScore)}) + :blocScore`, { ...params, ':blocScore': blocScoreQuery });
        } else {
            relevanceExpr = tagScore;
        }

        return query
            .addSelect([`${tableName}.*`, { relevance: relevanceExpr }])
            .having(['>', 'relevance', 0])
            .orderBy(new Expression('relevance DESC')) as IScopedQuery<TagModel>;
    }

    /**
     * Text fields from Bloc + Common schemas (for Bloc search).
     */
    protected static async getBlocTextFields(): Promise<string[]> {
        return await this.getTextFields([ElasticSchemaKind.BLOC, ElasticSchemaKind.COMMON]);
    }

    /**
     * Text fields from Page + Common schemas (for Content/Tag direct search).
     */
    protected static async getPageTextFields(): Promise<string[]> {
        return await this.getTextFields([ElasticSchemaKind.PAGE, ElasticSchemaKind.COMMON]);
    }

    /**
     * Collect searchable text field names from all active elastic schemas, grouped by kind. Loaded once per request.
     *
     * The properties are read in the order the schema writes them, as the `json_decode()` of PHP gives them.
     */
    protected static async getTextFields(kinds: ElasticSchemaKind[]): Promise<string[]> {
        const memory = Dcore.memory();
        let cache = (memory?.get(this.MEMORY_KEY) ?? null) as Map<string, Set<string>> | null;

        if (cache === null) {
            cache = new Map<string, Set<string>>();

            const schemasQuery = ElasticSchema.query().andWhere({ active: true });

            for await (const schema of schemasQuery.each()) {
                const kind = schema.getKind();
                const parsed = phpJsonMembers(schema.getSchema() ?? '') ?? [];
                const properties = parsed.find((member) => member.key === 'properties');

                for (const { key, value } of properties === undefined ? [] : phpJsonMembers(properties.encoded) ?? []) {
                    const def = isPlainObject(value) === true ? value : {};
                    const format = def.format ?? null;

                    if ((def.type ?? '') === 'string' && (format === null || ['textarea', 'wysiwyg'].includes(format as string) === true)) {
                        const names = cache.get(kind) ?? new Set<string>();

                        names.add(key);
                        cache.set(kind, names);
                    }
                }
            }

            memory?.set(this.MEMORY_KEY, cache);
        }

        const fields = new Set<string>();

        for (const kind of kinds) {
            for (const name of cache.get(kind) ?? []) {
                fields.add(name);
            }
        }

        return [...fields];
    }

    /**
     * Occurrence counting callback for buildFormulae.
     *
     * Counts how many times the :search param appears in a column value.
     */
    protected static occurrenceCallback(): (column: string) => string {
        return (column: string) => `(CHAR_LENGTH(LOWER(COALESCE(${column}, ''))) `
            + `- CHAR_LENGTH(REPLACE(LOWER(COALESCE(${column}, '')), LOWER(:search), ''))) `
            + '/ CHAR_LENGTH(:search)';
    }
}
