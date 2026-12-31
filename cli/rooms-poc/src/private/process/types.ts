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
	list(): IdentityRegistryEntry[];
	get(identity: string): IdentityRegistryEntry | undefined;
	remove(identity: string): void;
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
