/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ElasticSchema, ElasticSchemaCache } from '@blackcube/active-record';

/**
 * The properties of a model that TypeScript does not know: its elastic properties, read and written by their name.
 */
export function properties(model: object): Record<string, unknown> {
    return model as Record<string, unknown>;
}

/**
 * Write an elastic schema, as the Cests of the PHP do with the `ElasticSchema` of blackcube/active-record, and read
 * the schemas again: in the PHP a model reads them when it needs them, here reading them is a promise.
 */
export async function createElasticSchema(name: string, schema: string): Promise<ElasticSchema> {
    const elasticSchema = new ElasticSchema();

    elasticSchema.setName(name);
    elasticSchema.setSchema(schema);
    await elasticSchema.save();
    await ElasticSchemaCache.clearSchemaCache();
    await ElasticSchemaCache.preloadAllSchemas();

    return elasticSchema;
}
