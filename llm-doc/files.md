# dcore — Files

`new FileService(fileProvider: FileProvider)` (`src/services/file-service.ts`) works over `@blackcube/fileprovider` (its `llm-doc` describes the aliases). Pass-through: `await fileExists(path)`, `await read(path): Buffer`, `await write(path, content)`, `await delete(path)`, `await deleteDirectory(path)` (only when the directory exists, `:91-95`), `await mimeType(path)`, `isTempPath(path)`, `canHandle(path)`, `getDefaultAlias()`, `getTempAlias()`.

## Storage layout

`FileService.buildEntityPath(entity): string` (static, `:48-72`): `<table>/<key>` for a single key (`contents/42`), `<table>/<column without Id>s/<value>/…` for a composite key (`globalxeos/hosts/1/kinds/Organization`). The table name is lowercased, without `{{%` `}}`. The table schema of the entity must have been read: a record read or saved has it.

| File of | Path under the default alias (`@blfs/`) |
|---|---|
| an elastic property of a Content / Tag / GlobalXeo | `<entity path>/<filename>` (`processEntityFiles()`) |
| a bloc of a Content / Tag | `<parent path>/blocs/<blocId>/<filename>` (`processBlocFiles()`), e.g. `contents/12/blocs/40/photo.jpg` |

## File fields

A file field is a property of the schema whose `format` is `file` or `files` (`:25`, `:346-361`). A value holds one path, or several separated by a comma — the spaces around it are left out when read, and `', '` is written back (`:30`, `:421`). `await fileFields(schemaId): string[]` reads a schema by id, once for a scope (`:184-222`).

## Operations

| Method | Behaviour |
|---|---|
| `await processEntityFiles(entity)` | each `@bltmp/…` value of a file field is moved to `<entity path>/<basename>`; a value already stored, or a temporary file that does not exist, is kept; `entity.save()` when something changed (`:274-299`, `:401-422`) |
| `await processBlocFiles(bloc, parentEntity)` | the same under `<parent path>/blocs/<blocId>/`; `bloc.save()` when something changed (`:243-268`) |
| `await processRegularFiles(model, attributes, basePath)` | the same through `get<Attribute>()` / `set<Attribute>()` of a plain model (the image of a Xeo); an attribute without both accessors is skipped; **no** `save()` (`:310-331`) |
| `await duplicateBlocFiles(bloc, basePath)` | each stored file (handled, not temporary, existing) is copied to `<basePath>/<basename>` and the values rewritten; `bloc.save()` when something was copied (`:122-158`) |
| `await deleteBlocFiles(bloc, parentEntity)` | deletes the directory `<parent path>/blocs/<blocId>` (`:85-89`) |
| `extractFileValues(bloc): Record<string, string \| null>` | field → value, to compare before and after a save (`:165-174`) |
| `await deleteRemovedFiles(initialValues, finalValues)` | deletes the stored files present before and absent after (`:104-115`) |

## The rule of an upload

```typescript
const files = new FileService(Dcore.fileProvider());

content.cover = '@bltmp/cover.jpg';           // what the upload posted
await content.save();
await files.processEntityFiles(content);      // → @blfs/contents/12/cover.jpg, saved again

const before = files.extractFileValues(bloc);
// … the bloc is changed and saved …
await files.processBlocFiles(bloc, content);  // → @blfs/contents/12/blocs/40/photo.jpg
await files.deleteRemovedFiles(before, files.extractFileValues(bloc));
```

The record is saved first: its path needs its key. A value that is not a temporary path is never moved. The public URL of a stored file is `await Dcore.cacheFile().from(path).getUrl()` (`@blackcube/fileprovider`).
