# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.1.0] - 2027-01-01

- `Type.isNoLanguage()` and `Type.setNoLanguage()`: the `noLanguage` column of `types`, added by `blackcube/dcore`
  2.1.0. On a base without the column it reads false.
- `HandlerDescriptor.isNoLanguage()`: what the type of the element says of it, carried by
  `HandlerDescriptorFactory`; false for a descriptor without a type. The port of `blackcube/dcore` 2.1.0.

## [1.0.1] - 2026-12-31

- `package.json` declares its keywords: `cms`, `blackcube`, `content`, `seo`, `json-schema`, `tree`.
- README: a Getting started section that links the starters, the Rust port under Related packages.
- The Blackcube packages are required in `^1.0`.

## [1.0.0] - 2026-12-23

Initial release, the port of `blackcube/dcore` 2.0.0.

- The 25 models of the CMS, each one as a Model and as an Entity, on `@blackcube/active-record`: trees, elastic
  properties, ordered blocs and authors, tags, translations, cascade deletion.
- The six scopes (`active`, `language`, `atDate`, `available`, `publishable`, `cache`), with the SQL of the PHP, and the
  cache of the results by table.
- Links, routes of the elements, handler descriptors, search by relevance, pagination, parameters per language.
- SEO: Xeo, JSON-LD, `robots.txt`, `sitemap.xml`, the markdown of a page, `llms.txt` and `llms-full.txt`, byte for byte
  the ones of the PHP. A menu node whose content or tag is not published is left out of `llms.txt`, with its
  descendants.
- The files of the contents.
- Not ported: the migrations and the upgrades of the database, the add-ons, the import and the export.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.
