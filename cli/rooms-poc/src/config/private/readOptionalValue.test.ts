import { describe, expect, it } from 'vitest';

import { readOptionalValue } from './readOptionalValue.js';

describe('readOptionalValue', () => {
	it('WHEN the value is undefined or empty it returns undefined', () => {
		expect(readOptionalValue(undefined)).toBeUndefined();
		expect(readOptionalValue('')).toBeUndefined();
	});

	it('WHEN the value is non-empty it returns it', () => {
		expect(readOptionalValue('value')).toBe('value');
	});
});
