import type { SessionMessageInfo } from '@opencode/client';
import { describe, expect, it } from 'vitest';

import { createOpencodeApiMock } from '../../../test/helpers/opencode/createOpencodeApiMock.js';
import { RoomsError } from '../RoomsError.js';

import { confirmDelivery } from './confirmDelivery.js';

function makeUserMessage(id: string, created: number): SessionMessageInfo {
	return {
		id,
		type: 'user',
		text: 'hello',
		time: { created },
	} as unknown as SessionMessageInfo;
}

function makeAssistantMessage(id: string, created: number): SessionMessageInfo {
	return {
		id,
		type: 'assistant',
		agent: 'build',
		model: { id: 'model', providerID: 'provider' },
		content: [],
		time: { created },
	} as unknown as SessionMessageInfo;
}

function makeIdleMessage(
	id: string,
	created: number,
	outcome: 'succeeded' | 'failed' | 'interrupted',
	error?: { type: string; message: string },
): SessionMessageInfo {
	return {
		id,
		type: 'idle',
		outcome,
		error,
		time: { created },
	} as unknown as SessionMessageInfo;
}

describe('confirmDelivery', () => {
	it('WHEN the inbox item transitioned and an assistant reply exists it confirms', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [makeUserMessage('msg_1', 100), makeAssistantMessage('msg_2', 200)],
			cursor: {},
		});

		await expect(confirmDelivery(api, 'ses_1', 'msg_1', 1000)).resolves.toBeUndefined();
	});

	it('WHEN the inbox item transitioned and the session ended idle succeeded it confirms', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [makeUserMessage('msg_1', 100), makeIdleMessage('msg_2', 200, 'succeeded')],
			cursor: {},
		});

		await expect(confirmDelivery(api, 'ses_1', 'msg_1', 1000)).resolves.toBeUndefined();
	});

	it('WHEN the message is still in the inbox it keeps waiting until the timeout', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([{ id: 'msg_1', type: 'user' }]);
		mocks.messageList.mockResolvedValue({
			data: [],
			cursor: {},
		});

		const promise = confirmDelivery(api, 'ses_1', 'msg_1', 20);

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'DELIVERY_FAILED',
		});
		await expect(promise).rejects.toThrow('Timed out after 20ms');
	});

	it('WHEN the session ends idle failed with provider.no-route it maps to INVALID_MODEL', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [
				makeUserMessage('msg_1', 100),
				makeIdleMessage('msg_2', 200, 'failed', {
					type: 'provider.no-route',
					message: 'Model unavailable: bogus/none',
				}),
			],
			cursor: {},
		});

		const promise = confirmDelivery(api, 'ses_1', 'msg_1', 1000);

		await expect(promise).rejects.toMatchObject({
			code: 'INVALID_MODEL',
			message: 'Model unavailable: bogus/none',
		});
	});

	it('WHEN the session ends idle failed with another error it maps to DELIVERY_FAILED', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [makeUserMessage('msg_1', 100), makeIdleMessage('msg_2', 200, 'interrupted')],
			cursor: {},
		});

		const promise = confirmDelivery(api, 'ses_1', 'msg_1', 1000);

		await expect(promise).rejects.toMatchObject({
			code: 'DELIVERY_FAILED',
			message: "Execution failed in session 'ses_1': interrupted.",
		});
	});

	it('WHEN several idle messages exist it reads the latest one', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [
				makeUserMessage('msg_1', 100),
				makeIdleMessage('msg_2', 200, 'succeeded'),
				makeIdleMessage('msg_3', 300, 'failed', {
					type: 'provider.no-route',
					message: 'Model unavailable: bogus/none',
				}),
			],
			cursor: {},
		});

		const promise = confirmDelivery(api, 'ses_1', 'msg_1', 1000);

		await expect(promise).rejects.toMatchObject({
			code: 'INVALID_MODEL',
		});
	});

	it('WHEN a pre-existing failed idle exists and the user message is not visible yet it keeps waiting and confirms once observed', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList
			.mockResolvedValueOnce({
				data: [
					makeIdleMessage('msg_0', 50, 'failed', {
						type: 'provider.no-route',
						message: 'Model unavailable: bogus/none',
					}),
				],
				cursor: {},
			})
			.mockResolvedValueOnce({
				data: [makeUserMessage('msg_1', 100), makeAssistantMessage('msg_2', 200)],
				cursor: {},
			});

		await expect(confirmDelivery(api, 'ses_1', 'msg_1', 1000)).resolves.toBeUndefined();
		expect(mocks.messageList).toHaveBeenCalledTimes(2);
	});

	it('WHEN a pre-existing failed idle is older than the observed user message it is ignored', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [
				makeIdleMessage('msg_0', 50, 'failed', {
					type: 'provider.no-route',
					message: 'Model unavailable: bogus/none',
				}),
				makeUserMessage('msg_1', 100),
				makeAssistantMessage('msg_2', 200),
			],
			cursor: {},
		});

		await expect(confirmDelivery(api, 'ses_1', 'msg_1', 1000)).resolves.toBeUndefined();
	});

	it('WHEN the user message never becomes visible and a pre-existing failed idle exists it times out with DELIVERY_FAILED', async () => {
		const { api, mocks } = createOpencodeApiMock();
		mocks.sessionInboxList.mockResolvedValue([]);
		mocks.messageList.mockResolvedValue({
			data: [
				makeIdleMessage('msg_0', 50, 'failed', {
					type: 'provider.no-route',
					message: 'Model unavailable: bogus/none',
				}),
			],
			cursor: {},
		});

		const promise = confirmDelivery(api, 'ses_1', 'msg_1', 20);

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'DELIVERY_FAILED',
		});
		await expect(promise).rejects.toThrow('Timed out after 20ms');
	});
});
