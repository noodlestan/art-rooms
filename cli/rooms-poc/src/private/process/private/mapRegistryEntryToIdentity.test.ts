import { describe, expect, it } from 'vitest';

import { mapRegistryEntryToIdentity } from './mapRegistryEntryToIdentity.js';

describe('mapRegistryEntryToIdentity', () => {
	it('WHEN the entry has agent and model it includes them', () => {
		const identity = mapRegistryEntryToIdentity({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			agent: 'build',
			model: 'provider/model',
		});

		expect(identity).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			agent: 'build',
			model: 'provider/model',
		});
	});

	it('WHEN the entry has no agent or model it omits them', () => {
		const identity = mapRegistryEntryToIdentity({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
		});

		expect(identity).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
		});
		expect('agent' in identity).toBe(false);
		expect('model' in identity).toBe(false);
		expect('lastActivity' in identity).toBe(false);
	});

	it('WHEN lastActivity is provided it includes it', () => {
		const identity = mapRegistryEntryToIdentity(
			{
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
			},
			1_700_000_000_000,
		);

		expect(identity).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			lastActivity: 1_700_000_000_000,
		});
	});
});
