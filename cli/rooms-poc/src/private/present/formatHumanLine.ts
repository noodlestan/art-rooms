import type { RoomsResult } from '../../types.js';

import { formatIdentitiesTable } from './formatIdentitiesTable.js';

export function formatHumanLine(result: RoomsResult): string {
	if (!result.ok) {
		return `error: ${result.error.code}: ${result.error.message}`;
	}

	if ('identities' in result) {
		if (result.identities.length === 0) {
			return 'identities: none';
		}
		return formatIdentitiesTable(result.identities);
	}

	return `identity: ${result.identity.identity} (${result.identity.sessionId})`;
}
