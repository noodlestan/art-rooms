import { describe, expect, it } from 'vitest';

import { CLI_NAME } from './constants.js';

describe('rooms-poc entry point', () => {
	it('FOR the package entry point — exposes the CLI name', () => {
		expect(CLI_NAME).toBe('@art-rooms/poc');
	});
});
