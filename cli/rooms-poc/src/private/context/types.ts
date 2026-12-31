import type { LoggerAPI } from '@art-lib/logger';
import type { OperationsLog } from '@art-lib/operations';

import type { RoomsConfig } from '../../config/types.js';

export type RoomsContext = {
	config: RoomsConfig;
	logger: LoggerAPI;
	operations: OperationsLog;
};
