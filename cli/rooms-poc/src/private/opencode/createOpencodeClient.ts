import { OpenCode } from '@opencode/client';
import type {
	ServerInfo,
	SessionActive,
	SessionCreateInput,
	SessionInboxInfo,
	SessionInboxUser,
	SessionInfo,
	SessionListInput,
	SessionMessagesResponse,
	SessionPromptInput,
} from '@opencode/client';
import { Service } from '@opencode/client/service';

import type { RoomsConfig } from '../../config/types.js';

import { RoomsError } from './RoomsError.js';
import { mapOpencodeError } from './mapOpencodeError.js';
import { confirmDelivery } from './private/confirmDelivery.js';
import { resolveEndpoint } from './private/resolveEndpoint.js';
import type {
	ConfirmDeliveryOptions,
	CreateRoomSessionInput,
	DeliverInput,
	ListMessagesInput,
	ListSessionsInput,
	OpencodeApi,
	OpencodeClient,
	OpencodeSdkDependencies,
	SubscribeEventsOptions,
	WaitForSessionOptions,
} from './types.js';

type ClientState = {
	api?: OpencodeApi;
};

const defaultDependencies: OpencodeSdkDependencies = {
	discover: Service.discover,
	headers: Service.headers,
	makeClient: options => OpenCode.make(options),
};

export function createOpencodeClient(
	config: RoomsConfig,
	dependencies: OpencodeSdkDependencies = defaultDependencies,
): OpencodeClient {
	const state: ClientState = {};
	const abortController = new AbortController();

	function requireApi(): OpencodeApi {
		if (state.api === undefined) {
			throw new RoomsError('SERVER_ERROR', 'Opencode client is not attached.');
		}
		return state.api;
	}

	return {
		async attach(): Promise<ServerInfo> {
			try {
				const endpoint = await resolveEndpoint(config, dependencies);
				const headers = dependencies.headers(endpoint);
				const api = dependencies.makeClient({ baseUrl: endpoint.url, headers });
				const info = await api.server.info();

				if (info.version !== config.expectedVersion) {
					throw new RoomsError(
						'SERVER_ERROR',
						`Opencode server version mismatch: expected ${config.expectedVersion}, observed ${info.version}.`,
					);
				}

				state.api = api;
				return info;
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async listSessions(input: ListSessionsInput = {}): Promise<SessionInfo[]> {
			try {
				const api = requireApi();
				const sessions: SessionInfo[] = [];
				let cursor: string | undefined;

				do {
					const request: SessionListInput = {
						directory: input.directory,
						search: input.search,
						limit: input.limit,
						cursor,
					};
					const response = await api.session.list(request);
					sessions.push(...response.data);
					cursor = response.cursor.next ?? undefined;
				} while (cursor !== undefined);

				return sessions;
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async getSession(sessionID: string): Promise<SessionInfo> {
			try {
				return await requireApi().session.get({ sessionID });
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async createSession(input: CreateRoomSessionInput): Promise<SessionInfo> {
			try {
				const request: SessionCreateInput = {
					title: input.title,
					agent: input.agent,
					model: input.model,
					location: input.directory === undefined ? undefined : { directory: input.directory },
					metadata: input.metadata,
				};
				return await requireApi().session.create(request);
			} catch (error) {
				throw mapOpencodeError(error, 'SESSION_START_FAILED');
			}
		},

		async removeSession(sessionID: string): Promise<void> {
			try {
				await requireApi().session.remove({ sessionID });
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async listActiveSessions(): Promise<Record<string, SessionActive>> {
			try {
				return await requireApi().session.active();
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async listMessages(input: ListMessagesInput): Promise<SessionMessagesResponse> {
			try {
				return await requireApi().message.list({
					sessionID: input.sessionID,
					limit: input.limit,
					order: input.order,
					cursor: input.cursor,
				});
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async listInbox(sessionID: string): Promise<SessionInboxInfo[]> {
			try {
				return await requireApi().session.inbox.list({ sessionID });
			} catch (error) {
				throw mapOpencodeError(error, 'SERVER_ERROR');
			}
		},

		async deliver(sessionID: string, input: DeliverInput): Promise<SessionInboxUser> {
			try {
				const request: SessionPromptInput = {
					sessionID,
					id: input.id,
					text: input.text,
					metadata: input.metadata,
					delivery: input.delivery ?? 'steer',
				};
				return await requireApi().session.prompt(request);
			} catch (error) {
				throw mapOpencodeError(error, 'DELIVERY_FAILED');
			}
		},

		async waitForSession(sessionID: string, options: WaitForSessionOptions = {}): Promise<void> {
			try {
				await requireApi().experimental.session.wait({ sessionID }, { signal: options.signal });
			} catch (error) {
				throw mapOpencodeError(error, 'DELIVERY_FAILED');
			}
		},

		subscribeEvents(options?: SubscribeEventsOptions): AsyncIterable<unknown> {
			const api = requireApi();
			const requestOptions: SubscribeEventsOptions = {
				...options,
				signal: options?.signal ?? abortController.signal,
			};
			return api.event.subscribe(requestOptions);
		},

		async confirmDelivered(
			sessionID: string,
			messageId: string,
			options?: ConfirmDeliveryOptions,
		): Promise<void> {
			try {
				const timeoutMs = options?.timeoutMs ?? config.confirmationTimeoutSeconds * 1000;
				await confirmDelivery(requireApi(), sessionID, messageId, timeoutMs);
			} catch (error) {
				throw mapOpencodeError(error, 'DELIVERY_FAILED');
			}
		},

		dispose(): void {
			abortController.abort();
		},
	};
}
