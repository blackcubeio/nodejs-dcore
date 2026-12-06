/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { posix } from 'node:path';
import type { AbstractActiveRecord } from '@blackcube/active-record';
import type { FileProvider } from '@blackcube/fileprovider';
import { isPlainObject, PHP_ASCII_SPACE, phpStrtolower, phpUcfirst } from '@blackcube/php-js-toolkit';
import { Dcore } from '../dcore';
import { type Bloc, ElasticSchema } from '../models/index';

/**
 * Service for file operations and processing file fields in blocs/entities (`Blackcube\Dcore\Services\FileService`).
 * Wraps FileProvider for all file access. Moves files from @bltmp/ to @blfs/.
 *
 * The file fields of a schema are read once for an HTTP request — once for the scope opened by `Dcore.scope()`:
 * the PHP keeps them in a static property. Outside any scope they are read at each call.
 */
export class FileService {
    /** The key the file fields of the schemas are kept under, in the memory of a scope. */
    static readonly MEMORY_KEY = 'dcore.fileFields';

    protected static readonly FILE_FORMATS = ['file', 'files'];

    /**
     * What separates the files of a value: a comma, the spaces around it left out.
     */
    protected static readonly FILE_SEPARATOR = new RegExp(`${PHP_ASCII_SPACE}*,${PHP_ASCII_SPACE}*`);

    constructor(
        protected readonly fileProvider: FileProvider,
    ) {
    }

    /**
     * Build the filesystem path segment for an ActiveRecord entity.
     * Uses tableName() for the directory name and primaryKeyValues() for the path structure.
     *
     * Simple PK:    contents/42
     * Composite PK: globalxeos/hosts/1/kinds/Organization
     *
     * The schema of the table of the entity is read before: a model read or saved has it.
     *
     * @returns Path segment without prefix (e.g. 'contents/42')
     */
    static buildEntityPath(entity: AbstractActiveRecord): string {
        const tableName = entity.tableName();
        const entityDir = phpStrtolower(tableName.replace(/^[{}%]+|[{}%]+$/g, ''));

        const pkColumns = entity.primaryKey();
        const pkValues = entity.primaryKeyValues();
        let path: string;

        if (pkColumns.length === 1) {
            path = `${entityDir}/${String(pkValues[pkColumns[0]] ?? '')}`;
        } else {
            const segments = [entityDir];

            for (const column of pkColumns) {
                const fieldName = column.replace(/Id(?=\n?$)/, '');

                segments.push(`${phpStrtolower(fieldName)}s`);
                segments.push(String(pkValues[column] ?? ''));
            }

            path = segments.join('/');
        }

        return path;
    }

    canHandle(path: string): boolean {
        return this.fileProvider.canHandle(path);
    }

    async delete(path: string): Promise<void> {
        await this.fileProvider.delete(path);
    }

    /**
     * Delete all bloc files from @blfs/
     */
    async deleteBlocFiles(bloc: Bloc, parentEntity: AbstractActiveRecord): Promise<void> {
        const directory = `${this.fileProvider.getDefaultAlias()}/${FileService.buildEntityPath(parentEntity)}/${FileService.buildEntityPath(bloc)}`;

        await this.deleteDirectory(directory);
    }

    async deleteDirectory(path: string): Promise<void> {
        if (await this.fileProvider.directoryExists(path) === true) {
            await this.fileProvider.deleteDirectory(path);
        }
    }

    /**
     * Delete removed files by comparing initial and final values.
     * Only deletes @blfs/ files that were in initial but not in final.
     *
     * @param initialValues property name => file value(s)
     * @param finalValues property name => file value(s)
     */
    async deleteRemovedFiles(initialValues: Record<string, string | null>, finalValues: Record<string, string | null>): Promise<void> {
        const initialFiles = this.flattenFileValues(initialValues);
        const finalFiles = this.flattenFileValues(finalValues);

        const toDelete = initialFiles.filter((file) => finalFiles.includes(file) === false);

        for (const file of toDelete) {
            if (this.fileProvider.canHandle(file) === true && this.fileProvider.isTempPath(file) === false && await this.fileProvider.fileExists(file) === true) {
                await this.fileProvider.delete(file);
            }
        }
    }

