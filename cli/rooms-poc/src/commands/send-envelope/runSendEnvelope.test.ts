import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createCommandContext } from '../../private/context/createCommandContext.js';
import type { OpencodeClient } from '../../private/opencode/types.js';

import { runSendEnvelope } from './runSendEnvelope.js';

const mocks = vi.hoisted(() => ({
	createOpencodeClient: vi.fn(),
}));

vi.mock('../../private/opencode/createOpencodeClient.js', () => ({
	createOpencodeClient: mocks.createOpencodeClient,
}));

const stdoutWriteMock = vi.fn<(chunk: string) => void>();
const stdoutWriteSpy = vi.spyOn(process.stdout, 'write').mockImplementation(chunk => {
	stdoutWriteMock(String(chunk));
	return true;
});
const stderrWriteMock = vi.fn<(chunk: string) => void>();
const stderrWriteSpy = vi.spyOn(process.stderr, 'write').mockImplementation(chunk => {
	stderrWriteMock(String(chunk));
	return true;
});

beforeEach(() => {
	stdoutWriteMock.mockClear();
	stderrWriteMock.mockClear();
	mocks.createOpencodeClient.mockReset();
});

afterAll(() => {
	stdoutWriteSpy.mockRestore();
	stderrWriteSpy.mockRestore();
});

describe('runSendEnvelope', () => {
	it('WHEN called it attaches and prints the not-implemented INVALID_PARAMS result', async () => {
		const attach = vi.fn(async () => ({
			version: '2.2.5',
			pid: 1,
			urls: [],
			paths: { tmp: '/tmp' },
		}));
		const client = { attach } as unknown as OpencodeClient;
		mocks.createOpencodeClient.mockReturnValue(client);
		const ctx = createCommandContext({}, 'quiet');
		const operationLogMock = vi.spyOn(ctx.operations, 'log');

		const result = await runSendEnvelope(ctx, {
			to: 'alpha',
			from: 'beta',
			content: 'hello',
			queue: false,
			timeout: 30,
			json: true,
		});

		expect(result).toEqual({
			ok: false,
			error: {
				code: 'INVALID_PARAMS',
				message: 'send envelope is not implemented until iteration 3.',
			},
		});
		expect(mocks.createOpencodeClient).toHaveBeenCalledWith(ctx.config);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(operationLogMock).toHaveBeenCalledTimes(1);
		expect(operationLogMock.mock.calls[0]?.[0]?.operation).toBe('send-envelope');
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
	});
});
