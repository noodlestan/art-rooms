import type { Identity } from '../../../types.js';
import type { IdentityRegistryEntry } from '../types.js';

export function mapRegistryEntryToIdentity(entry: IdentityRegistryEntry): Identity {
	const identity: Identity = {
		identity: entry.identity,
		room: entry.room,
		sessionId: entry.sessionId,
	};

	if (entry.agent !== undefined) {
		identity.agent = entry.agent;
	}

	if (entry.model !== undefined) {
		identity.model = entry.model;
	}

	return identity;
}
