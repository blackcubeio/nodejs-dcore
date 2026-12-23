/**
 * @copyright 2010-2027 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ElasticSchema as ElasticSchemaModel } from '../models/elastic-schema';
import { AsEntity } from './entity.mixin';

/**
 * Front-office ElasticSchema: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\ElasticSchema`).
 */
export class ElasticSchema extends AsEntity(ElasticSchemaModel) {
}
