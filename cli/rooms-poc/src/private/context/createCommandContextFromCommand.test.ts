import { Command } from 'commander';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createCommandContextFromCommand } from './createCommandContextFromCommand.js';

const stderrWriteMock = vi.fn<(chunk: string) => void>();
const stderrWriteSpy = vi.spyOn(process.stderr, 'write').mockImplementation(chunk => {
	stderrWriteMock(String(chunk));
	return true;
});

beforeEach(() => {
	stderrWriteMock.mockClear();
});

afterAll(() => stderrWriteSpy.mockRestore());

describe('createCommandContextFromCommand', () => {
	it('WHEN command options are set it builds the context from them', () => {
		const program = new Command();
		program.option('-o, --output <mode>');
		const command = program
			.command('test')
			.option('--server <url>')
			.option('--endpoint <url>')
			.option('--expected-version <version>')
			.option('--timeout <seconds>');

		program.parse(
			[
				'--output',
				'verbose',
				'test',
				'--server',
				'http://127.0.0.1:4096',
				'--endpoint',
				'http://127.0.0.1:49000',
				'--expected-version',
				'2.2.6',
				'--timeout',
				'12',
			],
			{ from: 'user' },
		);

		const ctx = createCommandContextFromCommand(command);

		expect(ctx.config.serverUrl).toBe('http://127.0.0.1:4096');
		expect(ctx.config.endpoint).toBe('http://127.0.0.1:49000');
		expect(ctx.config.expectedVersion).toBe('2.2.6');
		expect(ctx.config.confirmationTimeoutSeconds).toBe(12);
		expect(stderrWriteMock).toHaveBeenCalled();
	});
});
