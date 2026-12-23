/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { IHazeltreeQuery } from '@blackcube/active-record';
import { PHP_ASCII_SPACE, phpTrim } from '@blackcube/php-compat';
import { LlmMenu } from '../../entities/index';
import { ParameterHelper } from '../../helpers/parameter-helper';
import type { IScopedQuery } from '../../interfaces/query.interfaces';
import type { BaseSlug } from '../../models/base-slug';
import type { BaseXeo } from '../../models/base-xeo';
import type { Content, LlmMenu as LlmMenuModel, Tag } from '../../models/index';
import type { ElasticMdService } from '../elastic-md-service';

/**
 * Generates llms.txt and llms-full.txt content from LlmMenu tree (`Blackcube\Dcore\Services\Xeo\LlmsService`).
 *
 * Rendering rules per node:
 * - Level 2:
 *     ## <displayName>
 *   <displayName> = node.name, with fallback to the title of the linked content/tag when trim(name) is empty.
 *
 * - Every node whose linked content/tag has an active slug:
 *     - [<node.name>](<slug.md>): <description>
 *
 * A node linked to a content/tag that its query does not return (not published) or that has no active slug is left
 * out, with its descendants. A node linked to nothing is a heading.
 *
 * Full mode appends the inlined markdown of the linked content/tag after the node's lines.
 *
 * The document opens with the parameters PROJECT / NAME and PROJECT / SUMMARY, read in the language of the
 * root that is served (`NAME.FR`, `SUMMARY.FR`), else in their plain form.
 *
 * Returns null when no root LlmMenu exists.
 */
export class LlmsService {
    /** A heading of level 1 to 5 at the start of a line, with the space that follows it. */
    protected static readonly SHIFTED_HEADING = new RegExp(`(?<![^\\n])(#{1,5})${PHP_ASCII_SPACE}`, 'g');

    protected static readonly HEADING = new RegExp(`^(#+)${PHP_ASCII_SPACE}`);

    constructor(
        protected readonly elasticMdService: ElasticMdService,
    ) {
    }

    /**
     * Generate llms.txt — navigation with links to .md pages.
     */
    async generate(scheme: string, hostname: string, languageId: string | null = null): Promise<string | null> {
        return await this.generateAll(scheme, hostname, false, languageId);
    }

    /**
     * Generate llms-full.txt — navigation with full markdown content inlined per node.
     */
    async generateFull(scheme: string, hostname: string, languageId: string | null = null): Promise<string | null> {
        return await this.generateAll(scheme, hostname, true, languageId);
    }

    protected async buildSlugUrl(entity: Content | Tag, scheme: string, hostname: string): Promise<string | null> {
        let slugUrl: string | null = null;
        const slug = await entity.getSlugQuery().one() as BaseSlug | null;

        if (slug !== null && slug.isActive() === true) {
            const href = (await slug.getLink()).withTemplate('host', hostname).getHref();

            slugUrl = `${scheme}:${href}.md`;
        }

        return slugUrl;
    }

    protected async displayName(node: LlmMenuModel, entity: Content | Tag | null): Promise<string | null> {
        let displayName: string | null = null;
        const name = node.getName() as string | null;

        if (name !== null && phpTrim(name) !== '') {
            displayName = name;
        } else if (entity !== null) {
            displayName = await this.linkText(entity);
        }

        return displayName;
    }

    /**
     * Select the single level-1 root for the current language.
     *
     * A root carries no languageId of its own — its language comes from the linked
     * content/tag. Falls back to the first root (natural order) when no linked entity
     * matches the locale.
     */
    protected async findRoot(languageId: string | null): Promise<LlmMenuModel | null> {
        const rootsQuery = (LlmMenu.query().andWhere({ level: 1 }) as IScopedQuery<LlmMenuModel> & IHazeltreeQuery)
            .natural();

        let fallback: LlmMenuModel | null = null;
        let matchedRoot: LlmMenuModel | null = null;

        for await (const root of rootsQuery.each()) {
            if (fallback === null) {
                fallback = root as LlmMenuModel;
            }
            if (matchedRoot === null && languageId !== null) {
                const entity = await this.linkedEntity(root as LlmMenuModel);

                if (entity !== null && entity.getLanguageId() === languageId) {
                    matchedRoot = root as LlmMenuModel;
                }
            }
        }

        return matchedRoot ?? fallback;
    }

    protected async generateAll(scheme: string, hostname: string, full: boolean, languageId: string | null): Promise<string | null> {
        let content: string | null = null;
        const root = await this.findRoot(languageId);

        if (root !== null) {
            const rootEntity = await this.linkedEntity(root);
            const rootLanguageId = rootEntity !== null ? rootEntity.getLanguageId() : null;
            const projectName = await ParameterHelper.get('PROJECT', 'NAME', rootLanguageId);

            if (projectName !== null && phpTrim(projectName) !== '') {
                const lines = [`# ${phpTrim(projectName)}`];

                const summary = await ParameterHelper.get('PROJECT', 'SUMMARY', rootLanguageId);

                if (summary !== null && phpTrim(summary) !== '') {
                    lines.push('');
                    lines.push(`> ${phpTrim(summary)}`);
                }

                lines.push('');
                lines.push(await this.renderTree(root, scheme, hostname, full));

                content = lines.join('\n');
            }
        }

        return content;
    }

