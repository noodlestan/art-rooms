import type { LoggerAPI } from '@art-lib/logger';
import {
	type OperationsLog,
	createOperationsLog,
	createPipeSeparatedFormatter,
} from '@art-lib/operations';

export function createRoomsOperationsLog(logger: LoggerAPI): OperationsLog {
	return createOperationsLog(logger, {
		formatter: createPipeSeparatedFormatter(operation => [operation.operation, operation.text()]),
	});
}
