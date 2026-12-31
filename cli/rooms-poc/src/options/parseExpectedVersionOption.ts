import type { Command } from 'commander';

export function parseExpectedVersionOption(command: Command): string | undefined {
	const { expectedVersion } = command.optsWithGlobals();
	if (typeof expectedVersion !== 'string' || expectedVersion.length === 0) {
		return undefined;
	}
	return expectedVersion;
}
