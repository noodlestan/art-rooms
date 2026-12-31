import type { Command } from 'commander';

export function parseEndpointOption(command: Command): string | undefined {
	const { endpoint } = command.optsWithGlobals();
	if (typeof endpoint !== 'string' || endpoint.length === 0) {
		return undefined;
	}
	return endpoint;
}
