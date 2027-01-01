import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createCommandContext } from '../../private/context/createCommandContext.js';
import type { SendEnvelopeCommandOptions } from '../types.js';

import { runSendEnvelope } from './runSendEnvelope.js';

const mocks = vi.hoisted(() => ({
	fetch: vi.fn(),
	spawn: vi.fn(),
	unref: vi.fn(),
	readStdin: vi.fn(),
}));

vi.mock('node:child_process', () => ({
	spawn: mocks.spawn,
}));

vi.mock('./private/resolveEnvelopeContent.js', async importOriginal => {
	const original = await importOriginal<typeof import('./private/resolveEnvelopeContent.js')>();
	return {
		resolveEnvelopeContent: (content: string) =>
			original.resolveEnvelopeContent(content, mocks.readStdin),
	};
});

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

function makeJsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' },
	});
}

function makeIdentityPayload() {
	return {
		ok: true,
		identity: {
			identity: 'alpha',
			room: 'main',
			agent: 'build',
			model: 'provider/model',
			sessionId: 'ses_1',
			created: false,
		},
	};
}

function makeOptions(
	overrides: Partial<SendEnvelopeCommandOptions> = {},
): SendEnvelopeCommandOptions {
	return {
		to: 'alpha',
		from: 'beta',
		content: 'hello',
		queue: false,
		timeout: 30,
		json: true,
		...overrides,
	};
}

function stubRoomsProcess(payload: unknown, status = 200): void {
	mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
		const { pathname } = new URL(String(input));
		if (pathname === '/health') {
			return makeJsonResponse({ ok: true });
		}
		if (pathname === '/envelopes') {
			return makeJsonResponse(payload, status);
		}
		throw new Error(`Unexpected request: ${pathname}`);
	});
}

function getEnvelopeRequestInit(): RequestInit {
	const calls = mocks.fetch.mock.calls.filter(
		call => new URL(String(call[0])).pathname === '/envelopes',
	);
	return calls[0]?.[1] as RequestInit;
}

type EnvelopeRequestBody = {
	from?: string;
	to?: string;
	reportTo?: string;
	text?: string;
	model?: string;
	variant?: string;
	queue?: boolean;
	timeoutSeconds?: number;
};

function getEnvelopeRequestBody(): EnvelopeRequestBody {
	const init = getEnvelopeRequestInit();
	return JSON.parse(String(init.body)) as EnvelopeRequestBody;
}

beforeEach(() => {
	stdoutWriteMock.mockClear();
	stderrWriteMock.mockClear();
	mocks.fetch.mockReset();
	mocks.spawn.mockReset();
	mocks.unref.mockReset();
	mocks.readStdin.mockReset();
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
	stderrWriteSpy.mockRestore();
});