    protected async linkedEntity(node: LlmMenuModel): Promise<Content | Tag | null> {
        let entity: Content | Tag | null = null;

        if (node.getContentId() !== null) {
            entity = await node.getContentQuery().one() as Content | null;
        } else if (node.getTagId() !== null) {
            entity = await node.getTagQuery().one() as Tag | null;
        }

        return entity;
    }

    protected async linkText(entity: Content | Tag): Promise<string> {
        let text = entity.getName() as string;
        const slug = await entity.getSlugQuery().one() as BaseSlug | null;

        if (slug !== null) {
            const xeo = await slug.getXeoQuery().one() as BaseXeo | null;

            if (xeo !== null) {
                const title = xeo.getTitle();

                if (title !== null && phpTrim(title) !== '') {
                    text = title;
                }
            }
        }

        return text;
    }

    protected async renderEntityContent(entity: Content | Tag, scheme: string, hostname: string): Promise<string | null> {
        let content: string | null = null;
        const slug = await entity.getSlugQuery().one() as BaseSlug | null;

        if (slug !== null && slug.isActive() === true) {
            const md = await this.elasticMdService.renderMarkdown(entity, scheme, hostname);

            content = this.shiftHeadings(md);
        }

        return content;
    }

    /**
     * Render a node as `- [name](url): description`.
     *
     * Name is the menu node's name (falling back to the linked entity's title).
     * Description is the node description, falling back to the linked entity's title;
     * omitted when empty or identical to the name.
     */
    protected async renderLink(node: LlmMenuModel, entity: Content | Tag | null, linkUrl: string): Promise<string> {
        let name = node.getName() as string | null;

        if ((name === null || phpTrim(name) === '') && entity !== null) {
            name = await this.linkText(entity);
        }

        let line = `- [${name ?? ''}](${linkUrl})`;

        let description = node.getDescription();

        if ((description === null || phpTrim(description) === '') && entity !== null) {
            description = await this.linkText(entity);
        }
        if (description !== null && phpTrim(description) !== '' && phpTrim(description) !== phpTrim(name ?? '')) {
            line += `: ${phpTrim(description)}`;
        }

        return line;
    }

    /**
     * @param linkUrl the link of the entity, `null` when the node is linked to nothing
     */
    protected async renderNode(
        node: LlmMenuModel,
        entity: Content | Tag | null,
        linkUrl: string | null,
        scheme: string,
        hostname: string,
        full: boolean,
    ): Promise<string[]> {
        const lines: string[] = [];

        const level = node.getLevel();

        if (level === 2) {
            const displayName = await this.displayName(node, entity);

            if (displayName !== null && displayName !== '') {
                lines.push(`## ${displayName}`);
            }
        }

        if (linkUrl !== null) {
            lines.push(await this.renderLink(node, entity, linkUrl));
        }

        if (full === true && entity !== null) {
            const inlined = await this.renderEntityContent(entity, scheme, hostname);

            if (inlined !== null) {
                if (lines.length > 0) {
                    lines.push('');
                }
                lines.push(inlined);
            }
        }

        return lines;
    }

    protected async renderTree(root: LlmMenuModel, scheme: string, hostname: string, full: boolean): Promise<string> {
        const lines: string[] = [];

        const treeQuery = root.relativeQuery()
            .children()
            .includeDescendants()
            .includeSelf()
            .natural();

        let hiddenPath: string | null = null;

        for await (const node of treeQuery.each()) {
            const nodePath = node.getPath() ?? '';

            if (hiddenPath === null || nodePath.startsWith(`${hiddenPath}.`) === false) {
                const entity = await this.linkedEntity(node);
                const linkUrl = entity !== null ? await this.buildSlugUrl(entity, scheme, hostname) : null;
                const linked = node.getContentId() !== null || node.getTagId() !== null;

                hiddenPath = linked === true && linkUrl === null ? nodePath : null;
                if (hiddenPath === null) {
                    const nodeLines = await this.renderNode(node, entity, linkUrl, scheme, hostname, full);

                    if (nodeLines.length > 0) {
                        if (lines.length > 0 && (full === true || nodeLines[0].startsWith('#') === true)) {
                            lines.push('');
                        }
                        lines.push(...nodeLines);
                    }
                }
            }
        }

        lines.push('');

        return lines.join('\n');
    }

    /**
     * The headings of a markdown two levels down; a section that falls beyond the sixth level goes with its text.
     */
    protected shiftHeadings(md: string): string {
        const shifted = md.replace(LlmsService.SHIFTED_HEADING, '##$1 ');

        const lines: string[] = [];
        let skipping = false;

        for (const line of shifted.split('\n')) {
            const matches = LlmsService.HEADING.exec(line);

            if (matches !== null) {
                skipping = matches[1].length > 6;
            }
            if (skipping === false) {
                lines.push(line);
            }
        }

        return lines.join('\n');
    }
}
