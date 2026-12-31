import { Command } from 'commander';
import { describe, expect, it } from 'vitest';

import { parseTimeoutOption } from './parseTimeoutOption.js';

function makeCommand(args: string[]): Command {
	const program = new Command();
	program.option('--timeout <seconds>');
	program.parse(['node', 'test', ...args], { from: 'user' });
	return program;
}

describe('parseTimeoutOption', () => {
	it('WHEN --timeout is a positive number it returns it as seconds', () => {
		expect(parseTimeoutOption(makeCommand(['--timeout', '15']))).toBe(15);
		expect(parseTimeoutOption(makeCommand(['--timeout', '0.5']))).toBe(0.5);
	});

	it('WHEN --timeout is absent it returns undefined', () => {
		expect(parseTimeoutOption(makeCommand([]))).toBeUndefined();
	});

	it('WHEN --timeout is not a positive number it throws', () => {
		expect(() => parseTimeoutOption(makeCommand(['--timeout', 'abc']))).toThrow(
			'Invalid --timeout value',
		);
		expect(() => parseTimeoutOption(makeCommand(['--timeout', '0']))).toThrow(
			'Invalid --timeout value',
		);
		expect(() => parseTimeoutOption(makeCommand(['--timeout', '-5']))).toThrow(
			'Invalid --timeout value',
		);
	});
});
