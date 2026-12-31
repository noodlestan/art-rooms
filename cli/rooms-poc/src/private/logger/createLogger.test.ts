import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createLogger } from './createLogger.js';

const stderrWriteMock = vi.fn<(chunk: string) => void>();
const stderrWriteSpy = vi.spyOn(process.stderr, 'write').mockImplementation(chunk => {
	stderrWriteMock(String(chunk));
	return true;
});

beforeEach(() => {
	stderrWriteMock.mockClear();
});

afterAll(() => stderrWriteSpy.mockRestore());

describe('createLogger', () => {
	it('WHEN the mode is normal it writes logger message text to stderr', () => {
		const logger = createLogger();

		logger.log({ level: 'info', text: 'boot', ts: Date.now() });
		logger.setOutputMode('normal');

		expect(stderrWriteMock).toHaveBeenCalledWith('boot\n');
	});

	it('WHEN the mode is silent it filters debug messages', () => {
		const logger = createLogger();

		logger.log({ level: 'debug', text: 'boot', ts: Date.now() });
		logger.setOutputMode('quiet');

		expect(stderrWriteMock).not.toHaveBeenCalled();
	});
});
