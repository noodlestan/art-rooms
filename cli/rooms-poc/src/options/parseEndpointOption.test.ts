import { Command } from 'commander';
import { describe, expect, it } from 'vitest';

import { parseEndpointOption } from './parseEndpointOption.js';

function makeCommand(args: string[]): Command {
	const program = new Command();
	program.option('--endpoint <url>');
	program.parse(['node', 'test', ...args], { from: 'user' });
	return program;
}

describe('parseEndpointOption', () => {
	it('WHEN --endpoint is set it returns the URL', () => {
		expect(parseEndpointOption(makeCommand(['--endpoint', 'http://127.0.0.1:47870']))).toBe(
			'http://127.0.0.1:47870',
		);
	});

	it('WHEN --endpoint is absent or empty it returns undefined', () => {
		expect(parseEndpointOption(makeCommand([]))).toBeUndefined();
		expect(parseEndpointOption(makeCommand(['--endpoint', '']))).toBeUndefined();
	});
});
