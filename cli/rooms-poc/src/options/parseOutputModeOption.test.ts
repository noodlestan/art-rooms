import { Command } from 'commander';
import { describe, expect, it } from 'vitest';

import { parseOutputModeOption } from './parseOutputModeOption.js';

function makeCommand(args: string[]): Command {
	const program = new Command();
	program.option('-o, --output <mode>');
	program.parse(['node', 'test', ...args], { from: 'user' });
	return program;
}

describe('parseOutputModeOption', () => {
	it('WHEN output is quiet or verbose it returns it', () => {
		expect(parseOutputModeOption(makeCommand(['--output', 'quiet']))).toBe('quiet');
		expect(parseOutputModeOption(makeCommand(['--output', 'verbose']))).toBe('verbose');
	});

	it('WHEN output is missing or unknown it falls back to normal', () => {
		expect(parseOutputModeOption(makeCommand([]))).toBe('normal');
		expect(parseOutputModeOption(makeCommand(['--output', 'loud']))).toBe('normal');
	});
});
