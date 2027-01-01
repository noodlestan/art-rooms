import type { LoggerAPI } from '@art-lib/logger';
import type { SessionInfo } from '@opencode/client';

import type { OpencodeSdkDependencies } from '../opencode/types.js';

export type IdentityRegistryEntry = {
	identity: string;
	room: string;
	sessionId: string;
	agent?: string;
	model?: string;
};

export type AmbiguousIdentity = {
	identity: string;
	sessionIds: string[];
};

export type RegistrySeedResult = {
	registered: IdentityRegistryEntry[];
	ambiguous: AmbiguousIdentity[];
};

export type IdentityRegistry = {
	seedFromSessions(sessions: SessionInfo[]): RegistrySeedResult;
	register(entry: IdentityRegistryEntry): void;
	list(): IdentityRegistryEntry[];
	get(identity: string): IdentityRegistryEntry | undefined;
	remove(identity: string): void;
};

export type SendEnvelopeRequest = {
	from: string;
	to: string;
	reportTo: string;
	text: string;
	model?: string;
	variant?: string;
	queue?: boolean;
	timeoutSeconds?: number;
};

export type SendEnvelopeOptions = {
	projectDirectory: string;
	timeoutSeconds: number;
	logger?: LoggerAPI;
	generateId?: () => string;
};

export type RoomsProcessOptions = {
	logger?: LoggerAPI;
	opencodeDependencies?: OpencodeSdkDependencies;
};

export type RoomsProcess = {
	start(): Promise<string>;
	stop(): Promise<void>;
	address(): string | undefined;
	registry: IdentityRegistry;
};
