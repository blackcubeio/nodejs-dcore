/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractActiveRecord, InvalidConfigError } from '@blackcube/active-record';
import { ModelKind } from './enums/model-kind.enums';
import type { IKinded, IRecordClass } from './interfaces/model.interfaces';

/**
 * The classes of records of dcore, by kind and by name: the Models and the Entities.
 *
 * A relation declared once, in a `BaseXxx`, gives records of the kind of the record it is read from — Entities from
 * an Entity, Models from a Model. The PHP works the class out from the namespace of the caller
 * (`ScopedQueryTrait::fqcn()`); here the caller asks the registry, by the name of the class:
 *
 *     getHostQuery(): ActiveQuery<Host> {
 *         return this.hasOne(Registry.sameKind<Host>(this, 'Host'), { id: 'hostId' });
 *     }
 *
 * The classes are named, not imported: two models that are related to each other do not import each other.
 */
export class Registry {
    protected static readonly classes = new Map<string, IRecordClass>();

    /**
     * The class of a kind and of a name.
     *
     * @throws InvalidConfigError when no class was registered under them
     */
    static get<TRecord extends AbstractActiveRecord = AbstractActiveRecord>(kind: ModelKind, name: string): IRecordClass<TRecord> {
        const recordClass = this.classes.get(`${kind}:${name}`);

        if (recordClass === undefined) {
            throw new InvalidConfigError(`No ${kind} is registered under the name '${name}'.`);
        }

        return recordClass as IRecordClass<TRecord>;
    }

    /**
     * Register the classes of a kind, each under its name.
     */
    static register(kind: ModelKind, classes: Record<string, IRecordClass>): void {
        for (const [name, recordClass] of Object.entries(classes)) {
            this.classes.set(`${kind}:${name}`, recordClass);
        }
    }

    /**
     * The class of a name, of the kind of a record: an Entity for an Entity, a Model for a Model.
     *
     * @throws InvalidConfigError when no class was registered under that name
     */
    static sameKind<TRecord extends AbstractActiveRecord = AbstractActiveRecord>(record: IKinded, name: string): IRecordClass<TRecord> {
        return this.get<TRecord>(record.isEntityKind() === true ? ModelKind.ENTITY : ModelKind.MODEL, name);
    }
}
