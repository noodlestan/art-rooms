import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createCommandContext } from '../../private/context/createCommandContext.js';
import type { OpencodeClient } from '../../private/opencode/types.js';

import { runListIdentities } from './runListIdentities.js';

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

describe('runListIdentities', () => {
	it('WHEN called it attaches and prints the empty identities stub result', async () => {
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

		const result = await runListIdentities(ctx, { json: true });

		expect(result).toEqual({ ok: true, identities: [] });
		expect(mocks.createOpencodeClient).toHaveBeenCalledWith(ctx.config);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(operationLogMock).toHaveBeenCalledTimes(1);
		expect(operationLogMock.mock.calls[0]?.[0]?.operation).toBe('list-identities');
		expect(stdoutWriteMock).toHaveBeenCalledWith('{"ok":true,"identities":[]}\n');
	});

	it('WHEN json is not requested it prints a human line', async () => {
		const attach = vi.fn(async () => ({
			version: '2.2.5',
			pid: 1,
			urls: [],
			paths: { tmp: '/tmp' },
		}));
		const client = { attach } as unknown as OpencodeClient;
		mocks.createOpencodeClient.mockReturnValue(client);
		const ctx = createCommandContext({}, 'quiet');

		await runListIdentities(ctx, { json: false });

		expect(stdoutWriteMock).toHaveBeenCalledWith('identities: none\n');
	});
});
