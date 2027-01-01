import { randomUUID } from 'node:crypto';

import type { LoggerAPI } from '@art-lib/logger';

import { ROOM_NAME, SESSION_TITLE_PREFIX } from '../../config/constants.js';
import { CLI_NAME } from '../../constants.js';
import type { Identity } from '../../types.js';
import { parseModelRef, validateEnvelopeRequest } from '../envelope/index.js';
import { RoomsError } from '../opencode/index.js';
import type { OpencodeClient } from '../opencode/index.js';

import { formatModelRef } from './private/formatModelRef.js';
import { mapRegistryEntryToIdentity } from './private/mapRegistryEntryToIdentity.js';
import type {
	IdentityRegistry,
	IdentityRegistryEntry,
	SendEnvelopeOptions,
	SendEnvelopeRequest,
} from './types.js';

function generateEnvelopeId(): string {
	return `msg_${randomUUID()}`;
}

function validateTimeoutSeconds(timeoutSeconds: number): void {
	const isValid = Number.isFinite(timeoutSeconds) && timeoutSeconds > 0;
	if (!isValid) {
		throw new RoomsError(
			'INVALID_PARAMS',
			`Invalid --timeout value '${timeoutSeconds}': expected a positive number of seconds.`,
		);
	}
}

function logRollbackWarning(
	logger: LoggerAPI | undefined,
	sessionId: string,
	identity: string,
	detail: string,
): void {
	if (logger === undefined) {
		return;
	}
	logger.log({
		level: 'warning',
		text: `Failed to remove session '${sessionId}' for identity '${identity}': ${detail}`,
		ts: Date.now(),
	});
}

async function rollbackCreatedSession(
	client: OpencodeClient,
	registry: IdentityRegistry,
	entry: IdentityRegistryEntry,
	identity: string,
	logger?: LoggerAPI,
): Promise<void> {
	try {
		await client.removeSession(entry.sessionId);
	} catch (error) {
		if (error instanceof RoomsError && error.code === 'UNKNOWN_IDENTITY') {
			registry.remove(identity);
			return;
		}
		const detail = error instanceof Error ? error.message : String(error);
		logRollbackWarning(logger, entry.sessionId, identity, detail);
		return;
	}

	registry.remove(identity);
}

export async function sendEnvelope(
	client: OpencodeClient,
	registry: IdentityRegistry,
	request: SendEnvelopeRequest,
	options: SendEnvelopeOptions,
): Promise<Identity> {
	validateEnvelopeRequest(request);

	const timeoutSeconds = request.timeoutSeconds ?? options.timeoutSeconds;
	validateTimeoutSeconds(timeoutSeconds);

	const generateId = options.generateId ?? generateEnvelopeId;
	const envelopeId = generateId();
	const delivery = request.queue === true ? 'queue' : 'steer';
	const modelRef = request.model === undefined ? undefined : parseModelRef(request.model);

	let entry = registry.get(request.to);
	let created = false;

	if (entry !== undefined) {
		try {
			const session = await client.getSession(entry.sessionId);
			entry = {
				identity: request.to,
				room: ROOM_NAME,
				sessionId: session.id,
				agent: session.agent,
				model: formatModelRef(session.model),
			};
			registry.register(entry);
			created = false;
		} catch (error) {
			if (error instanceof RoomsError && error.code === 'UNKNOWN_IDENTITY') {
				registry.remove(request.to);
				entry = undefined;
			} else {
				throw error;
			}
		}
	}

	if (entry === undefined) {
		const title = `${SESSION_TITLE_PREFIX}:${ROOM_NAME}:${request.to}`;
		const model =
			modelRef === undefined
				? undefined
				: {
						providerID: modelRef.providerID,
						id: modelRef.id,
						variant: request.variant,
					};
		const sessionMetadata = {
			source: CLI_NAME,
			room: ROOM_NAME,
			identity: request.to,
		};
		const session = await client.createSession({
			title,
			model,
			metadata: sessionMetadata,
			directory: options.projectDirectory,
		});
		entry = {
			identity: request.to,
			room: ROOM_NAME,
			sessionId: session.id,
			agent: session.agent,
			model: formatModelRef(session.model),
		};
		registry.register(entry);
		created = true;
	}

	const deliveryMetadata = {
		source: CLI_NAME,
		room: ROOM_NAME,
		envelopeId,
		from: request.from,
		to: request.to,
		reportTo: request.reportTo,
	};

	try {
		const ack = await client.deliver(entry.sessionId, {
			id: envelopeId,
			text: request.text,
			metadata: deliveryMetadata,
			delivery,
		});
		await client.confirmDelivered(entry.sessionId, ack.id, {
			timeoutMs: timeoutSeconds * 1000,
		});
	} catch (error) {
		if (created) {
			await rollbackCreatedSession(client, registry, entry, request.to, options.logger);
		}
		throw error;
	}

	const identity = mapRegistryEntryToIdentity(entry);

	return {
		...identity,
		created,
	};
}
