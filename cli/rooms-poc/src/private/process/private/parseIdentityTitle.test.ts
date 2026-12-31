import { describe, expect, it } from 'vitest';

import { parseIdentityTitle } from './parseIdentityTitle.js';

describe('parseIdentityTitle', () => {
	it('WHEN the title follows the convention it returns room and identity', () => {
		expect(parseIdentityTitle('envelope:main:alpha-1')).toEqual({
			room: 'main',
			identity: 'alpha-1',
		});
	});

	it('WHEN the title is missing or does not follow the convention it returns undefined', () => {
		expect(parseIdentityTitle(undefined)).toBeUndefined();
		expect(parseIdentityTitle('alpha')).toBeUndefined();
		expect(parseIdentityTitle('other:main:alpha')).toBeUndefined();
		expect(parseIdentityTitle('envelope:other:alpha')).toBeUndefined();
		expect(parseIdentityTitle('envelope:main:alpha:extra')).toBeUndefined();
		expect(parseIdentityTitle('envelope:main:')).toBeUndefined();
		expect(parseIdentityTitle('envelope:main:bad name')).toBeUndefined();
	});
});
