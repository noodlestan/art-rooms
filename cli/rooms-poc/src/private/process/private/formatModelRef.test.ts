import { describe, expect, it } from 'vitest';

import { formatModelRef } from './formatModelRef.js';

describe('formatModelRef', () => {
	it('WHEN the model is undefined it returns undefined', () => {
		expect(formatModelRef(undefined)).toBeUndefined();
	});

	it('WHEN the model exists it formats provider/model', () => {
		expect(
			formatModelRef({
				providerID: 'provider',
				id: 'model',
				variant: 'high',
			}),
		).toBe('provider/model');
	});
});
