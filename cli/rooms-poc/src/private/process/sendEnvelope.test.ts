import { createLoggerMock } from '@art-lib/logger/test-helpers/logger/createLoggerMock.js';
import { describe, expect, it, vi } from 'vitest';

import { createOpencodeClientMock } from '../../test/helpers/opencode/createOpencodeClientMock.js';
import { makeSessionFixture } from '../../test/helpers/session/makeSessionFixture.js';
import { RoomsError } from '../opencode/index.js';

import { createIdentityRegistry } from './createIdentityRegistry.js';
import { sendEnvelope } from './sendEnvelope.js';
import type { SendEnvelopeOptions, SendEnvelopeRequest } from './types.js';

function makeRequest(overrides: Partial<SendEnvelopeRequest> = {}): SendEnvelopeRequest {
	return {
		from: 'beta',
		to: 'alpha',
		reportTo: 'beta',
		text: '<envelope from="beta" to="alpha" report-to="beta">\n\nhello\n\n</envelope>',
		...overrides,
	};
}

function makeOptions(overrides: Partial<SendEnvelopeOptions> = {}): SendEnvelopeOptions {
	return {
		projectDirectory: '/tmp/rooms-project',
		timeoutSeconds: 30,
		generateId: () => 'env-1',
		...overrides,
	};
}

function setupExistingRegistry() {
	const registry = createIdentityRegistry();
	registry.seedFromSessions([
		makeSessionFixture({
			id: 'ses_1',
			title: 'envelope:main:alpha',
			agent: 'build',
			model: { id: 'model', providerID: 'provider' },
		}),
	]);
	return registry;
}

