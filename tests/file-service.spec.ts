/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { ElasticSchemaCache } from '@blackcube/active-record';
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { Dcore } from '../src/dcore';
import { ElasticSchemaKind } from '../src/enums/elastic-schema-kind.enums';
import { Bloc, Content, ContentBloc, ElasticSchema, GlobalXeo, Slug, Tag, Xeo } from '../src/models/index';
import { FileService } from '../src/services/file-service';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';
import { properties } from './support/elastic-helper';
import { fixture } from './support/fixture-helper';

/**
 * A step of the measure: what the call gave, and the files of the two filesystems after it, each with its content.
 */
interface IMeasuredStep {
    label: string;
    given: unknown;
    files: string[];
}

/**
 * What the PHP gave (`php-files.json`) for its FileService, step by step, on two local filesystems.
 */
interface IMeasure {
    steps: IMeasuredStep[];
}

/**
 * The FileService of blackcube/dcore has no Cest: the steps of the measure are replayed on a real database and on
 * two local filesystems made in a temporary folder, and give what the PHP gave. The ids of the rows are written
 * by their label, as the measure wrote them.
 */
dbDescribe('FileService', () => {
    useDcoreTables();

    let root: string;
    let service: FileService;
    let steps: IMeasuredStep[];
    let ids: Array<[string, string, number]>;

    const normalize = (value: unknown): unknown => {
        let normalized = value;

        if (Array.isArray(value) === true) {
            normalized = (value as unknown[]).map((item) => normalize(item));
        } else if (typeof value === 'object' && value !== null) {
            normalized = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
        } else if (typeof value === 'string') {
            normalized = ids.reduce((text, [label, directory, id]) => text.replace(new RegExp(`\\b${directory}/${id}(?![0-9])`, 'g'), `${directory}/<${label}>`), value);
        }

        return normalized;
    };

    /**
     * The files of the two filesystems, each with its content.
     */
    const tree = async (): Promise<string[]> => {
        const files: string[] = [];

        for (const [alias, directory] of [['@blfs', 'fs'], ['@bltmp', 'tmp']]) {
            for (const entry of await readdir(join(root, directory), { recursive: true, withFileTypes: true })) {
                if (entry.isFile() === true) {
                    const path = join(entry.parentPath, entry.name);

                    files.push(`${alias}/${relative(join(root, directory), path)} = ${(await readFile(path)).toString()}`);
                }
            }
        }

        return normalize(files.sort()) as string[];
    };

    const step = async (label: string, given: unknown): Promise<void> => {
        steps.push({ label, given: normalize(given), files: await tree() });
    };

    /**
     * An empty array of PHP is a list, whatever it stands for.
     */
    const phpArray = (values: Record<string, unknown>): unknown => (Object.keys(values).length === 0 ? [] : values);

    const createSchema = async (name: string, kind: ElasticSchemaKind, schema: string): Promise<ElasticSchema> => {
        const elasticSchema = new ElasticSchema();

        elasticSchema.setName(name);
        elasticSchema.setKind(kind);
        elasticSchema.setActive(true);
        elasticSchema.setSchema(schema);
        await elasticSchema.save();

        return elasticSchema;
    };

    const readSchemas = async (): Promise<void> => {
        await ElasticSchemaCache.clearSchemaCache();
        await ElasticSchemaCache.preloadAllSchemas();
    };

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), 'node-dcore-files-'));
        await mkdir(join(root, 'fs'));
        await mkdir(join(root, 'tmp'));
        service = new FileService(new FileProvider({
            filesystems: {
                '@blfs': { type: FilesystemType.LOCAL, path: join(root, 'fs') },
                '@bltmp': { type: FilesystemType.LOCAL, path: join(root, 'tmp') },
            },
        }));
        steps = [];
        ids = [];
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it('gives what the PHP gives, step by step', async () => {
        const measured = await fixture<IMeasure>('php-files.json');
        let plainSchemaId = 0;

        await Dcore.scope(async () => {
            // The wrappers of the provider.
            await service.write('@bltmp/note.txt', 'hello');
            await step('write, fileExists, read, mimeType', [
                await service.fileExists('@bltmp/note.txt'),
                await service.fileExists('@bltmp/none.txt'),
                (await service.read('@bltmp/note.txt')).toString(),
                await service.mimeType('@bltmp/note.txt'),
            ]);
            await step('isTempPath, canHandle, aliases', [
                service.isTempPath('@bltmp/x'),
                service.isTempPath('@blfs/x'),
                service.isTempPath('plain/x'),
                service.canHandle('@blfs/x'),
                service.canHandle('@bltmp/x'),
                service.canHandle('@other/x'),
                service.canHandle('http://x/y'),
                service.canHandle('plain/x'),
                service.getDefaultAlias(),
                service.getTempAlias(),
            ]);
            await service.delete('@bltmp/note.txt');
            await step('delete', await service.fileExists('@bltmp/note.txt'));
            await service.deleteDirectory('@blfs/nowhere');
            await service.write('@blfs/dir/a.txt', 'a');
            await service.write('@blfs/dir/sub/b.txt', 'b');
            await step('write in a directory', null);
            await service.deleteDirectory('@blfs/dir');
            await step('deleteDirectory', null);

            // The file fields of a schema.
            const schemas = {
                bloc: await createSchema('measured-files-bloc', ElasticSchemaKind.BLOC, '{"type":"object","properties":{"image":{"type":"string","format":"file"},"title":{"type":"string"},"gallery":{"type":"string","format":"files"},"legal":{"type":"string","format":"textarea"},"count":{"type":"integer"}}}'),
                page: await createSchema('measured-files-page', ElasticSchemaKind.PAGE, '{"type":"object","properties":{"title":{"type":"string"},"cover":{"type":"string","format":"file"}}}'),
                plain: await createSchema('measured-files-plain', ElasticSchemaKind.BLOC, '{"type":"object","properties":{"title":{"type":"string"}}}'),
                bare: await createSchema('measured-files-bare', ElasticSchemaKind.BLOC, '{"type":"object"}'),
            };

            plainSchemaId = schemas.plain.getId() as number;
            await step('fileFields', {
                bloc: await service.fileFields(schemas.bloc.getId() as number),
                page: await service.fileFields(schemas.page.getId() as number),
                plain: await service.fileFields(plainSchemaId),
                bare: await service.fileFields(schemas.bare.getId() as number),
                unknown: await service.fileFields(999999999),
            });
            schemas.plain.setSchema('{"type":"object","properties":{"title":{"type":"string"},"late":{"type":"string","format":"file"}}}');
            await schemas.plain.save();
            await readSchemas();
            await step('fileFields, read once', await service.fileFields(plainSchemaId));

            // The path of a model.
            const content = new Content();

            content.setName('Measured content');
            properties(content).elasticSchemaId = schemas.page.getId();
            properties(content).title = 'A title';
            properties(content).cover = '@bltmp/cover.jpg';
            await content.save();
            ids.push(['content', 'contents', content.getId() as number]);

            const tag = new Tag();

            tag.setName('Measured tag');
            properties(tag).elasticSchemaId = schemas.page.getId();
            properties(tag).cover = '@bltmp/missing.jpg';
            await tag.save();
            ids.push(['tag', 'tags', tag.getId() as number]);

            const bloc = new Bloc();

            properties(bloc).elasticSchemaId = schemas.bloc.getId();
            properties(bloc).title = 'A bloc';
            properties(bloc).image = '@bltmp/a.png';
            properties(bloc).gallery = '@bltmp/g1.jpg , @bltmp/missing.jpg,@blfs/already/there.jpg, ,http://x/y.png';
            await bloc.save();
            await content.attachBloc(bloc);
            ids.push(['bloc', 'blocs', bloc.getId() as number]);

            const plainBloc = new Bloc();

            properties(plainBloc).elasticSchemaId = schemas.bare.getId();
            await plainBloc.save();
            ids.push(['plainBloc', 'blocs', plainBloc.getId() as number]);

            const slug = new Slug();

            slug.setHostId(1);
            slug.setPath('measured-files');
            await slug.save();
            ids.push(['slug', 'slugs', slug.getId() as number]);

            const globalXeo = new GlobalXeo();

            globalXeo.setHostId(1);
            globalXeo.setKind('Organization');
            await globalXeo.readTableSchema();

            const pivot = await ContentBloc.query().andWhere({ contentId: content.getId(), blocId: bloc.getId() }).one() as ContentBloc;

            ids.push(['schema', 'elasticschemas', schemas.bloc.getId() as number]);

            await step('buildEntityPath', {
                content: FileService.buildEntityPath(content),
                tag: FileService.buildEntityPath(tag),
                bloc: FileService.buildEntityPath(bloc),
                slug: FileService.buildEntityPath(slug),
                schema: FileService.buildEntityPath(schemas.bloc),
                globalXeo: FileService.buildEntityPath(globalXeo),
                pivot: FileService.buildEntityPath(pivot)
                    .replace(new RegExp(`/contents/${content.getId()}/`), '/contents/<content>/')
                    .replace(new RegExp(`/blocs/${bloc.getId()}$`), '/blocs/<bloc>'),
            });

            // The files of an entity.
            const read = async (modelClass: typeof Content | typeof Tag | typeof Bloc, id: number | null, property: string): Promise<unknown> => {
                const found = await modelClass.query().andWhere({ id }).one() as object;

                return properties(found)[property];
            };

            await service.write('@bltmp/cover.jpg', 'cover');
            await service.processEntityFiles(content);
            await step('processEntityFiles', [properties(content).cover, await read(Content, content.getId(), 'cover')]);
            await service.processEntityFiles(content);
            await step('processEntityFiles, again', [properties(content).cover, await read(Content, content.getId(), 'cover')]);
            await service.processEntityFiles(tag);
            await step('processEntityFiles, the file is missing', [properties(tag).cover, await read(Tag, tag.getId(), 'cover')]);
            properties(tag).cover = '';
            await service.processEntityFiles(tag);
            await step('processEntityFiles, no value', [properties(tag).cover]);
            await service.processEntityFiles(slug);
            await step('processEntityFiles, no schema', null);

            // The files of a bloc.
            await service.write('@bltmp/a.png', 'a');
            await service.write('@bltmp/g1.jpg', 'g1');
            await service.write('@blfs/already/there.jpg', 'there');
            await step('extractFileValues, before', service.extractFileValues(bloc));
            await service.processBlocFiles(bloc, content);
            await step('processBlocFiles', [
                [properties(bloc).image, properties(bloc).gallery, properties(bloc).title],
                [await read(Bloc, bloc.getId(), 'image'), await read(Bloc, bloc.getId(), 'gallery')],
            ]);
            await service.processBlocFiles(bloc, content);
            await step('processBlocFiles, again', [properties(bloc).image, properties(bloc).gallery]);
            await service.processBlocFiles(plainBloc, tag);
            await step('processBlocFiles, no file field', phpArray(service.extractFileValues(plainBloc)));

            const initial = service.extractFileValues(bloc);

            await step('extractFileValues', initial);

            await service.duplicateBlocFiles(bloc, 'contents/99/blocs/77');
            await step('duplicateBlocFiles', [
                [properties(bloc).image, properties(bloc).gallery],
                [await read(Bloc, bloc.getId(), 'image'), await read(Bloc, bloc.getId(), 'gallery')],
            ]);
            await service.duplicateBlocFiles(plainBloc, 'contents/99/blocs/78');
            await step('duplicateBlocFiles, no file field', null);

            await service.deleteRemovedFiles(initial, { image: null, gallery: '@blfs/already/there.jpg' });
            await step('deleteRemovedFiles', null);
            await service.deleteRemovedFiles({ a: '@bltmp/missing.jpg, http://x/y.png ,@blfs/none.jpg', b: '', c: null }, {});
            await step('deleteRemovedFiles, nothing stored', null);

            await service.write(`@blfs/contents/${content.getId()}/blocs/${bloc.getId()}/left.txt`, 'left');
            await step('a file under the bloc', null);
            await service.deleteBlocFiles(bloc, content);
            await step('deleteBlocFiles', null);
            await service.deleteBlocFiles(bloc, content);
            await step('deleteBlocFiles, again', null);

            // The files of a model without elastic properties.
            const xeo = new Xeo();

            xeo.setImage('@bltmp/x.png');
            xeo.setTitle('A title, kept');
            await service.write('@bltmp/x.png', 'x');
            await service.processRegularFiles(xeo, ['image', 'title', 'description', 'nope'], 'tags/3/xeo/5');
            await step('processRegularFiles', [xeo.getImage(), xeo.getTitle(), xeo.getDescription()]);
            await service.processRegularFiles(xeo, ['image'], 'tags/3/xeo/6');
            await step('processRegularFiles, again', [xeo.getImage()]);
        });

        expect(steps.map(({ label }) => label)).toEqual(measured.steps.map(({ label }) => label));
        expect(steps).toEqual(measured.steps);

        // Outside the scope the fields are read again: the schema changed in the scope gives its new field.
        expect(await service.fileFields(plainSchemaId)).toEqual(['late']);
    });
});
