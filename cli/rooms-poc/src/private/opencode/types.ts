import type {
	JsonValue,
	OpenCodeClient,
	OpenCodeEvent,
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
import type { DiscoverOptions, Endpoint } from '@opencode/client/service';

import type { RoomsConfig } from '../../config/types.js';

export type OpencodeApi = OpenCodeClient;

export type OpencodeClientOptions = {
	baseUrl: string;
	headers?: RequestInit['headers'];
};

export type OpencodeEventType = Exclude<OpenCodeEvent['type'], 'server.connected'>;

export type OpencodeSdkDependencies = {
	discover: (options?: DiscoverOptions) => Promise<Endpoint | undefined>;
	headers: (endpoint: Endpoint) => { authorization: string } | undefined;
	makeClient: (options: OpencodeClientOptions) => OpencodeApi;
};

export type SubscribeEventsOptions = {
	types?: ReadonlyArray<OpencodeEventType>;
	signal?: AbortSignal;
};

export type ListSessionsInput = {
	directory?: string;
	search?: string;
	limit?: number;
};

export type CreateRoomSessionInput = {
	title: string;
	agent?: string;
	model?: {
		providerID: string;
		id: string;
		variant?: string;
	};
	metadata?: Record<string, JsonValue>;
	directory?: string;
};

export type ListMessagesInput = {
	sessionID: string;
	limit?: number;
	order?: 'asc' | 'desc';
	cursor?: string;
};

export type DeliverInput = {
	id: string;
	text: string;
	metadata?: Record<string, JsonValue>;
	delivery?: 'steer' | 'queue';
};

export type WaitForSessionOptions = {
	signal?: AbortSignal;
};

export type ConfirmDeliveryOptions = {
	timeoutMs?: number;
};

export type OpencodeClient = {
	attach(): Promise<ServerInfo>;
	listSessions(input?: ListSessionsInput): Promise<SessionInfo[]>;
	getSession(sessionID: string): Promise<SessionInfo>;
	createSession(input: CreateRoomSessionInput): Promise<SessionInfo>;
	removeSession(sessionID: string): Promise<void>;
	listActiveSessions(): Promise<Record<string, SessionActive>>;
	listMessages(input: ListMessagesInput): Promise<SessionMessagesResponse>;
	listInbox(sessionID: string): Promise<SessionInboxInfo[]>;
	deliver(sessionID: string, input: DeliverInput): Promise<SessionInboxUser>;
	waitForSession(sessionID: string, options?: WaitForSessionOptions): Promise<void>;
	subscribeEvents(options?: SubscribeEventsOptions): AsyncIterable<unknown>;
	confirmDelivered(
		sessionID: string,
		messageId: string,
		options?: ConfirmDeliveryOptions,
	): Promise<void>;
	dispose(): void;
};

export type OpencodeClientFactory = (
	config: RoomsConfig,
	dependencies?: OpencodeSdkDependencies,
) => OpencodeClient;

export type { SessionCreateInput, SessionListInput, SessionPromptInput };
