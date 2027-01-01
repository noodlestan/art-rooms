import { describe, expect, it } from 'vitest';

import { makeSessionFixture } from '../../test/helpers/session/makeSessionFixture.js';

import { createIdentityRegistry } from './createIdentityRegistry.js';

describe('createIdentityRegistry', () => {
	it('WHEN sessions are seeded it registers exact title matches and ignores the rest', () => {
		const registry = createIdentityRegistry();

		const result = registry.seedFromSessions([
			makeSessionFixture({
				id: 'ses_1',
				title: 'envelope:main:alpha',
				agent: 'build',
				model: { id: 'model', providerID: 'provider', variant: 'high' },
			}),
			makeSessionFixture({
				id: 'ses_2',
				title: 'envelope:main:beta',
			}),
			makeSessionFixture({ id: 'ses_3', title: 'unrelated' }),
			makeSessionFixture({ id: 'ses_4', title: 'envelope:other:gamma' }),
			makeSessionFixture({ id: 'ses_5' }),
		]);

		expect(result.registered).toEqual([
			{
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
				agent: 'build',
				model: 'provider/model',
			},
			{
				identity: 'beta',
				room: 'main',
				sessionId: 'ses_2',
				agent: undefined,
				model: undefined,
			},
		]);
		expect(result.ambiguous).toEqual([]);
		expect(registry.list()).toEqual(result.registered);
		expect(registry.get('alpha')?.sessionId).toBe('ses_1');
	});

	it('WHEN two sessions share an identity title it skips and reports the ambiguity', () => {
		const registry = createIdentityRegistry();

		const result = registry.seedFromSessions([
			makeSessionFixture({ id: 'ses_a', title: 'envelope:main:twin' }),
			makeSessionFixture({ id: 'ses_b', title: 'envelope:main:twin' }),
		]);

		expect(result.registered).toEqual([]);
		expect(result.ambiguous).toEqual([
			{
				identity: 'twin',
				sessionIds: ['ses_a', 'ses_b'],
			},
		]);
		expect(registry.list()).toEqual([]);
		expect(registry.get('twin')).toBeUndefined();
	});

	it('WHEN an identity is removed it is no longer listed', () => {
		const registry = createIdentityRegistry();
		registry.seedFromSessions([makeSessionFixture({ id: 'ses_1', title: 'envelope:main:alpha' })]);

		registry.remove('alpha');

		expect(registry.list()).toEqual([]);
		expect(registry.get('alpha')).toBeUndefined();
	});

	it('WHEN a new entry is registered it is listed and gettable', () => {
		const registry = createIdentityRegistry();

		registry.register({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			agent: 'build',
			model: 'provider/model',
		});

		expect(registry.list()).toEqual([
			{
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
				agent: 'build',
				model: 'provider/model',
			},
		]);
		expect(registry.get('alpha')).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			agent: 'build',
			model: 'provider/model',
		});
	});

	it('WHEN the same identity is registered again it replaces the entry without duplicating it', () => {
		const registry = createIdentityRegistry();
		registry.register({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_1',
			agent: 'build',
			model: 'provider/model',
		});

		registry.register({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_2',
			agent: 'plan',
			model: 'provider/other',
		});

		expect(registry.list()).toEqual([
			{
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_2',
				agent: 'plan',
				model: 'provider/other',
			},
		]);
		expect(registry.get('alpha')).toEqual({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_2',
			agent: 'plan',
			model: 'provider/other',
		});
	});

	it('WHEN a seeded entry is registered again it is refreshed', () => {
		const registry = createIdentityRegistry();
		registry.seedFromSessions([
			makeSessionFixture({
				id: 'ses_1',
				title: 'envelope:main:alpha',
				agent: 'build',
				model: { id: 'model', providerID: 'provider' },
			}),
		]);

		registry.register({
			identity: 'alpha',
			room: 'main',
			sessionId: 'ses_2',
			agent: 'plan',
			model: 'provider/other',
		});

		expect(registry.list()).toEqual([
			{
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_2',
				agent: 'plan',
				model: 'provider/other',
			},
		]);
	});
});
