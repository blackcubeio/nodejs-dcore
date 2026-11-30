/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Parameter } from '../src/models/parameter';
import { dbDescribe } from './support/database-helper';
import { useDcoreTables } from './support/dcore-tables';

/**
 * `Models/ParameterCest` of blackcube/dcore, case for case, on a real database.
 */
dbDescribe('ParameterCest', () => {
    useDcoreTables();

    const saved = async (domain: string, name: string, value: string): Promise<Parameter> => {
        const parameter = new Parameter();

        parameter.setDomain(domain);
        parameter.setName(name);
        parameter.setValue(value);
        await parameter.save();

        return parameter;
    };

    it('testInsert', async () => {
        const parameter = await saved('app', 'site_name', 'My Website');

        expect(parameter.getDomain()).toBe('app');
        expect(parameter.getName()).toBe('site_name');
        expect(parameter.getDateCreate()).not.toBeNull();
    });

    it('testCompositePrimaryKey', async () => {
        await saved('mail', 'host', 'smtp.example.com');
        await saved('mail', 'port', '587');
        await saved('api', 'host', 'api.example.com');

        const found = await Parameter.query().andWhere({ domain: 'mail', name: 'host' }).one();

        expect(found?.getValue()).toBe('smtp.example.com');
    });

    it('testUpdate', async () => {
        const parameter = await saved('cache', 'ttl', '3600');

        parameter.setValue('7200');
        await parameter.save();

        expect(parameter.getValue()).toBe('7200');
        expect(parameter.getDateUpdate()).not.toBeNull();
    });

    it('testDelete', async () => {
        const parameter = await saved('temp', 'deletable', 'test');

        await parameter.delete();

        expect(await Parameter.query().andWhere({ domain: 'temp', name: 'deletable' }).one()).toBeNull();
    });

    it('testQueryByDomain', async () => {
        await saved('settings', 'opt1', 'val1');
        await saved('settings', 'opt2', 'val2');

        expect(await Parameter.query().andWhere({ domain: 'settings' }).all()).toHaveLength(2);
    });
});
