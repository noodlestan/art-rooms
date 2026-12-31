import type { OutputMode } from '@art-lib/logger';
import { createGenericOperation } from '@art-lib/operations';

import { loadRoomsConfig } from '../../config/loadRoomsConfig.js';
import type { RoomsConfigOptions } from '../../config/types.js';
import { createLogger } from '../logger/createLogger.js';

import { createRoomsOperationsLog } from './createRoomsOperationsLog.js';
import type { RoomsContext } from './types.js';

export function createCommandContext(
	options?: RoomsConfigOptions,
	mode?: OutputMode,
): RoomsContext {
	const logger = createLogger();
	const operations = createRoomsOperationsLog(logger);
	operations.log(createGenericOperation('boot'));
	const config = loadRoomsConfig(options);
	logger.setOutputMode(mode ?? 'normal');

	return {
		config,
		logger,
		operations,
	};
}
