/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpStrtoupper } from '@blackcube/php-js-toolkit';
import { Dcore } from '../dcore';
import { Parameter } from '../models/index';

/**
 * Read access to the parameters by domain and name, loaded once and kept in memory
 * (`Blackcube\Dcore\Helpers\ParameterHelper`).
 *
 * A parameter may be given per language: the name then ends with a dot and the language id in upper case
 * (`SUMMARY.FR`). Asked with a language, the helper reads that name first and falls back to the plain one.
 *
 * The parameters are read once for an HTTP request — once for the scope opened by `Dcore.scope()`: the PHP keeps
 * them in a static property. Outside any scope they are read at each call.
 */
export class ParameterHelper {
    /** The key the parameters are kept under, in the memory of a scope. */
    static readonly MEMORY_KEY = 'dcore.parameters';

    static async get(domain: string, name: string, languageId: string | null = null): Promise<string | null> {
        const parameters = await this.init();
        let value: string | null = null;

        if (languageId !== null) {
            value = parameters.get(domain)?.get(`${name}.${phpStrtoupper(languageId)}`) ?? null;
        }

        if (value === null) {
            value = parameters.get(domain)?.get(name) ?? null;
        }

        return value;
    }

    /**
     * The values of the parameters, by domain then by name.
     */
    protected static async init(): Promise<Map<string, Map<string, string | null>>> {
        const memory = Dcore.memory();
        let parameters = (memory?.get(this.MEMORY_KEY) ?? null) as Map<string, Map<string, string | null>> | null;

        if (parameters === null) {
            parameters = new Map<string, Map<string, string | null>>();

            const parametersQuery = Parameter.query();

            for await (const parameter of parametersQuery.each()) {
                const domain = parameters.get(parameter.getDomain()) ?? new Map<string, string | null>();

                domain.set(parameter.getName(), parameter.getValue());
                parameters.set(parameter.getDomain(), domain);
            }

            memory?.set(this.MEMORY_KEY, parameters);
        }

        return parameters;
    }
}
