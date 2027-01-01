import type { SessionInfo } from '@opencode/client';

import { ROOM_NAME } from '../../config/constants.js';

import { formatModelRef } from './private/formatModelRef.js';
import { parseIdentityTitle } from './private/parseIdentityTitle.js';
import type {
	AmbiguousIdentity,
	IdentityRegistry,
	IdentityRegistryEntry,
	RegistrySeedResult,
} from './types.js';

export function createIdentityRegistry(): IdentityRegistry {
	const entries = new Map<string, IdentityRegistryEntry>();

	return {
		seedFromSessions(sessions: SessionInfo[]): RegistrySeedResult {
			const candidates = new Map<string, SessionInfo[]>();

			for (const session of sessions) {
				const parsed = parseIdentityTitle(session.title);

				if (parsed === undefined) {
					continue;
				}

				const matched = candidates.get(parsed.identity);

				if (matched === undefined) {
					candidates.set(parsed.identity, [session]);
				} else {
					matched.push(session);
				}
			}

			const registered: IdentityRegistryEntry[] = [];
			const ambiguous: AmbiguousIdentity[] = [];

			for (const [identity, matched] of candidates) {
				if (matched.length > 1) {
					ambiguous.push({
						identity,
						sessionIds: matched.map(session => session.id),
					});
					continue;
				}

				const session = matched[0];

				if (session === undefined) {
					continue;
				}

				const entry: IdentityRegistryEntry = {
					identity,
					room: ROOM_NAME,
					sessionId: session.id,
					agent: session.agent,
					model: formatModelRef(session.model),
				};

				entries.set(identity, entry);
				registered.push(entry);
			}

			return {
				registered,
				ambiguous,
			};
		},

		register(entry: IdentityRegistryEntry): void {
			entries.set(entry.identity, entry);
		},

		list(): IdentityRegistryEntry[] {
			return [...entries.values()];
		},

		get(identity: string): IdentityRegistryEntry | undefined {
			return entries.get(identity);
		},

		remove(identity: string): void {
			entries.delete(identity);
		},
	};
}
