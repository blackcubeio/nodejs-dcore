# Files

`FileService` stores the files of the elastic properties of format `file` and `files`. An upload lands in the
temporary filesystem; saving the element moves it under the path of its owner:

```typescript
import { FileService } from '@blackcube/dcore';

const files = new FileService(fileProvider);

await files.processEntityFiles(content);          // @bltmp/cover.jpg → @blfs/contents/12/cover.jpg
await files.processBlocFiles(bloc, content);      // → @blfs/contents/12/blocs/40/photo.jpg
await files.duplicateBlocFiles(copy, 'contents/13/blocs/41');
await files.deleteRemovedFiles(before, after);    // stored files present before and gone after
await files.deleteBlocFiles(bloc, content);
```

`processRegularFiles(model, attributes, path)` does the same for plain columns such as the image of a Xeo, and
`FileService.buildEntityPath(model)` gives the path of a model: `contents/12`, `globalxeos/hosts/1/kinds/Organization`.
