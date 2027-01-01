import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';

import type { MessageLevel } from '@art-lib/logger';

import type { RoomsConfig } from '../../config/types.js';
import { RoomsError } from '../opencode/RoomsError.js';
import { createOpencodeClient } from '../opencode/createOpencodeClient.js';
import type { OpencodeClient } from '../opencode/types.js';

import {
	HTTP_STATUS_BAD_REQUEST,
	HTTP_STATUS_INTERNAL_SERVER_ERROR,
	HTTP_STATUS_NOT_FOUND,
	HTTP_STATUS_OK,
	PROCESS_ENVELOPES_PATH,
	PROCESS_HEALTH_PATH,
	PROCESS_IDENTITIES_PATH,
} from './constants.js';
import { createIdentityRegistry } from './createIdentityRegistry.js';
import { mapRegistryEntryToIdentity } from './private/mapRegistryEntryToIdentity.js';
import { readJsonBody } from './private/readJsonBody.js';
import { sendEnvelope } from './sendEnvelope.js';
import type {
	IdentityRegistry,
	RoomsProcess,
	RoomsProcessOptions,
	SendEnvelopeRequest,
} from './types.js';

type ListenParameters = {
	hostname: string;
	port: number;
};

function isLoopbackHostname(hostname: string): boolean {
	if (hostname === 'localhost' || hostname === '::1') {
		return true;
	}

	const match = /^127\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
	return match !== null && match.slice(1).every(octet => Number(octet) <= 255);
}

export function readListenParameters(endpoint: string): ListenParameters {
	let url: URL;

	try {
		url = new URL(endpoint);
	} catch (error) {
		throw new RoomsError('INVALID_PARAMS', `Invalid process endpoint '${endpoint}'.`, {
			cause: error,
		});
	}

	if (url.protocol !== 'http:') {
		throw new RoomsError(
			'INVALID_PARAMS',
			`Invalid process endpoint '${endpoint}': expected an http URL.`,
		);
	}

	const port = url.port.length > 0 ? Number(url.port) : 80;
	const rawHostname = url.hostname.length > 0 ? url.hostname : '127.0.0.1';
	const hostname =
		rawHostname.startsWith('[') && rawHostname.endsWith(']')
			? rawHostname.slice(1, -1)
			: rawHostname;

	if (!isLoopbackHostname(hostname)) {
		throw new RoomsError(
			'INVALID_PARAMS',
			`Invalid process endpoint '${endpoint}': expected a loopback host.`,
		);
	}

	return {
		hostname,
		port,
	};
}

function readServerAddress(httpServer: Server, hostname: string): string {
	const serverAddress = httpServer.address();
	const host = hostname.includes(':') ? `[${hostname}]` : hostname;

	if (serverAddress === null || typeof serverAddress === 'string') {
		return `http://${host}`;
	}

	return `http://${host}:${serverAddress.port}`;
}

