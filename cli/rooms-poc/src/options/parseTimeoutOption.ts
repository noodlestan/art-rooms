import type { Command } from 'commander';

export function parseTimeoutOption(command: Command): number | undefined {
	const { timeout } = command.optsWithGlobals();
	if (timeout === undefined || timeout === null || timeout === '') {
		return undefined;
	}

	const seconds = Number(timeout);

	if (!Number.isFinite(seconds) || seconds <= 0) {
		throw new Error(`Invalid --timeout value '${timeout}': expected a positive number of seconds.`);
	}

	return seconds;
}
