import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createCommandContext } from '../../private/context/createCommandContext.js';

import { runListIdentities } from './runListIdentities.js';

const mocks = vi.hoisted(() => ({
	fetch: vi.fn(),
	spawn: vi.fn(),
	unref: vi.fn(),
}));

vi.mock('node:child_process', () => ({
	spawn: mocks.spawn,
}));

const stdoutWriteMock = vi.fn<(chunk: string) => void>();
const stdoutWriteSpy = vi.spyOn(process.stdout, 'write').mockImplementation(chunk => {
	stdoutWriteMock(String(chunk));
	return true;
});

function makeJsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' },
	});
}

function makeIdentitiesPayload() {
	return {
		ok: true,
		identities: [
			{
				identity: 'alpha',
				room: 'main',
				agent: 'build',
				model: 'provider/model',
				sessionId: 'ses_1',
				lastActivity: 1_700_000_000_000,
			},
		],
	};
}

beforeEach(() => {
	stdoutWriteMock.mockClear();
	mocks.fetch.mockReset();
	mocks.spawn.mockReset();
	mocks.unref.mockReset();
	mocks.spawn.mockReturnValue({
		unref: mocks.unref,
		once: (event: string, listener: () => void) => {
			if (event === 'spawn') {
				listener();
			}
		},
	});
	vi.stubGlobal('fetch', mocks.fetch);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

afterAll(() => {
	stdoutWriteSpy.mockRestore();
});

describe('runListIdentities', () => {
	it('WHEN the process is already healthy it lists identities without spawning', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const operationLogSpy = vi.spyOn(ctx.operations, 'log');
		const payload = makeIdentitiesPayload();
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			if (pathname === '/identities') {
				return makeJsonResponse(payload);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runListIdentities(ctx, { json: true });

		expect(result).toEqual(payload);
		expect(operationLogSpy).toHaveBeenCalledTimes(1);
		expect(operationLogSpy.mock.calls[0]?.[0]?.operation).toBe('list-identities');
		expect(mocks.spawn).not.toHaveBeenCalled();
		expect(mocks.unref).not.toHaveBeenCalled();
		expect(mocks.fetch.mock.calls.map(call => String(call[0]))).toEqual([
			`${ctx.config.endpoint}/health`,
			`${ctx.config.endpoint}/identities`,
		]);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(payload)}\n`);
	});

	it('WHEN the process is not running it starts it lazily and then lists identities', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const payload = makeIdentitiesPayload();
		let healthCalls = 0;
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				healthCalls += 1;
				if (healthCalls === 1) {
					return makeJsonResponse({ ok: false }, 503);
				}
				return makeJsonResponse({ ok: true });
			}
			if (pathname === '/identities') {
				return makeJsonResponse(payload);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runListIdentities(ctx, { json: true });

		expect(result).toEqual(payload);
		expect(mocks.spawn).toHaveBeenCalledTimes(1);
		expect(mocks.spawn).toHaveBeenCalledWith(
			process.execPath,
			[
				process.argv[1],
				'serve',
				'--endpoint',
				ctx.config.endpoint,
				'--expected-version',
				ctx.config.expectedVersion,
			],
			{ detached: true, stdio: 'ignore' },
		);
		expect(mocks.unref).toHaveBeenCalledTimes(1);
		expect(healthCalls).toBe(2);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(payload)}\n`);
	});

	it('WHEN the process never becomes reachable it returns a SERVER_ERROR result', async () => {
		vi.useFakeTimers();
		const ctx = createCommandContext({}, 'quiet');
		mocks.fetch.mockRejectedValue(new TypeError('fetch failed'));

		const promise = runListIdentities(ctx, { json: true });
		await vi.runAllTimersAsync();
		const result = await promise;

		expect(result).toEqual({
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: `Rooms process at ${ctx.config.endpoint} did not become ready.`,
			},
		});
		expect(mocks.spawn).toHaveBeenCalledTimes(1);
		expect(mocks.unref).toHaveBeenCalledTimes(1);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
	});

	it('WHEN the process returns an error result it presents that error', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const errorPayload = {
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: 'Failed to read identities: service down',
			},
		};
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			if (pathname === '/identities') {
				return makeJsonResponse(errorPayload, 500);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runListIdentities(ctx, { json: true });

		expect(result).toEqual(errorPayload);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(errorPayload)}\n`);
	});

	it('WHEN the request throws an unexpected Error it returns a SERVER_ERROR result', async () => {
		const ctx = createCommandContext({}, 'quiet');
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			throw new Error('socket hang up');
		});

		const result = await runListIdentities(ctx, { json: true });

		expect(result).toEqual({
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: 'Failed to list identities: socket hang up',
			},
		});
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
	});

	it('WHEN the process returns an identity result instead of identities it returns SERVER_ERROR', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const identityPayload = {
			ok: true,
			identity: {
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
			},
		};
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			if (pathname === '/identities') {
				return makeJsonResponse(identityPayload);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runListIdentities(ctx, { json: true });

		expect(result).toEqual({
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: `Rooms process at ${ctx.config.endpoint} returned an unexpected identity result.`,
			},
		});
	});

	it('WHEN json is not requested it prints the identities table', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const payload = makeIdentitiesPayload();
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			if (pathname === '/identities') {
				return makeJsonResponse(payload);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runListIdentities(ctx, { json: false });

		expect(result).toEqual(payload);
		expect(stdoutWriteMock).toHaveBeenCalledWith(
			[
				'identity | agent | model          | session | last activity',
				'alpha    | build | provider/model | ses_1   | 2023-11-14T22:13:20.000Z',
				'',
			].join('\n'),
		);
	});

	it('WHEN the identities list is empty and json is not requested it says none', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const payload = { ok: true, identities: [] };
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			if (pathname === '/identities') {
				return makeJsonResponse(payload);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runListIdentities(ctx, { json: false });

		expect(result).toEqual(payload);
		expect(stdoutWriteMock).toHaveBeenCalledWith('identities: none\n');
	});
});
