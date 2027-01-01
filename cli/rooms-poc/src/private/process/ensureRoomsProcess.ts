import { spawn } from 'node:child_process';
import type { ChildProcess, SpawnOptions } from 'node:child_process';

import type { RoomsConfig } from '../../config/types.js';
import { RoomsError } from '../opencode/RoomsError.js';

import {
	PROCESS_HEALTH_PATH,
	PROCESS_HEALTH_TIMEOUT_MS,
	PROCESS_READY_POLL_MS,
	PROCESS_READY_TIMEOUT_MS,
} from './constants.js';

export type RoomsProcessHandle = Pick<ChildProcess, 'unref'>;

export type RoomsProcessSpawner = (
	command: string,
	args: string[],
	options: SpawnOptions,
) => Promise<RoomsProcessHandle>;

export type EnsureRoomsProcessDependencies = {
	checkHealth: (url: string) => Promise<boolean>;
	spawnProcess: RoomsProcessSpawner;
	delay: (milliseconds: number) => Promise<void>;
};

async function checkHealth(url: string): Promise<boolean> {
	try {
		const response = await fetch(url, {
			signal: AbortSignal.timeout(PROCESS_HEALTH_TIMEOUT_MS),
		});
		return response.ok;
	} catch {
		return false;
	}
}

function buildServeArgs(config: RoomsConfig): string[] {
	const args = [
		'serve',
		'--endpoint',
		config.endpoint,
		'--expected-version',
		config.expectedVersion,
	];

	if (config.serverUrl !== undefined) {
		args.push('--server', config.serverUrl);
	}

	return args;
}

function spawnProcess(
	command: string,
	args: string[],
	options: SpawnOptions,
): Promise<RoomsProcessHandle> {
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, options);

		child.once('error', reject);
		child.once('spawn', () => {
			resolve(child);
		});
	});
}

const defaultDependencies: EnsureRoomsProcessDependencies = {
	checkHealth,
	spawnProcess,
	delay: async milliseconds => {
		await new Promise(resolve => setTimeout(resolve, milliseconds));
	},
};

export async function ensureRoomsProcess(
	config: RoomsConfig,
	dependencies: EnsureRoomsProcessDependencies = defaultDependencies,
): Promise<void> {
	const healthUrl = new URL(PROCESS_HEALTH_PATH, config.endpoint).toString();

	if (await dependencies.checkHealth(healthUrl)) {
		return;
	}

	const entry = process.argv[1];

	if (entry === undefined) {
		throw new RoomsError(
			'SERVER_ERROR',
			`Cannot start rooms process at ${config.endpoint}: missing CLI entry point.`,
		);
	}

	let spawned: RoomsProcessHandle | undefined;

	try {
		spawned = await dependencies.spawnProcess(
			process.execPath,
			[entry, ...buildServeArgs(config)],
			{
				detached: true,
				stdio: 'ignore',
			},
		);
	} catch {
		// A failed spawn falls through to the bounded readiness poll.
	}

	spawned?.unref();

	const deadline = Date.now() + PROCESS_READY_TIMEOUT_MS;
	const maxPolls = Math.ceil(PROCESS_READY_TIMEOUT_MS / PROCESS_READY_POLL_MS);

	for (let attempt = 0; attempt < maxPolls; attempt++) {
		if (await dependencies.checkHealth(healthUrl)) {
			return;
		}

		const remaining = deadline - Date.now();

		if (remaining <= 0) {
			break;
		}

		await dependencies.delay(Math.min(PROCESS_READY_POLL_MS, remaining));
	}

	throw new RoomsError('SERVER_ERROR', `Rooms process at ${config.endpoint} did not become ready.`);
}