describe('sendEnvelope', () => {
	it('WHEN the receiver exists it verifies, re-registers, delivers and confirms without creating a session', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		const freshSession = makeSessionFixture({
			id: 'ses_1',
			title: 'envelope:main:alpha',
			agent: 'plan',
			model: { id: 'fresh', providerID: 'provider' },
		});
		mocks.getSession.mockResolvedValue(freshSession);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);

		const result = await sendEnvelope(
			client,
			registry,
			makeRequest({ model: 'provider/ignored', variant: 'high' }),
			makeOptions(),
		);

		expect(mocks.createSession).not.toHaveBeenCalled();
		expect(mocks.getSession).toHaveBeenCalledWith('ses_1');
		expect(mocks.deliver).toHaveBeenCalledWith('ses_1', {
			id: 'env-1',
			text: '<envelope from="beta" to="alpha" report-to="beta">\n\nhello\n\n</envelope>',
			metadata: {
				source: '@art-rooms/poc',
				room: 'main',
				envelopeId: 'env-1',
				from: 'beta',
				to: 'alpha',
				reportTo: 'beta',
			},
			delivery: 'steer',
		});
		expect(mocks.confirmDelivered).toHaveBeenCalledWith('ses_1', 'msg_ack', {
			timeoutMs: 30_000,
		});
		expect(result).toEqual({
			identity: 'alpha',
			room: 'main',
			agent: 'plan',
			model: 'provider/fresh',
			sessionId: 'ses_1',
			created: false,
		});
		expect(registry.get('alpha')).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			agent: 'plan',
			model: 'provider/fresh',
		});
	});

	it('WHEN queue is true it delivers with queue', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_1',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);

		await sendEnvelope(client, registry, makeRequest({ queue: true }), makeOptions());

		expect(mocks.deliver).toHaveBeenCalledWith(
			'ses_1',
			expect.objectContaining({ delivery: 'queue' }),
		);
	});

	it('WHEN the receiver is absent it creates the session, registers it, delivers and confirms', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = createIdentityRegistry();
		mocks.createSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_2',
				title: 'envelope:main:alpha',
				agent: 'build',
				model: { id: 'model', providerID: 'provider', variant: 'high' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);

		const result = await sendEnvelope(
			client,
			registry,
			makeRequest({ model: 'provider/model', variant: 'high' }),
			makeOptions(),
		);

		expect(mocks.getSession).not.toHaveBeenCalled();
		expect(mocks.createSession).toHaveBeenCalledTimes(1);
		const createInput = mocks.createSession.mock.calls[0]?.[0];
		expect(createInput).toEqual({
			title: 'envelope:main:alpha',
			model: {
				providerID: 'provider',
				id: 'model',
				variant: 'high',
			},
			metadata: {
				source: '@art-rooms/poc',
				room: 'main',
				identity: 'alpha',
			},
			directory: '/tmp/rooms-project',
		});
		expect(createInput).not.toHaveProperty('agent');
		expect(mocks.deliver).toHaveBeenCalledWith('ses_2', expect.objectContaining({ id: 'env-1' }));
		expect(mocks.confirmDelivered).toHaveBeenCalledWith('ses_2', 'msg_ack', {
			timeoutMs: 30_000,
		});
		expect(registry.get('alpha')).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_2',
			agent: 'build',
			model: 'provider/model',
		});
		expect(result).toEqual({
			identity: 'alpha',
			room: 'main',
			agent: 'build',
			model: 'provider/model',
			sessionId: 'ses_2',
			created: true,
		});
	});

	it('WHEN the registered session no longer resolves it removes the stale entry and creates a new session', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockRejectedValue(
			new RoomsError('UNKNOWN_IDENTITY', 'Session not found: ses_1'),
		);
		mocks.createSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_2',
				title: 'envelope:main:alpha',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);

		const result = await sendEnvelope(client, registry, makeRequest(), makeOptions());

		expect(mocks.createSession).toHaveBeenCalledTimes(1);
		expect(mocks.deliver).toHaveBeenCalledWith('ses_2', expect.objectContaining({ id: 'env-1' }));
		expect(mocks.deliver).not.toHaveBeenCalledWith('ses_1', expect.anything());
		expect(registry.get('alpha')?.sessionId).toBe('ses_2');
		expect(result.created).toBe(true);
	});

	it('WHEN getSession rejects with another error it aborts without creating or delivering', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		const error = new RoomsError('SERVER_ERROR', 'service down');
		mocks.getSession.mockRejectedValue(error);

		await expect(sendEnvelope(client, registry, makeRequest(), makeOptions())).rejects.toBe(error);

		expect(mocks.createSession).not.toHaveBeenCalled();
		expect(mocks.deliver).not.toHaveBeenCalled();
		expect(registry.get('alpha')?.sessionId).toBe('ses_1');
	});

	it('WHEN createSession rejects it rejects and registers nothing', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = createIdentityRegistry();
		const error = new RoomsError('SESSION_START_FAILED', 'creation rejected');
		mocks.createSession.mockRejectedValue(error);

		await expect(sendEnvelope(client, registry, makeRequest(), makeOptions())).rejects.toBe(error);

		expect(registry.get('alpha')).toBeUndefined();
		expect(mocks.deliver).not.toHaveBeenCalled();
		expect(mocks.removeSession).not.toHaveBeenCalled();
	});

	it('WHEN delivery rejects after creation it rolls back the session and rethrows the original error', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = createIdentityRegistry();
		mocks.createSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_2',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		const error = new RoomsError('DELIVERY_FAILED', 'prompt rejected');
		mocks.deliver.mockRejectedValue(error);
		mocks.removeSession.mockResolvedValue(undefined);

		await expect(sendEnvelope(client, registry, makeRequest(), makeOptions())).rejects.toBe(error);

		expect(mocks.removeSession).toHaveBeenCalledWith('ses_2');
		expect(registry.get('alpha')).toBeUndefined();
		expect(mocks.confirmDelivered).not.toHaveBeenCalled();
	});

	it('WHEN confirmation rejects after creation it rolls back the session and rethrows INVALID_MODEL', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = createIdentityRegistry();
		mocks.createSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_2',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		const error = new RoomsError('INVALID_MODEL', 'Model unavailable: bogus/none');
		mocks.confirmDelivered.mockRejectedValue(error);
		mocks.removeSession.mockResolvedValue(undefined);

		await expect(sendEnvelope(client, registry, makeRequest(), makeOptions())).rejects.toBe(error);

		expect(mocks.removeSession).toHaveBeenCalledWith('ses_2');
		expect(registry.get('alpha')).toBeUndefined();
	});

	it('WHEN delivery rejects for an existing receiver it does not remove the session and keeps the entry', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_1',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		const error = new RoomsError('DELIVERY_FAILED', 'prompt rejected');
		mocks.deliver.mockRejectedValue(error);

		await expect(sendEnvelope(client, registry, makeRequest(), makeOptions())).rejects.toBe(error);

		expect(mocks.removeSession).not.toHaveBeenCalled();
		expect(registry.get('alpha')?.sessionId).toBe('ses_1');
	});

	it('WHEN rollback removeSession fails with a non-UNKNOWN_IDENTITY error it logs a warning and keeps the entry', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = createIdentityRegistry();
		const logger = createLoggerMock();
		mocks.createSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_2',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		const error = new RoomsError('DELIVERY_FAILED', 'prompt rejected');
		mocks.deliver.mockRejectedValue(error);
		mocks.removeSession.mockRejectedValue(new Error('remove exploded'));

		await expect(
			sendEnvelope(client, registry, makeRequest(), makeOptions({ logger })),
		).rejects.toBe(error);

		expect(registry.get('alpha')?.sessionId).toBe('ses_2');
		expect(vi.mocked(logger.log).mock.calls[0]?.[0]).toMatchObject({
			level: 'warning',
		});
		expect(vi.mocked(logger.log).mock.calls[0]?.[0]?.text).toContain('remove exploded');
	});

	it('WHEN rollback removeSession rejects with UNKNOWN_IDENTITY it removes the entry and rethrows the original error', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = createIdentityRegistry();
		mocks.createSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_2',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		const error = new RoomsError('DELIVERY_FAILED', 'prompt rejected');
		mocks.deliver.mockRejectedValue(error);
		mocks.removeSession.mockRejectedValue(
			new RoomsError('UNKNOWN_IDENTITY', 'Session not found: ses_2'),
		);

		await expect(sendEnvelope(client, registry, makeRequest(), makeOptions())).rejects.toBe(error);

		expect(registry.get('alpha')).toBeUndefined();
	});

	it('WHEN generateId is injected it is used as the prompt id and metadata envelopeId without regeneration', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_1',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);
		const generateId = vi.fn(() => 'env-custom');

		await sendEnvelope(client, registry, makeRequest(), makeOptions({ generateId }));

		expect(generateId).toHaveBeenCalledTimes(1);
		expect(mocks.deliver).toHaveBeenCalledWith(
			'ses_1',
			expect.objectContaining({
				id: 'env-custom',
				metadata: expect.objectContaining({ envelopeId: 'env-custom' }),
			}),
		);
		expect(mocks.confirmDelivered).toHaveBeenCalledWith('ses_1', 'msg_ack', {
			timeoutMs: 30_000,
		});
	});

	it('WHEN generateId is absent it generates a server-valid msg_ prefixed id', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_1',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);
		const options = makeOptions();
		delete options.generateId;

		await sendEnvelope(client, registry, makeRequest(), options);

		const deliverInput = mocks.deliver.mock.calls[0]?.[1];
		expect(deliverInput.id).toMatch(/^msg_/);
		expect(deliverInput.metadata.envelopeId).toBe(deliverInput.id);
	});

	it('WHEN request timeoutSeconds is provided it overrides the options timeout for confirmation', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_1',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);

		await sendEnvelope(
			client,
			registry,
			makeRequest({ timeoutSeconds: 5 }),
			makeOptions({ timeoutSeconds: 30 }),
		);

		expect(mocks.confirmDelivered).toHaveBeenCalledWith('ses_1', 'msg_ack', {
			timeoutMs: 5_000,
		});
	});

	it('WHEN request timeoutSeconds is absent it uses the options timeout for confirmation', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();
		mocks.getSession.mockResolvedValue(
			makeSessionFixture({
				id: 'ses_1',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		);
		mocks.deliver.mockResolvedValue({ id: 'msg_ack', type: 'user' });
		mocks.confirmDelivered.mockResolvedValue(undefined);

		await sendEnvelope(client, registry, makeRequest(), makeOptions({ timeoutSeconds: 12 }));

		expect(mocks.confirmDelivered).toHaveBeenCalledWith('ses_1', 'msg_ack', {
			timeoutMs: 12_000,
		});
	});

	it('WHEN the request is invalid it rejects with INVALID_PARAMS before any client call', async () => {
		const { client, mocks } = createOpencodeClientMock();
		const registry = setupExistingRegistry();

		await expect(
			sendEnvelope(client, registry, makeRequest({ to: 'bad name' }), makeOptions()),
		).rejects.toMatchObject({
			code: 'INVALID_PARAMS',
		});

		expect(mocks.getSession).not.toHaveBeenCalled();
		expect(mocks.createSession).not.toHaveBeenCalled();
		expect(mocks.deliver).not.toHaveBeenCalled();
		expect(mocks.confirmDelivered).not.toHaveBeenCalled();
	});
});
