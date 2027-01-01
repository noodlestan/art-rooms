import { ClientError } from '@opencode/client';
import { describe, expect, it } from 'vitest';

import type { RoomsConfig } from '../../config/types.js';
import { makeRoomsConfigFixture } from '../../test/helpers/config/makeRoomsConfigFixture.js';
import { createOpencodeApiMock } from '../../test/helpers/opencode/createOpencodeApiMock.js';
import { createOpencodeSdkDependenciesMock } from '../../test/helpers/opencode/createOpencodeSdkDependenciesMock.js';

import { RoomsError } from './RoomsError.js';
import { createOpencodeClient } from './createOpencodeClient.js';

function makeServerInfo(version = '2.2.5') {
	return {
		version,
		pid: 123,
		urls: ['http://127.0.0.1:4096'],
		paths: { tmp: '/tmp' },
	};
}

function setup(overrides: Partial<RoomsConfig> = {}) {
	const { api, mocks } = createOpencodeApiMock();
	const { dependencies, mocks: dependencyMocks } = createOpencodeSdkDependenciesMock(api);
	const config = makeRoomsConfigFixture(overrides);
	const client = createOpencodeClient(config, dependencies);
	return { api, mocks, dependencyMocks, config, client };
}

function makeDeclaredError(tag: string, message: string): Error {
	return Object.assign(new Error(message), { _tag: tag });
}

function makeUserMessage(id: string, created: number) {
	return {
		id,
		type: 'user',
		text: 'hello',
		time: { created },
	};
}

function makeAssistantMessage(id: string, created: number) {
	return {
		id,
		type: 'assistant',
		agent: 'build',
		model: { id: 'model', providerID: 'provider' },
		content: [],
		time: { created },
	};
}

