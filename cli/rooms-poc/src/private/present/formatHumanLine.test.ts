import { describe, expect, it } from 'vitest';

import { formatHumanLine } from './formatHumanLine.js';

describe('formatHumanLine', () => {
	it('WHEN the result is an error it formats the code and message', () => {
		const line = formatHumanLine({
			ok: false,
			error: {
				code: 'INVALID_PARAMS',
				message: 'Missing --to.',
			},
		});

		expect(line).toBe('error: INVALID_PARAMS: Missing --to.');
	});

	it('WHEN the result lists no identities it says none', () => {
		expect(formatHumanLine({ ok: true, identities: [] })).toBe('identities: none');
	});

	it('WHEN the result lists identities it renders a table', () => {
		const line = formatHumanLine({
			ok: true,
			identities: [
				{
					identity: 'alpha',
					room: 'main',
					sessionId: 'ses_1',
				},
				{
					identity: 'beta',
					room: 'main',
					sessionId: 'ses_2',
				},
			],
		});

		expect(line).toBe(
			[
				'identity | agent | model | session | last activity',
				'alpha    | -     | -     | ses_1   | -',
				'beta     | -     | -     | ses_2   | -',
			].join('\n'),
		);
	});

	it('WHEN the result is an identity it formats name and session id', () => {
		const line = formatHumanLine({
			ok: true,
			identity: {
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
			},
		});

		expect(line).toBe('identity: alpha (ses_1)');
	});
});
