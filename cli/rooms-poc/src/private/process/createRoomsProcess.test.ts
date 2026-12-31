import { createLoggerMock } from '@art-lib/logger/test-helpers/logger/createLoggerMock.js';
import { describe, expect, it, vi } from 'vitest';

import { makeRoomsConfigFixture } from '../../test/helpers/config/makeRoomsConfigFixture.js';
import { createOpencodeApiMock } from '../../test/helpers/opencode/createOpencodeApiMock.js';
import { createOpencodeSdkDependenciesMock } from '../../test/helpers/opencode/createOpencodeSdkDependenciesMock.js';
import { makeSessionFixture } from '../../test/helpers/session/makeSessionFixture.js';
import { RoomsError } from '../opencode/RoomsError.js';

import { createRoomsProcess, readListenParameters } from './createRoomsProcess.js';
import { requestRoomsProcess } from './requestRoomsProcess.js';

function makeServerInfo() {
	return {
		version: '2.2.5',
		pid: 123,
		urls: ['http://127.0.0.1:4096'],
		paths: { tmp: '/tmp' },
	};
}

function makeAbortableEvents() {
	return (options?: { signal?: AbortSignal }) => ({
		[Symbol.asyncIterator]() {
			return {
				async next(): Promise<IteratorResult<unknown>> {
					await new Promise<void>(resolve => {
						if (options?.signal?.aborted) {
							resolve();
							return;
						}
						options?.signal?.addEventListener('abort', () => resolve(), { once: true });
					});
					return { done: true, value: undefined };
				},
			};
		},
	});
}

function setup(endpoint = 'http://127.0.0.1:0') {
	const { api, mocks } = createOpencodeApiMock();
	const { dependencies, mocks: dependencyMocks } = createOpencodeSdkDependenciesMock(api);
	const logger = createLoggerMock();
	const config = makeRoomsConfigFixture({ endpoint });
	const process = createRoomsProcess(config, {
		logger,
		opencodeDependencies: dependencies,
	});
	return { api, mocks, dependencyMocks, logger, config, process };
}

