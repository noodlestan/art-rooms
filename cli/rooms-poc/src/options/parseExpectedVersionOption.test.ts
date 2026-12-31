import { Command } from 'commander';
import { describe, expect, it } from 'vitest';

import { parseExpectedVersionOption } from './parseExpectedVersionOption.js';

function makeCommand(args: string[]): Command {
	const program = new Command();
	program.option('--expected-version <version>');
	program.parse(['node', 'test', ...args], { from: 'user' });
	return program;
}

describe('parseExpectedVersionOption', () => {
	it('WHEN --expected-version is set it returns the version', () => {
		expect(parseExpectedVersionOption(makeCommand(['--expected-version', '2.2.5']))).toBe('2.2.5');
	});

	it('WHEN --expected-version is absent or empty it returns undefined', () => {
		expect(parseExpectedVersionOption(makeCommand([]))).toBeUndefined();
		expect(parseExpectedVersionOption(makeCommand(['--expected-version', '']))).toBeUndefined();
	});
});