describe('runSendEnvelope', () => {
	it('WHEN the process is healthy and returns an identity it posts the composed envelope and writes the log line', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const operationLogSpy = vi.spyOn(ctx.operations, 'log');
		const payload = makeIdentityPayload();
		stubRoomsProcess(payload);

		const result = await runSendEnvelope(ctx, makeOptions());

		expect(result).toEqual(payload);
		expect(operationLogSpy).toHaveBeenCalledTimes(1);
		expect(operationLogSpy.mock.calls[0]?.[0]?.operation).toBe('send-envelope');
		expect(mocks.spawn).not.toHaveBeenCalled();
		expect(mocks.fetch.mock.calls.map(call => String(call[0]))).toEqual([
			`${ctx.config.endpoint}/health`,
			`${ctx.config.endpoint}/envelopes`,
		]);
		const init = getEnvelopeRequestInit();
		expect(init.method).toBe('POST');
		expect(init.headers).toEqual({ 'content-type': 'application/json' });
		expect(getEnvelopeRequestBody()).toEqual({
			from: 'beta',
			to: 'alpha',
			reportTo: 'beta',
			text: '<envelope from="beta" to="alpha" report-to="beta">\n\nhello\n\n</envelope>',
			queue: false,
			timeoutSeconds: 30,
		});
		expect(stdoutWriteMock).toHaveBeenCalledTimes(1);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(payload)}\n`);
		expect(stderrWriteMock).toHaveBeenCalledTimes(1);
		expect(stderrWriteMock).toHaveBeenCalledWith('beta → alpha | hello\n');
	});

	it('WHEN reportTo is explicit it is used in the request body and the envelope text', async () => {
		const ctx = createCommandContext({}, 'quiet');
		stubRoomsProcess(makeIdentityPayload());

		await runSendEnvelope(ctx, makeOptions({ reportTo: 'gamma' }));

		const requestBody = getEnvelopeRequestBody();
		expect(requestBody.reportTo).toBe('gamma');
		expect(requestBody.text).toBe(
			'<envelope from="beta" to="alpha" report-to="gamma">\n\nhello\n\n</envelope>',
		);
	});

	it('WHEN model, variant, queue and timeout are provided they are forwarded to the process', async () => {
		const ctx = createCommandContext({}, 'quiet');
		stubRoomsProcess(makeIdentityPayload());

		await runSendEnvelope(
			ctx,
			makeOptions({
				model: 'provider/model',
				variant: 'high',
				queue: true,
				timeout: 5,
			}),
		);

		expect(getEnvelopeRequestBody()).toMatchObject({
			model: 'provider/model',
			variant: 'high',
			queue: true,
			timeoutSeconds: 5,
		});
	});

	it('WHEN content is a dash it resolves the content from stdin and wraps it in the envelope', async () => {
		const ctx = createCommandContext({}, 'quiet');
		mocks.readStdin.mockResolvedValue('piped hello');
		stubRoomsProcess(makeIdentityPayload());

		await runSendEnvelope(ctx, makeOptions({ content: '-' }));

		expect(mocks.readStdin).toHaveBeenCalledTimes(1);
		expect(getEnvelopeRequestBody()).toMatchObject({
			text: '<envelope from="beta" to="alpha" report-to="beta">\n\npiped hello\n\n</envelope>',
		});
	});

	it('WHEN the process is not running it starts it lazily and then posts the envelope', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const payload = makeIdentityPayload();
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
			if (pathname === '/envelopes') {
				return makeJsonResponse(payload);
			}
			throw new Error(`Unexpected request: ${pathname}`);
		});

		const result = await runSendEnvelope(ctx, makeOptions());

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
		expect(stderrWriteMock).toHaveBeenCalledWith('beta → alpha | hello\n');
	});

	it('WHEN the process returns an error result it presents that error and writes no log line', async () => {
		const ctx = createCommandContext({}, 'quiet');
		const errorPayload = {
			ok: false,
			error: {
				code: 'DELIVERY_FAILED',
				message: 'Timed out waiting for confirmation.',
			},
		};
		stubRoomsProcess(errorPayload, 500);

		const result = await runSendEnvelope(ctx, makeOptions());

		expect(result).toEqual(errorPayload);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(errorPayload)}\n`);
		expect(stderrWriteMock).not.toHaveBeenCalled();
	});

	it('WHEN the process returns an unexpected success shape it returns SERVER_ERROR', async () => {
		const ctx = createCommandContext({}, 'quiet');
		stubRoomsProcess({ ok: true, identities: [] });

		const result = await runSendEnvelope(ctx, makeOptions());

		expect(result).toEqual({
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: `Rooms process at ${ctx.config.endpoint} returned an unexpected identity result.`,
			},
		});
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
		expect(stderrWriteMock).not.toHaveBeenCalled();
	});

	it('WHEN fetch rejects on the envelope request it returns SERVER_ERROR', async () => {
		const ctx = createCommandContext({}, 'quiet');
		mocks.fetch.mockImplementation(async (input: string | URL | Request) => {
			const { pathname } = new URL(String(input));
			if (pathname === '/health') {
				return makeJsonResponse({ ok: true });
			}
			throw new TypeError('socket hang up');
		});

		const result = await runSendEnvelope(ctx, makeOptions());

		expect(result).toEqual({
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: 'Failed to send envelope: socket hang up',
			},
		});
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
		expect(stderrWriteMock).not.toHaveBeenCalled();
	});

	it('WHEN parameters are invalid it returns INVALID_PARAMS without calling fetch', async () => {
		const cases: Partial<SendEnvelopeCommandOptions>[] = [
			{ to: 'bad name' },
			{ content: '   ' },
			{ model: 'invalid' },
			{ variant: 'high' },
		];

		for (const overrides of cases) {
			const ctx = createCommandContext({}, 'quiet');
			stdoutWriteMock.mockClear();
			stderrWriteMock.mockClear();
			mocks.fetch.mockReset();

			const result = await runSendEnvelope(ctx, makeOptions(overrides));

			expect(result).toMatchObject({
				ok: false,
				error: {
					code: 'INVALID_PARAMS',
				},
			});
			expect(mocks.fetch).not.toHaveBeenCalled();
			expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
			expect(stderrWriteMock).not.toHaveBeenCalled();
		}
	});

	it('WHEN json is false it writes the human line to stdout and still writes the log line to stderr', async () => {
		const ctx = createCommandContext({}, 'quiet');
		stubRoomsProcess(makeIdentityPayload());

		const result = await runSendEnvelope(ctx, makeOptions({ json: false }));

		expect(result).toEqual(makeIdentityPayload());
		expect(stdoutWriteMock).toHaveBeenCalledTimes(1);
		expect(stdoutWriteMock).toHaveBeenCalledWith('identity: alpha (ses_1)\n');
		expect(stderrWriteMock).toHaveBeenCalledTimes(1);
		expect(stderrWriteMock).toHaveBeenCalledWith('beta → alpha | hello\n');
	});
});