    /**
     * Duplicate bloc files: copy @blfs/ source files to @blfs/{basePath}/{filename}
     * and update bloc properties to point to the new copies.
     * Saves the bloc if any file was duplicated.
     */
    async duplicateBlocFiles(bloc: Bloc, basePath: string): Promise<void> {
        const fileProperties = this.getFileProperties(bloc);
        const values = bloc as unknown as Record<string, unknown>;
        let isModified = false;

        for (const propertyName of fileProperties) {
            const currentValue = (values[propertyName] ?? null) as string | null;

            if (currentValue !== null && currentValue !== '') {
                const files = currentValue.split(FileService.FILE_SEPARATOR).filter((file) => file !== '');
                const newFiles: string[] = [];

                for (const file of files) {
                    const isStored = this.fileProvider.canHandle(file) === true
                        && this.fileProvider.isTempPath(file) === false
                        && await this.fileProvider.fileExists(file) === true;

                    if (isStored === true) {
                        const filename = posix.basename(file);
                        const targetPath = `${this.fileProvider.getDefaultAlias()}/${basePath}/${filename}`;

                        await this.fileProvider.copy(file, targetPath);
                        newFiles.push(targetPath);
                        isModified = true;
                    } else {
                        newFiles.push(file);
                    }
                }

                values[propertyName] = newFiles.join(', ');
            }
        }

        if (isModified === true) {
            await bloc.save();
        }
    }

    /**
     * Extract all file values from a bloc (for comparison before/after save).
     *
     * @returns property name => file value(s)
     */
    extractFileValues(bloc: Bloc): Record<string, string | null> {
        const fileProperties = this.getFileProperties(bloc);
        const values: Record<string, string | null> = {};

        for (const propertyName of fileProperties) {
            values[propertyName] = ((bloc as unknown as Record<string, unknown>)[propertyName] ?? null) as string | null;
        }

        return values;
    }

    async fileExists(path: string): Promise<boolean> {
        return await this.fileProvider.fileExists(path);
    }

    /**
     * File-carrying field names of an ElasticSchema, by id. Lazy-loaded and kept in the memory of the scope (few
     * schemas exist), so the query + parse happen once per schema.
     */
    async fileFields(schemaId: number): Promise<string[]> {
        const memory = Dcore.memory();
        let cache = (memory?.get(FileService.MEMORY_KEY) ?? null) as Map<number, string[]> | null;

        if (cache === null) {
            cache = new Map<number, string[]>();
            memory?.set(FileService.MEMORY_KEY, cache);
        }

        let fileFields = cache.get(schemaId) ?? null;

        if (fileFields === null) {
            fileFields = [];

            const elasticSchema = await ElasticSchema.query().andWhere({ id: schemaId }).one() as ElasticSchema | null;

            if (elasticSchema !== null) {
                const jsonSchema = elasticSchema.getSchema();

                if (jsonSchema !== null) {
                    let decoded: unknown = null;

                    try {
                        decoded = JSON.parse(jsonSchema);
                    } catch (error: unknown) {
                        decoded = null;
                    }

                    if (isPlainObject(decoded) === true) {
                        fileFields = this.fileFieldsFromSchema(decoded);
                    }
                }
            }

            cache.set(schemaId, fileFields);
        }

        return fileFields;
    }

    getDefaultAlias(): string {
        return this.fileProvider.getDefaultAlias();
    }

    getTempAlias(): string {
        return this.fileProvider.getTempAlias();
    }

    isTempPath(path: string): boolean {
        return this.fileProvider.isTempPath(path);
    }

    async mimeType(path: string): Promise<string> {
        return await this.fileProvider.mimeType(path);
    }

    /**
     * Process bloc files: move @bltmp/ -> @blfs/{parentPath}/blocs/{blocId}/
     */
    async processBlocFiles(bloc: Bloc, parentEntity: AbstractActiveRecord): Promise<void> {
        const fileProperties = this.getFileProperties(bloc);

        if (fileProperties.length > 0) {
            const basePath = `${FileService.buildEntityPath(parentEntity)}/${FileService.buildEntityPath(bloc)}`;
            const values = bloc as unknown as Record<string, unknown>;
            let isModified = false;

            for (const propertyName of fileProperties) {
                const currentValue = (values[propertyName] ?? null) as string | null;

                if (currentValue !== null && currentValue !== '') {
                    const newValue = await this.processFileValues(currentValue, basePath);

                    if (newValue !== currentValue) {
                        values[propertyName] = newValue;
                        isModified = true;
                    }
                }
            }

            if (isModified === true) {
                await bloc.save();
            }
        }
    }