describe('createOpencodeClient', () => {
	describe('attach', () => {
		it('WHEN attaching locally it discovers the service and verifies the version', async () => {
			const { mocks, dependencyMocks, config, client } = setup();
			const info = makeServerInfo();
			mocks.serverInfo.mockResolvedValue(info);

			const result = await client.attach();

			expect(result).toEqual(info);
			expect(dependencyMocks.discover).toHaveBeenCalledWith({ file: config.serviceFile });
			expect(dependencyMocks.headers).toHaveBeenCalledWith({
				url: 'http://127.0.0.1:4096',
				auth: undefined,
			});
			expect(dependencyMocks.makeClient).toHaveBeenCalledWith({
				baseUrl: 'http://127.0.0.1:4096',
				headers: { authorization: 'Basic mock' },
			});
		});

		it('WHEN attaching to a remote server it uses the configured URL and password', async () => {
			const { mocks, dependencyMocks, client } = setup({
				serverUrl: 'http://remote:4096',
				serverPassword: 'secret',
			});
			mocks.serverInfo.mockResolvedValue(makeServerInfo());

			await client.attach();

			expect(dependencyMocks.discover).not.toHaveBeenCalled();
			expect(dependencyMocks.headers).toHaveBeenCalledWith({
				url: 'http://remote:4096',
				auth: {
					type: 'basic',
					username: 'opencode',
					password: 'secret',
				},
			});
			expect(dependencyMocks.makeClient).toHaveBeenCalledWith({
				baseUrl: 'http://remote:4096',
				headers: { authorization: 'Basic mock' },
			});
		});

		it('WHEN no service is discovered it throws SERVER_ERROR', async () => {
			const { dependencyMocks, client } = setup({
				serviceFile: '/tmp/missing-service.json',
			});
			dependencyMocks.discover.mockResolvedValue(undefined);

			await expect(client.attach()).rejects.toMatchObject({
				code: 'SERVER_ERROR',
				message: "No opencode service discovered at '/tmp/missing-service.json'.",
			});
		});

		it('WHEN the server version does not match it throws SERVER_ERROR naming both versions', async () => {
			const { mocks, client } = setup({ expectedVersion: '2.2.5' });
			mocks.serverInfo.mockResolvedValue(makeServerInfo('2.2.4'));

			await expect(client.attach()).rejects.toMatchObject({
				code: 'SERVER_ERROR',
				message: 'Opencode server version mismatch: expected 2.2.5, observed 2.2.4.',
			});
		});

		it('WHEN server.info fails with a transport error it maps to SERVER_ERROR', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockRejectedValue(
				new ClientError('Transport', { detail: 'connection refused' }),
			);

			await expect(client.attach()).rejects.toMatchObject({
				code: 'SERVER_ERROR',
				message: 'Opencode request failed: Transport: connection refused',
			});
		});
	});

	describe('operations', () => {
		it('WHEN called before attach it throws SERVER_ERROR', async () => {
			const { client } = setup();

			await expect(client.getSession('ses_1')).rejects.toMatchObject({
				code: 'SERVER_ERROR',
				message: 'Opencode client is not attached.',
			});
			expect(() => client.subscribeEvents()).toThrow('Opencode client is not attached.');
		});

		it('WHEN listing sessions it paginates through cursors', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionList
				.mockResolvedValueOnce({
					data: [{ id: 'ses_1' }],
					cursor: { next: 'cursor-1' },
				})
				.mockResolvedValueOnce({
					data: [{ id: 'ses_2' }],
					cursor: { next: null },
				});
			await client.attach();

			const sessions = await client.listSessions({
				directory: '/tmp/project',
				search: 'envelope',
				limit: 2,
			});

			expect(sessions.map(session => session.id)).toEqual(['ses_1', 'ses_2']);
			expect(mocks.sessionList).toHaveBeenNthCalledWith(1, {
				directory: '/tmp/project',
				search: 'envelope',
				limit: 2,
				cursor: undefined,
			});
			expect(mocks.sessionList).toHaveBeenNthCalledWith(2, {
				directory: '/tmp/project',
				search: 'envelope',
				limit: 2,
				cursor: 'cursor-1',
			});
		});

		it('WHEN listing sessions fails it maps to SERVER_ERROR', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionList.mockRejectedValue(new Error('boom'));
			await client.attach();

			await expect(client.listSessions()).rejects.toMatchObject({
				code: 'SERVER_ERROR',
				message: 'boom',
			});
		});

		it('WHEN getting a session it returns it and maps not found to UNKNOWN_IDENTITY', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionGet.mockResolvedValue({ id: 'ses_1', title: 'alpha' });
			await client.attach();

			const session = await client.getSession('ses_1');

			expect(session).toEqual({ id: 'ses_1', title: 'alpha' });
			expect(mocks.sessionGet).toHaveBeenCalledWith({ sessionID: 'ses_1' });

			mocks.sessionGet.mockRejectedValue(
				makeDeclaredError('SessionNotFoundError', 'Session not found: ses_2'),
			);

			await expect(client.getSession('ses_2')).rejects.toMatchObject({
				code: 'UNKNOWN_IDENTITY',
				message: 'Session not found: ses_2',
			});
		});

		it('WHEN getting a session fails for another reason it maps to SERVER_ERROR', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionGet.mockRejectedValue(new Error('boom'));
			await client.attach();

			await expect(client.getSession('ses_1')).rejects.toMatchObject({
				code: 'SERVER_ERROR',
			});
		});

		it('WHEN creating a session it maps title, agent, model, location and metadata', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionCreate.mockResolvedValue({ id: 'ses_1' });
			await client.attach();

			const session = await client.createSession({
				title: 'envelope:main:alpha',
				agent: 'build',
				model: { providerID: 'provider', id: 'model', variant: 'high' },
				metadata: { room: 'main' },
				directory: '/tmp/project',
			});

			expect(session).toEqual({ id: 'ses_1' });
			expect(mocks.sessionCreate).toHaveBeenCalledWith({
				title: 'envelope:main:alpha',
				agent: 'build',
				model: { providerID: 'provider', id: 'model', variant: 'high' },
				location: { directory: '/tmp/project' },
				metadata: { room: 'main' },
			});
		});

		it('WHEN creating a session without a directory it leaves location undefined', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionCreate.mockResolvedValue({ id: 'ses_1' });
			await client.attach();

			await client.createSession({ title: 'envelope:main:alpha' });

			expect(mocks.sessionCreate).toHaveBeenCalledWith({
				title: 'envelope:main:alpha',
				agent: undefined,
				model: undefined,
				location: undefined,
				metadata: undefined,
			});
		});

		it('WHEN creating a session is rejected it maps to SESSION_START_FAILED', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionCreate.mockRejectedValue(new Error('creation rejected'));
			await client.attach();

			await expect(client.createSession({ title: 'envelope:main:alpha' })).rejects.toMatchObject({
				code: 'SESSION_START_FAILED',
				message: 'creation rejected',
			});
		});

		it('WHEN creating a session hits a transport error it maps to SERVER_ERROR', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionCreate.mockRejectedValue(new ClientError('Transport'));
			await client.attach();

			await expect(client.createSession({ title: 'envelope:main:alpha' })).rejects.toMatchObject({
				code: 'SERVER_ERROR',
			});
		});

		it('WHEN removing a session it calls the client and maps not found', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionRemove.mockResolvedValue(undefined);
			await client.attach();

			await client.removeSession('ses_1');

			expect(mocks.sessionRemove).toHaveBeenCalledWith({ sessionID: 'ses_1' });

			mocks.sessionRemove.mockRejectedValue(
				makeDeclaredError('SessionNotFoundError', 'Session not found: ses_1'),
			);

			await expect(client.removeSession('ses_1')).rejects.toMatchObject({
				code: 'UNKNOWN_IDENTITY',
			});
		});

		it('WHEN listing active sessions it returns the snapshot', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionActive.mockResolvedValue({ ses_1: { type: 'running' } });
			await client.attach();

			const active = await client.listActiveSessions();

			expect(active).toEqual({ ses_1: { type: 'running' } });
		});

		it('WHEN listing messages it forwards pagination options', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.messageList.mockResolvedValue({ data: [], cursor: {} });
			await client.attach();

			const messages = await client.listMessages({
				sessionID: 'ses_1',
				limit: 10,
				order: 'asc',
				cursor: 'cursor-1',
			});

			expect(messages).toEqual({ data: [], cursor: {} });
			expect(mocks.messageList).toHaveBeenCalledWith({
				sessionID: 'ses_1',
				limit: 10,
				order: 'asc',
				cursor: 'cursor-1',
			});
		});

		it('WHEN listing the inbox it returns its items', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionInboxList.mockResolvedValue([{ id: 'msg_1' }]);
			await client.attach();

			const inbox = await client.listInbox('ses_1');

			expect(inbox).toEqual([{ id: 'msg_1' }]);
			expect(mocks.sessionInboxList).toHaveBeenCalledWith({ sessionID: 'ses_1' });
		});
	});

	describe('deliver', () => {
		it('WHEN delivering it steers by default and leaves resume unset', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionPrompt.mockResolvedValue({ id: 'msg_1', type: 'user' });
			await client.attach();

			const ack = await client.deliver('ses_1', {
				id: 'msg_1',
				text: 'hello',
				metadata: { envelopeId: 'env-1' },
			});

			expect(ack).toEqual({ id: 'msg_1', type: 'user' });
			const request = mocks.sessionPrompt.mock.calls[0]?.[0];
			expect(request).toEqual({
				sessionID: 'ses_1',
				id: 'msg_1',
				text: 'hello',
				metadata: { envelopeId: 'env-1' },
				delivery: 'steer',
			});
			expect(request).not.toHaveProperty('resume');
		});

		it('WHEN delivering with queue it forwards the queue delivery', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionPrompt.mockResolvedValue({ id: 'msg_1', type: 'user' });
			await client.attach();

			await client.deliver('ses_1', {
				id: 'msg_1',
				text: 'hello',
				delivery: 'queue',
			});

			expect(mocks.sessionPrompt.mock.calls[0]?.[0]).toMatchObject({
				delivery: 'queue',
			});
		});

		it('WHEN the prompt is rejected it maps to DELIVERY_FAILED', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionPrompt.mockRejectedValue(new Error('prompt rejected'));
			await client.attach();

			await expect(client.deliver('ses_1', { id: 'msg_1', text: 'hello' })).rejects.toMatchObject({
				code: 'DELIVERY_FAILED',
				message: 'prompt rejected',
			});
		});

		it('WHEN the session is not found it maps to UNKNOWN_IDENTITY', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionPrompt.mockRejectedValue(
				makeDeclaredError('SessionNotFoundError', 'Session not found: ses_1'),
			);
			await client.attach();

			await expect(client.deliver('ses_1', { id: 'msg_1', text: 'hello' })).rejects.toMatchObject({
				code: 'UNKNOWN_IDENTITY',
			});
		});
	});

	describe('wait and events', () => {
		it('WHEN waiting for a session it calls experimental.session.wait', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionWait.mockResolvedValue(undefined);
			await client.attach();

			const signal = new AbortController().signal;
			await client.waitForSession('ses_1', { signal });

			expect(mocks.sessionWait).toHaveBeenCalledWith({ sessionID: 'ses_1' }, { signal });
		});

		it('WHEN waiting fails it maps to DELIVERY_FAILED', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionWait.mockRejectedValue(new Error('wait failed'));
			await client.attach();

			await expect(client.waitForSession('ses_1')).rejects.toMatchObject({
				code: 'DELIVERY_FAILED',
				message: 'wait failed',
			});
		});

		it('WHEN subscribing to events it passes the abort signal and supports disposal', async () => {
			const { mocks, client } = setup();
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			const iterable = {
				async *[Symbol.asyncIterator]() {
					yield { type: 'session.created' };
				},
			};
			mocks.eventSubscribe.mockReturnValue(iterable);
			await client.attach();

			const result = client.subscribeEvents();
			const options = mocks.eventSubscribe.mock.calls[0]?.[0];

			expect(result).toBe(iterable);
			expect(options.signal).toBeInstanceOf(AbortSignal);
			expect(options.signal.aborted).toBe(false);

			const customController = new AbortController();
			client.subscribeEvents({
				signal: customController.signal,
				types: ['session.created'],
			});

			expect(mocks.eventSubscribe.mock.calls[1]?.[0]).toEqual({
				signal: customController.signal,
				types: ['session.created'],
			});

			client.dispose();

			expect(options.signal.aborted).toBe(true);
		});
	});

	describe('confirmDelivered', () => {
		it('WHEN the message transitioned and an assistant reply exists it confirms', async () => {
			const { mocks, client } = setup({ confirmationTimeoutSeconds: 1 });
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionInboxList.mockResolvedValue([]);
			mocks.messageList.mockResolvedValue({
				data: [makeUserMessage('msg_1', 100), makeAssistantMessage('msg_2', 200)],
				cursor: {},
			});
			await client.attach();

			await expect(client.confirmDelivered('ses_1', 'msg_1')).resolves.toBeUndefined();
		});

		it('WHEN confirmation times out it maps to DELIVERY_FAILED', async () => {
			const { mocks, client } = setup({ confirmationTimeoutSeconds: 0.01 });
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionInboxList.mockResolvedValue([{ id: 'msg_1' }]);
			mocks.messageList.mockResolvedValue({ data: [], cursor: {} });
			await client.attach();

			const promise = client.confirmDelivered('ses_1', 'msg_1');

			await expect(promise).rejects.toBeInstanceOf(RoomsError);
			await expect(promise).rejects.toMatchObject({
				code: 'DELIVERY_FAILED',
			});
		});

		it('WHEN timeoutMs is provided it overrides the configured confirmation timeout', async () => {
			const { mocks, client } = setup({ confirmationTimeoutSeconds: 30 });
			mocks.serverInfo.mockResolvedValue(makeServerInfo());
			mocks.sessionInboxList.mockResolvedValue([{ id: 'msg_1' }]);
			mocks.messageList.mockResolvedValue({ data: [], cursor: {} });
			await client.attach();

			const promise = client.confirmDelivered('ses_1', 'msg_1', { timeoutMs: 10 });

			await expect(promise).rejects.toBeInstanceOf(RoomsError);
			await expect(promise).rejects.toMatchObject({
				code: 'DELIVERY_FAILED',
			});
			await expect(promise).rejects.toThrow('Timed out after 10ms');
		});
	});
});
