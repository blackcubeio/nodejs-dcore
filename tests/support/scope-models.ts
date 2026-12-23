/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    type AbstractActiveRecord,
    AbstractElasticActiveRecord,
    AbstractHazeltreeActiveRecord,
    AbstractHazeltreeElasticActiveRecord,
    type IModelSource,
    MagicActiveRecord,
} from '@blackcube/active-record';
import type { IScopedQuery } from '../../src/interfaces/query.interfaces';
import { ScopableQuery } from '../../src/models/scopable-query';

const TREE = '[[path]] VARCHAR(255), [[left]] DECIMAL(25,22), [[right]] DECIMAL(25,22), [[level]] INT';

const DATES = '[[dateStart]] DATETIME NULL, [[dateEnd]] DATETIME NULL';

const BASE = '[[id]] INT PRIMARY KEY AUTO_INCREMENT, [[name]] VARCHAR(255) NOT NULL';

const ACTIVE = '[[active]] TINYINT(1) NOT NULL DEFAULT 1';

const LANGUAGE = '[[languageId]] VARCHAR(6) NULL';

const ELASTIC = '[[elasticSchemaId]] BIGINT NULL, [[_extras]] TEXT';

/**
 * The tables of the test models of the scopes, with their columns: the ones the PHP was measured on
 * (`php-scopes.json`).
 */
export const SCOPE_TABLES: Record<string, string> = {
    '{{%nodeDcoreScopePlain}}': BASE,
    '{{%nodeDcoreScopeFlagged}}': `${BASE}, ${ACTIVE}, ${LANGUAGE}`,
    '{{%nodeDcoreScopeDated}}': `${BASE}, ${ACTIVE}, ${LANGUAGE}, ${DATES}`,
    '{{%nodeDcoreScopeNodes}}': `${BASE}, ${ACTIVE}, ${TREE}`,
    '{{%nodeDcoreScopeDatedNodes}}': `${BASE}, ${ACTIVE}, ${LANGUAGE}, ${DATES}, ${TREE}`,
    '{{%nodeDcoreScopeElastic}}': `${BASE}, ${ACTIVE}, ${DATES}, ${ELASTIC}`,
    '{{%nodeDcoreScopeElasticNodes}}': `${BASE}, ${ACTIVE}, ${DATES}, ${ELASTIC}, ${TREE}`,
};

/**
 * A model without an active flag, dates, a language, a tree nor elastic properties.
 */
export class Plain extends MagicActiveRecord {
    protected id?: number;

    protected name = '';

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    override tableName(): string {
        return '{{%nodeDcoreScopePlain}}';
    }
}

/**
 * A model with an active flag and a language.
 */
export class Flagged extends MagicActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected languageId: string | null = null;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    override tableName(): string {
        return '{{%nodeDcoreScopeFlagged}}';
    }
}

/**
 * A model with an active flag, a language and a window of dates.
 */
export class Dated extends MagicActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected languageId: string | null = null;

    protected dateStart: Date | null = null;

    protected dateEnd: Date | null = null;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    getDateEnd(): Date | null {
        return this.dateEnd;
    }

    getDateStart(): Date | null {
        return this.dateStart;
    }

    override tableName(): string {
        return '{{%nodeDcoreScopeDated}}';
    }
}

/**
 * A node of a tree with an active flag.
 */
export class Node extends AbstractHazeltreeActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    override tableName(): string {
        return '{{%nodeDcoreScopeNodes}}';
    }
}

/**
 * A node of a tree with an active flag, a language and a window of dates.
 */
export class DatedNode extends AbstractHazeltreeActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected languageId: string | null = null;

    protected dateStart: Date | null = null;

    protected dateEnd: Date | null = null;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    getDateEnd(): Date | null {
        return this.dateEnd;
    }

    getDateStart(): Date | null {
        return this.dateStart;
    }

    override tableName(): string {
        return '{{%nodeDcoreScopeDatedNodes}}';
    }
}

/**
 * A model with elastic properties, an active flag and a window of dates.
 */
export class ElasticDated extends AbstractElasticActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected dateStart: Date | null = null;

    protected dateEnd: Date | null = null;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    getDateEnd(): Date | null {
        return this.dateEnd;
    }

    getDateStart(): Date | null {
        return this.dateStart;
    }

    override tableName(): string {
        return '{{%nodeDcoreScopeElastic}}';
    }
}

/**
 * A node of a tree with elastic properties, an active flag and a window of dates.
 */
export class ElasticNode extends AbstractHazeltreeElasticActiveRecord {
    protected id?: number;

    protected name = '';

    protected active = true;

    protected dateStart: Date | null = null;

    protected dateEnd: Date | null = null;

    static override query<TModel extends AbstractActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): IScopedQuery<TModel> {
        return ScopableQuery.createFor(modelClass ?? this);
    }

    getDateEnd(): Date | null {
        return this.dateEnd;
    }

    getDateStart(): Date | null {
        return this.dateStart;
    }

    override tableName(): string {
        return '{{%nodeDcoreScopeElasticNodes}}';
    }
}
