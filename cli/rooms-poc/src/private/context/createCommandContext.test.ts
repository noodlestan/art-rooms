import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createCommandContext } from './createCommandContext.js';

const stderrWriteMock = vi.fn<(chunk: string) => void>();
const stderrWriteSpy = vi.spyOn(process.stderr, 'write').mockImplementation(chunk => {
	stderrWriteMock(String(chunk));
	return true;
});

beforeEach(() => {
	stderrWriteMock.mockClear();
});

afterAll(() => stderrWriteSpy.mockRestore());

describe('createCommandContext', () => {
	it('WHEN no mode is given it defaults to normal and filters the pending boot operation', () => {
		const ctx = createCommandContext({});

		expect(ctx.config.expectedVersion).toBe('2.2.5');
		expect(stderrWriteMock).not.toHaveBeenCalled();
	});

	it('WHEN quiet is given it drops the boot operation', () => {
		createCommandContext({}, 'quiet');

		expect(stderrWriteMock).not.toHaveBeenCalled();
	});

	it('WHEN verbose is given it prints the boot operation to stderr', () => {
		createCommandContext({}, 'verbose');

		expect(stderrWriteMock).toHaveBeenCalledTimes(1);
		expect(stderrWriteMock.mock.calls[0]?.[0]).toContain('boot');
	});

	it('WHEN options are given it resolves them into the context config', () => {
		const ctx = createCommandContext(
			{
				server: 'http://127.0.0.1:4096',
				endpoint: 'http://127.0.0.1:49000',
				expectedVersion: '2.2.6',
				timeout: 9,
			},
			'quiet',
		);

		expect(ctx.config.serverUrl).toBe('http://127.0.0.1:4096');
		expect(ctx.config.endpoint).toBe('http://127.0.0.1:49000');
		expect(ctx.config.expectedVersion).toBe('2.2.6');
		expect(ctx.config.confirmationTimeoutSeconds).toBe(9);
	});
});
