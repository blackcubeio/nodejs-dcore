# SEO

```typescript
import { ElasticMdService, JsonLdBuilder, LlmsService, MdService, RobotsService, SitemapService, Xeo } from '@blackcube/dcore';

const xeo = await Xeo.from(slug.getId());                      // or Xeo.from(content)
const jsonLds = await new JsonLdBuilder().build(slug.getId(), 'www.example.com');

const robots = await new RobotsService().generate(host);
const sitemap = await new SitemapService().generate(host, 'www.example.com', 'https');

const elasticMd = new ElasticMdService();
const page = await new MdService(elasticMd).generate(host, 'www.example.com', 'about', 'https');
const llms = await new LlmsService(elasticMd).generate('https', 'www.example.com', 'en');
const llmsFull = await new LlmsService(elasticMd).generateFull('https', 'www.example.com', 'en');
```

| | |
|---|---|
| `Xeo.from(slugId or element)` | `null` without a slug; title, description, image, `noIndex`, `noFollow`, keywords, canonical link, `og`, `twitter` when the Xeo of the slug is active; `alternates`: the element and its translations that have a language and a slug |
| `JsonLdBuilder.build(slugId, host)` | nothing without an active Xeo; one graph: Organization, WebSite, the type of the page, FAQ, images, videos. The global entry of the host, else the one of the host 1 |
| `RobotsService.generate(host)` | the `rawData` of the active `Robots` entry of the host, else `null` |
| `SitemapService.generate(host, hostname, scheme)` | the published contents and tags whose slug and sitemap are active, then the URLs of the `Sitemap` entry of the host; `null` without a URL |
| `MdService.generate(host, hostname, path, scheme)` | the markdown of the element behind a path — the `path` of its slug, as it is stored —, `null` without one |
| `ElasticMdService.renderMarkdown(model, scheme, hostname)` | the `mdMapping` template of each schema, line by line; stored images by their public URL, internal links absolute |
| `LlmsService.generate`, `generateFull` | `llms.txt` and `llms-full.txt` from the tree of `LlmMenu` and the parameters `PROJECT` / `NAME` and `PROJECT` / `SUMMARY` |

For the same database, `robots.txt`, `sitemap.xml`, the markdown of a page, `llms.txt`, `llms-full.txt` and the
JSON-LD are the ones of the PHP, byte for byte; the pictures bear the same names in the cache folder.

## llms.txt

The tree of `LlmMenu` is written under the parameters `PROJECT` / `NAME` and `PROJECT` / `SUMMARY`, read in the
language of the root that is served (`NAME.FR`, `SUMMARY.FR`), else in their plain form. A node of level 2 is a
section heading; a node linked to a content or a tag is a link to its markdown version.

A node linked to a content or a tag that is not published, or whose slug is not active, is left out with the nodes
under it. A node of level 2 linked to nothing stays: it is the heading of the nodes under it.
