import type { RoomsResult } from '../../types.js';

export function formatHumanLine(result: RoomsResult): string {
	if (!result.ok) {
		return `error: ${result.error.code}: ${result.error.message}`;
	}

	if ('identities' in result) {
		if (result.identities.length === 0) {
			return 'identities: none';
		}
		const names = result.identities.map(identity => identity.identity);
		return `identities: ${names.join(', ')}`;
	}

	return `identity: ${result.identity.identity} (${result.identity.sessionId})`;
}
