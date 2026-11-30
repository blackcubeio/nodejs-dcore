/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { TypeElasticSchema as TypeElasticSchemaModel } from '../models/type-elastic-schema';
import { AsEntity } from './entity.mixin';

/**
 * Front-office TypeElasticSchema: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\TypeElasticSchema`).
 */
export class TypeElasticSchema extends AsEntity(TypeElasticSchemaModel) {
}
