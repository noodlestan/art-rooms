import type { SessionMessageIdle, SessionMessageInfo } from '@opencode/client';

import { RoomsError } from '../RoomsError.js';
import { CONFIRMATION_POLL_INTERVAL_MS, MESSAGE_PAGE_LIMIT } from '../constants.js';
import type { OpencodeApi } from '../types.js';

import { delay } from './delay.js';

type Inspection =
	| {
			status: 'waiting';
	  }
	| {
			status: 'confirmed';
	  }
	| {
			status: 'failed';
			error: RoomsError;
	  };

function findLatestIdleMessage(
	messages: SessionMessageInfo[],
	since: number,
): SessionMessageIdle | undefined {
	let latest: SessionMessageIdle | undefined;
	for (const message of messages) {
		if (message.type !== 'idle') {
			continue;
		}
		if (message.time.created < since) {
			continue;
		}
		if (latest === undefined || message.time.created >= latest.time.created) {
			latest = message;
		}
	}
	return latest;
}

function makeIdleError(idle: SessionMessageIdle, sessionID: string): RoomsError {
	const detail = idle.error?.message ?? idle.outcome;
	if (idle.error?.type === 'provider.no-route') {
		return new RoomsError('INVALID_MODEL', detail);
	}
	return new RoomsError(
		'DELIVERY_FAILED',
		`Execution failed in session '${sessionID}': ${detail}.`,
	);
}

async function inspectDelivery(
	api: OpencodeApi,
	sessionID: string,
	messageId: string,
): Promise<Inspection> {
	const inbox = await api.session.inbox.list({ sessionID });
	const messageResponse = await api.message.list({
		sessionID,
		limit: MESSAGE_PAGE_LIMIT,
		order: 'desc',
	});
	const messages = messageResponse.data;
	const inboxMessageIds = inbox.map(item => item.id);
	const userMessage = messages.find(message => message.id === messageId && message.type === 'user');

	if (userMessage === undefined) {
		return {
			status: 'waiting',
		};
	}

	const delivered = !inboxMessageIds.includes(messageId);

	if (!delivered) {
		return {
			status: 'waiting',
		};
	}

	const since = userMessage.time.created;
	const idle = findLatestIdleMessage(messages, since);

	if (idle !== undefined && idle.outcome !== 'succeeded') {
		return {
			status: 'failed',
			error: makeIdleError(idle, sessionID),
		};
	}

	const hasAssistantReply = messages.some(
		message => message.type === 'assistant' && message.time.created >= since,
	);
	const hasIdleSucceeded = idle?.outcome === 'succeeded';

	if (delivered && (hasAssistantReply || hasIdleSucceeded)) {
		return {
			status: 'confirmed',
		};
	}

	return {
		status: 'waiting',
	};
}

export async function confirmDelivery(
	api: OpencodeApi,
	sessionID: string,
	messageId: string,
	timeoutMs: number,
): Promise<void> {
	const deadline = Date.now() + timeoutMs;

	while (true) {
		const inspection = await inspectDelivery(api, sessionID, messageId);

		if (inspection.status === 'confirmed') {
			return;
		}

		if (inspection.status === 'failed') {
			throw inspection.error;
		}

		const remainingMs = deadline - Date.now();

		if (remainingMs <= 0) {
			throw new RoomsError(
				'DELIVERY_FAILED',
				`Timed out after ${timeoutMs}ms waiting for delivery confirmation of message '${messageId}' in session '${sessionID}'.`,
			);
		}

		await delay(Math.min(CONFIRMATION_POLL_INTERVAL_MS, remainingMs));
	}
}