    /**
     * Process entity files (direct elastic properties): move @bltmp/ -> @blfs/{entityPath}/
     * Works with any model with elastic properties (Tag, Content, GlobalXeo, etc.)
     */
    async processEntityFiles(entity: AbstractActiveRecord): Promise<void> {
        const fileProperties = this.getEntityFileProperties(entity);

        if (fileProperties.length > 0) {
            const basePath = FileService.buildEntityPath(entity);
            const values = entity as unknown as Record<string, unknown>;
            let isModified = false;

            for (const propertyName of fileProperties) {
                const currentValue = (values[propertyName] ?? null) as string | null;

                if (currentValue !== null && currentValue !== '') {
                    const newValue = await this.processFileValues(currentValue, basePath);

                    if (newValue !== currentValue) {
                        values[propertyName] = newValue;
                        isModified = true;
                    }
                }
            }

            if (isModified === true) {
                await entity.save();
            }
        }
    }

    /**
     * Process file fields on a regular model (without elastic properties).
     * Uses getter/setter methods to read/write attribute values.
     * Does NOT call save() - the caller is responsible for that.
     *
     * @param model The model with file properties (must have get{Attr}/set{Attr} methods)
     * @param attributes List of attribute names to process (e.g. ['image'])
     * @param basePath Base path without @blfs/ prefix (e.g. 'tags/3/xeo/5')
     */
    async processRegularFiles(model: object, attributes: string[], basePath: string): Promise<void> {
        const accessors = model as Record<string, unknown>;

        for (const attribute of attributes) {
            const getter = `get${phpUcfirst(attribute)}`;
            const setter = `set${phpUcfirst(attribute)}`;

            const hasAccessors = typeof accessors[getter] === 'function' && typeof accessors[setter] === 'function';

            if (hasAccessors === true) {
                const currentValue = ((accessors[getter] as () => unknown).call(model) ?? null) as string | null;

                if (currentValue !== null && currentValue !== '') {
                    const newValue = await this.processFileValues(currentValue, basePath);

                    if (newValue !== currentValue) {
                        (accessors[setter] as (value: string) => void).call(model, newValue);
                    }
                }
            }
        }
    }

    async read(path: string): Promise<Buffer> {
        return await this.fileProvider.read(path);
    }

    async write(path: string, content: string | Uint8Array): Promise<void> {
        await this.fileProvider.write(path, content);
    }

    /**
     * The file-carrying property names of a schema: the ones whose format is `file` or `files`.
     *
     * @param schema the JSON schema, decoded
     */
    protected fileFieldsFromSchema(schema: unknown): string[] {
        const fileFields: string[] = [];
        const properties = isPlainObject(schema) === true ? schema.properties : null;

        if (isPlainObject(properties) === true) {
            for (const [name, property] of Object.entries(properties)) {
                const format = isPlainObject(property) === true ? property.format ?? null : null;

                if (format !== null && FileService.FILE_FORMATS.includes(format as string) === true) {
                    fileFields.push(name);
                }
            }
        }

        return fileFields;
    }

    /**
     * The files of the values, in one list.
     */
    protected flattenFileValues(values: Record<string, string | null>): string[] {
        const files: string[] = [];

        for (const value of Object.values(values)) {
            if (value !== null && value !== '') {
                const parts = value.split(FileService.FILE_SEPARATOR).filter((part) => part !== '');

                for (const part of parts) {
                    files.push(part);
                }
            }
        }

        return files;
    }

    protected getEntityFileProperties(entity: object): string[] {
        const reader = entity as { getSchema?: () => { schema?: unknown } | null };
        let fileFields: string[] = [];

        if (typeof reader.getSchema === 'function') {
            fileFields = this.fileFieldsFromSchema(reader.getSchema()?.schema ?? null);
        }

        return fileFields;
    }

    protected getFileProperties(bloc: Bloc): string[] {
        return this.fileFieldsFromSchema(bloc.getSchema()?.schema ?? null);
    }

    /**
     * Process file value(s): move @bltmp/ files to @blfs/{basePath}/
     * Handles both single files and comma-separated file lists.
     */
    protected async processFileValues(value: string, basePath: string): Promise<string> {
        const files = value.split(FileService.FILE_SEPARATOR).filter((file) => file !== '');
        const finalFiles: string[] = [];

        for (const file of files) {
            if (this.fileProvider.isTempPath(file) === true) {
                const filename = posix.basename(file);
                const targetPath = `${this.fileProvider.getDefaultAlias()}/${basePath}/${filename}`;

                if (await this.fileProvider.fileExists(file) === true) {
                    await this.fileProvider.move(file, targetPath);
                    finalFiles.push(targetPath);
                } else {
                    finalFiles.push(file);
                }
            } else {
                finalFiles.push(file);
            }
        }

        return finalFiles.join(', ');
    }

}
