import { createLogger as createAtLibLogger } from '@art-lib/logger';
import type { LogWriter, LoggerAPI } from '@art-lib/logger';

const stderrLogWriter: LogWriter = message => {
	process.stderr.write(`${message.text}\n`);
};

export function createLogger(): LoggerAPI {
	return createAtLibLogger({ writer: stderrLogWriter });
}
