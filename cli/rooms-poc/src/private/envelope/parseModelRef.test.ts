import { describe, expect, it } from 'vitest';

import { RoomsError } from '../opencode/index.js';

import { parseModelRef } from './parseModelRef.js';

describe('parseModelRef', () => {
	it('WHEN the value is provider/model it returns both parts', () => {
		expect(parseModelRef('opencode-go/subq-savant-1.5')).toEqual({
			providerID: 'opencode-go',
			id: 'subq-savant-1.5',
		});
	});

	it('WHEN the model id contains slashes it splits at the first slash', () => {
		expect(parseModelRef('provider/model/sub')).toEqual({
			providerID: 'provider',
			id: 'model/sub',
		});
	});

	it('WHEN the value is invalid it rejects with INVALID_PARAMS', () => {
		const invalidValues = [
			'',
			'model',
			'/model',
			'provider/',
			'provider /model',
			'provider/model ',
		];

		for (const value of invalidValues) {
			let thrown: unknown;
			try {
				parseModelRef(value);
			} catch (error) {
				thrown = error;
			}
			expect(thrown).toBeInstanceOf(RoomsError);
			expect(thrown).toMatchObject({
				code: 'INVALID_PARAMS',
				message: `Invalid --model value '${value}': expected <provider/model>.`,
			});
		}
	});
});
