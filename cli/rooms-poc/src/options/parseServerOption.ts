import type { Command } from 'commander';

export function parseServerOption(command: Command): string | undefined {
	const { server } = command.optsWithGlobals();
	if (typeof server !== 'string' || server.length === 0) {
		return undefined;
	}
	return server;
}