function writeJsonResponse(response: ServerResponse, statusCode: number, body: unknown): void {
	response.writeHead(statusCode, { 'content-type': 'application/json' });
	response.end(JSON.stringify(body));
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function handleSendEnvelope(
	request: IncomingMessage,
	response: ServerResponse,
	registry: IdentityRegistry,
	client: OpencodeClient,
	config: RoomsConfig,
	options: RoomsProcessOptions,
): Promise<void> {
	try {
		const body = await readJsonBody(request);

		if (!isJsonObject(body)) {
			throw new RoomsError('INVALID_PARAMS', 'Request body must be a JSON object.');
		}

		const sendOptions = {
			projectDirectory: config.projectDirectory,
			timeoutSeconds: config.confirmationTimeoutSeconds,
			logger: options.logger,
		};
		const identity = await sendEnvelope(client, registry, body as SendEnvelopeRequest, sendOptions);
		writeJsonResponse(response, HTTP_STATUS_OK, {
			ok: true,
			identity,
		});
	} catch (error) {
		const isInvalidParams = error instanceof RoomsError && error.code === 'INVALID_PARAMS';
		const status = isInvalidParams ? HTTP_STATUS_BAD_REQUEST : HTTP_STATUS_INTERNAL_SERVER_ERROR;

		if (error instanceof RoomsError) {
			writeJsonResponse(response, status, {
				ok: false,
				error: {
					code: error.code,
					message: error.message,
				},
			});
			return;
		}

		const detail = error instanceof Error ? error.message : String(error);
		writeJsonResponse(response, status, {
			ok: false,
			error: {
				code: 'SERVER_ERROR',
				message: `Failed to send envelope: ${detail}`,
			},
		});
	}
}

async function handleRequest(
	request: IncomingMessage,
	response: ServerResponse,
	registry: IdentityRegistry,
	client: OpencodeClient,
	config: RoomsConfig,
	options: RoomsProcessOptions,
): Promise<void> {
	const url = new URL(request.url ?? '/', 'http://127.0.0.1');

	if (request.method === 'GET' && url.pathname === PROCESS_HEALTH_PATH) {
		writeJsonResponse(response, HTTP_STATUS_OK, { ok: true });
		return;
	}

	if (request.method === 'GET' && url.pathname === PROCESS_IDENTITIES_PATH) {
		const sessions = await client.listSessions();
		const activityBySessionId = new Map(
			sessions.map(session => [session.id, session.time.updated]),
		);
		const identities = registry
			.list()
			.map(entry => mapRegistryEntryToIdentity(entry, activityBySessionId.get(entry.sessionId)));
		writeJsonResponse(response, HTTP_STATUS_OK, {
			ok: true,
			identities,
		});
		return;
	}

	if (request.method === 'POST' && url.pathname === PROCESS_ENVELOPES_PATH) {
		await handleSendEnvelope(request, response, registry, client, config, options);
		return;
	}

	writeJsonResponse(response, HTTP_STATUS_NOT_FOUND, {
		ok: false,
		error: {
			code: 'INVALID_PARAMS',
			message: `Unknown route: ${request.method ?? 'UNKNOWN'} ${url.pathname}`,
		},
	});
}

async function consumeEvents(
	client: OpencodeClient,
	signal: AbortSignal,
	log: (message: string, level?: MessageLevel) => void,
): Promise<void> {
	try {
		const events = client.subscribeEvents({ signal });
		const iterator = events[Symbol.asyncIterator]();

		while (true) {
			const next = await iterator.next();
			if (next.done === true) {
				break;
			}
		}
	} catch (error) {
		if (signal.aborted) {
			return;
		}
		const detail = error instanceof Error ? error.message : String(error);
		log(`Event subscription failed: ${detail}`, 'warning');
	}
}

export function createRoomsProcess(
	config: RoomsConfig,
	options: RoomsProcessOptions = {},
): RoomsProcess {
	const registry = createIdentityRegistry();
	const client = createOpencodeClient(config, options.opencodeDependencies);
	const abortController = new AbortController();
	let server: Server | undefined;
	let currentAddress: string | undefined;

	function log(message: string, level: MessageLevel = 'info'): void {
		if (options.logger === undefined) {
			return;
		}
		options.logger.log({
			level,
			text: message,
			ts: Date.now(),
		});
	}

	async function start(): Promise<string> {
		if (currentAddress !== undefined) {
			return currentAddress;
		}

		await client.attach();

		const sessions = await client.listSessions();
		const seed = registry.seedFromSessions(sessions);

		for (const ambiguous of seed.ambiguous) {
			log(
				`Skipped ambiguous identity '${ambiguous.identity}': matching sessions ${ambiguous.sessionIds.join(', ')}.`,
				'warning',
			);
		}

		const listen = readListenParameters(config.endpoint);
		const httpServer = createServer((request, response) => {
			handleRequest(request, response, registry, client, config, options).catch(error => {
				if (response.headersSent) {
					return;
				}
				const detail = error instanceof Error ? error.message : String(error);
				writeJsonResponse(response, HTTP_STATUS_INTERNAL_SERVER_ERROR, {
					ok: false,
					error: {
						code: 'SERVER_ERROR',
						message: `Failed to read identities: ${detail}`,
					},
				});
			});
		});

		await new Promise<void>((resolve, reject) => {
			httpServer.once('error', reject);
			httpServer.listen(listen.port, listen.hostname, () => {
				resolve();
			});
		});

		server = httpServer;
		currentAddress = readServerAddress(httpServer, listen.hostname);
		consumeEvents(client, abortController.signal, log);

		return currentAddress;
	}

	async function stop(): Promise<void> {
		abortController.abort();
		client.dispose();

		if (server === undefined) {
			return;
		}

		const httpServer = server;
		server = undefined;
		currentAddress = undefined;

		await new Promise<void>((resolve, reject) => {
			httpServer.close(error => {
				if (error !== undefined) {
					reject(error);
					return;
				}
				resolve();
			});
		});
	}

	return {
		start,
		stop,
		address(): string | undefined {
			return currentAddress;
		},
		registry,
	};
}
