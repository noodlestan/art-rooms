import { describe, expect, it } from 'vitest';

import { formatIdentitiesTable } from './formatIdentitiesTable.js';

describe('formatIdentitiesTable', () => {
	it('WHEN identities are populated it renders aligned columns', () => {
		const table = formatIdentitiesTable([
			{
				identity: 'alpha',
				room: 'main',
				agent: 'build',
				model: 'provider/model',
				sessionId: 'ses_1',
				lastActivity: 1_700_000_000_000,
			},
			{
				identity: 'beta',
				room: 'main',
				agent: 'plan',
				model: 'provider/model',
				sessionId: 'ses_2',
				lastActivity: 1_700_000_100_000,
			},
		]);

		expect(table).toBe(
			[
				'identity | agent | model          | session | last activity',
				'alpha    | build | provider/model | ses_1   | 2023-11-14T22:13:20.000Z',
				'beta     | plan  | provider/model | ses_2   | 2023-11-14T22:15:00.000Z',
			].join('\n'),
		);
	});

	it('WHEN fields are sparse it renders dashes for missing values', () => {
		const table = formatIdentitiesTable([
			{
				identity: 'gamma',
				room: 'main',
				sessionId: 'ses_3',
			},
		]);

		expect(table).toBe(
			[
				'identity | agent | model | session | last activity',
				'gamma    | -     | -     | ses_3   | -',
			].join('\n'),
		);
	});

	it('WHEN the list is empty it renders only the headers', () => {
		expect(formatIdentitiesTable([])).toBe('identity | agent | model | session | last activity');
	});
});
