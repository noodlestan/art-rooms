import { Command } from 'commander';
import { describe, expect, it } from 'vitest';

import { parseServerOption } from './parseServerOption.js';

function makeCommand(args: string[]): Command {
	const program = new Command();
	program.option('--server <url>');
	program.parse(['node', 'test', ...args], { from: 'user' });
	return program;
}

describe('parseServerOption', () => {
	it('WHEN --server is set it returns the URL', () => {
		expect(parseServerOption(makeCommand(['--server', 'http://127.0.0.1:4096']))).toBe(
			'http://127.0.0.1:4096',
		);
	});

	it('WHEN --server is absent or empty it returns undefined', () => {
		expect(parseServerOption(makeCommand([]))).toBeUndefined();
		expect(parseServerOption(makeCommand(['--server', '']))).toBeUndefined();
	});
});
