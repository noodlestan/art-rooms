import type { Identity } from '../../types.js';

const IDENTITIES_TABLE_HEADERS = ['identity', 'agent', 'model', 'session', 'last activity'];
const MISSING_VALUE = '-';

function formatLastActivity(lastActivity?: number): string {
	if (lastActivity === undefined) {
		return MISSING_VALUE;
	}
	return new Date(lastActivity).toISOString();
}

export function formatIdentitiesTable(identities: Identity[]): string {
	const rows = identities.map(identity => [
		identity.identity,
		identity.agent ?? MISSING_VALUE,
		identity.model ?? MISSING_VALUE,
		identity.sessionId,
		formatLastActivity(identity.lastActivity),
	]);
	const allRows = [IDENTITIES_TABLE_HEADERS, ...rows];
	const columnWidths = IDENTITIES_TABLE_HEADERS.map((_, columnIndex) =>
		Math.max(...allRows.map(row => row[columnIndex]?.length ?? 0)),
	);
	const lines = allRows.map(row =>
		row
			.map((cell, columnIndex) =>
				columnIndex === row.length - 1 ? cell : cell.padEnd(columnWidths[columnIndex] ?? 0),
			)
			.join(' | '),
	);

	return lines.join('\n');
}