describe('createRoomsProcess', () => {
	it('WHEN started it attaches, seeds identities, serves requests, and shuts down cleanly', async () => {
		const { mocks, dependencyMocks, logger, config, process } = setup();
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList.mockResolvedValue({
			data: [
				makeSessionFixture({
					id: 'ses_1',
					title: 'envelope:main:alpha',
					agent: 'build',
					model: { id: 'model', providerID: 'provider' },
					time: { created: 100, updated: 1_700_000_000_000 },
				}),
				makeSessionFixture({ id: 'ses_2', title: 'envelope:main:twin' }),
				makeSessionFixture({ id: 'ses_3', title: 'envelope:main:twin' }),
				makeSessionFixture({ id: 'ses_4', title: 'unrelated' }),
			],
			cursor: {},
		});
		mocks.eventSubscribe.mockImplementation(makeAbortableEvents());

		const address = await process.start();

		expect(address).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
		expect(process.address()).toBe(address);
		expect(dependencyMocks.discover).toHaveBeenCalledWith({
			file: config.serviceFile,
		});
		expect(process.registry.list()).toEqual([
			{
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
				agent: 'build',
				model: 'provider/model',
			},
		]);
		expect(vi.mocked(logger.log).mock.calls[0]?.[0]).toMatchObject({
			level: 'warning',
		});
		expect(vi.mocked(logger.log).mock.calls[0]?.[0]?.text).toContain(
			"Skipped ambiguous identity 'twin'",
		);
		expect(mocks.eventSubscribe).toHaveBeenCalledTimes(1);
		const subscribeOptions = mocks.eventSubscribe.mock.calls[0]?.[0];
		expect(subscribeOptions.signal).toBeInstanceOf(AbortSignal);
		expect(subscribeOptions.signal.aborted).toBe(false);

		const healthResponse = await fetch(`${address}/health`);
		expect(healthResponse.status).toBe(200);
		expect(await healthResponse.json()).toEqual({ ok: true });

		const identities = await requestRoomsProcess(address, '/identities');
		expect(identities).toEqual({
			ok: true,
			identities: [
				{
					identity: 'alpha',
					room: 'main',
					sessionId: 'ses_1',
					agent: 'build',
					model: 'provider/model',
					lastActivity: 1_700_000_000_000,
				},
			],
		});

		const notFoundResponse = await fetch(`${address}/unknown`);
		expect(notFoundResponse.status).toBe(404);
		expect(await notFoundResponse.json()).toEqual({
			ok: false,
			error: {
				code: 'INVALID_PARAMS',
				message: 'Unknown route: GET /unknown',
			},
		});

		const secondStart = await process.start();
		expect(secondStart).toBe(address);
		expect(mocks.sessionList).toHaveBeenCalledTimes(2);

		await process.stop();

		expect(subscribeOptions.signal.aborted).toBe(true);
		expect(process.address()).toBeUndefined();
		await expect(fetch(`${address}/health`)).rejects.toThrow();

		await expect(process.stop()).resolves.toBeUndefined();
	});

	it('WHEN a registered session is missing from fresh sessions it omits lastActivity', async () => {
		const { mocks, process } = setup();
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList
			.mockResolvedValueOnce({
				data: [
					makeSessionFixture({
						id: 'ses_1',
						title: 'envelope:main:alpha',
						time: { created: 100, updated: 200 },
					}),
					makeSessionFixture({
						id: 'ses_2',
						title: 'envelope:main:beta',
						time: { created: 100, updated: 300 },
					}),
				],
				cursor: {},
			})
			.mockResolvedValueOnce({
				data: [
					makeSessionFixture({
						id: 'ses_2',
						title: 'envelope:main:beta',
						time: { created: 100, updated: 400 },
					}),
				],
				cursor: {},
			});
		mocks.eventSubscribe.mockImplementation(makeAbortableEvents());

		const address = await process.start();
		const identities = await requestRoomsProcess(address, '/identities');

		expect(identities).toEqual({
			ok: true,
			identities: [
				{
					identity: 'alpha',
					room: 'main',
					sessionId: 'ses_1',
				},
				{
					identity: 'beta',
					room: 'main',
					sessionId: 'ses_2',
					lastActivity: 400,
				},
			],
		});

		await process.stop();
	});

	it('WHEN listing sessions fails it returns a SERVER_ERROR result', async () => {
		const { mocks, process } = setup();
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList
			.mockResolvedValueOnce({ data: [], cursor: {} })
			.mockRejectedValueOnce(new Error('service down'));
		mocks.eventSubscribe.mockImplementation(makeAbortableEvents());

		const address = await process.start();
		const identities = await requestRoomsProcess(address, '/identities');

		expect(identities).toMatchObject({
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: 'Failed to read identities: service down',
			},
		});

		await process.stop();
	});

	it('WHEN stopped before start it resolves', async () => {
		const { process } = setup();

		await expect(process.stop()).resolves.toBeUndefined();
	});

	it('WHEN the endpoint is invalid it throws INVALID_PARAMS', async () => {
		const { mocks, process } = setup('not-a-url');
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList.mockResolvedValue({ data: [], cursor: {} });

		const promise = process.start();

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'INVALID_PARAMS',
			message: "Invalid process endpoint 'not-a-url'.",
		});
	});

	it('WHEN the endpoint is not http it throws INVALID_PARAMS', async () => {
		const { mocks, process } = setup('ftp://127.0.0.1:4096');
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList.mockResolvedValue({ data: [], cursor: {} });

		const promise = process.start();

		await expect(promise).rejects.toMatchObject({
			code: 'INVALID_PARAMS',
			message: "Invalid process endpoint 'ftp://127.0.0.1:4096': expected an http URL.",
		});
	});

	it('WHEN the endpoint host is not loopback it throws INVALID_PARAMS', async () => {
		const { mocks, process } = setup('http://0.0.0.0:4096');
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList.mockResolvedValue({ data: [], cursor: {} });

		const promise = process.start();

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'INVALID_PARAMS',
			message: "Invalid process endpoint 'http://0.0.0.0:4096': expected a loopback host.",
		});
	});

	it('WHEN the event subscription fails it logs a warning', async () => {
		const { mocks, logger, process } = setup();
		mocks.serverInfo.mockResolvedValue(makeServerInfo());
		mocks.sessionList.mockResolvedValue({ data: [], cursor: {} });
		mocks.eventSubscribe.mockReturnValue({
			[Symbol.asyncIterator]() {
				return {
					async next(): Promise<IteratorResult<unknown>> {
						throw new Error('stream down');
					},
				};
			},
		});

		await process.start();
		await new Promise(resolve => setTimeout(resolve, 0));

		expect(vi.mocked(logger.log).mock.calls[0]?.[0]).toMatchObject({
			level: 'warning',
			text: 'Event subscription failed: stream down',
		});

		await process.stop();
	});
});

describe('readListenParameters', () => {
	it('WHEN the host is loopback it returns the parsed host and port', () => {
		const cases = [
			['http://127.0.0.1:4096', { hostname: '127.0.0.1', port: 4096 }],
			['http://127.42.0.7:0', { hostname: '127.42.0.7', port: 0 }],
			['http://[::1]:4096', { hostname: '::1', port: 4096 }],
			['http://localhost:4096', { hostname: 'localhost', port: 4096 }],
			['http://127.0.0.1', { hostname: '127.0.0.1', port: 80 }],
		] as const;

		for (const [endpoint, expected] of cases) {
			expect(readListenParameters(endpoint)).toEqual(expected);
		}
	});

	it('WHEN the host is not loopback it throws INVALID_PARAMS', () => {
		const endpoints = [
			'http://0.0.0.0:4096',
			'http://192.168.1.10:4096',
			'http://10.0.0.1:4096',
			'http://example.com:4096',
			'http://127.0.0.1.example.com:4096',
			'http://[::]:4096',
			'http://[::ffff:127.0.0.1]:4096',
		];

		for (const endpoint of endpoints) {
			let thrown: unknown;
			try {
				readListenParameters(endpoint);
			} catch (error) {
				thrown = error;
			}
			expect(thrown).toBeInstanceOf(RoomsError);
			expect(thrown).toMatchObject({
				code: 'INVALID_PARAMS',
				message: `Invalid process endpoint '${endpoint}': expected a loopback host.`,
			});
		}
	});
});
