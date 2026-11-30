/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { SchemaSchema as SchemaSchemaModel } from '../models/schema-schema';
import { AsEntity } from './entity.mixin';

/**
 * Front-office SchemaSchema: queries limited to publishable rows and cached for one hour
 * (`Blackcube\Dcore\Entities\SchemaSchema`).
 */
export class SchemaSchema extends AsEntity(SchemaSchemaModel) {
}
