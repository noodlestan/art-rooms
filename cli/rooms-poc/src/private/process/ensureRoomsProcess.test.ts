import { EventEmitter } from 'node:events';

import { describe, expect, it, vi } from 'vitest';

import { makeRoomsConfigFixture } from '../../test/helpers/config/makeRoomsConfigFixture.js';
import { RoomsError } from '../opencode/RoomsError.js';

import { PROCESS_HEALTH_PATH } from './constants.js';
import { ensureRoomsProcess } from './ensureRoomsProcess.js';
import type { EnsureRoomsProcessDependencies } from './ensureRoomsProcess.js';

function makeDependencies(overrides: Partial<EnsureRoomsProcessDependencies> = {}): {
	dependencies: EnsureRoomsProcessDependencies;
	mocks: {
		checkHealth: ReturnType<typeof vi.fn<(url: string) => Promise<boolean>>>;
		spawnProcess: ReturnType<typeof vi.fn>;
		unref: ReturnType<typeof vi.fn>;
		delay: ReturnType<typeof vi.fn<(milliseconds: number) => Promise<void>>>;
	};
} {
	const unref = vi.fn();
	const spawnProcess = vi.fn(async () => ({ unref }));
	const checkHealth = vi.fn<(url: string) => Promise<boolean>>(async () => false);
	const delay = vi.fn<(milliseconds: number) => Promise<void>>(async () => {});

	return {
		dependencies: {
			checkHealth,
			spawnProcess,
			delay,
			...overrides,
		},
		mocks: { checkHealth, spawnProcess, unref, delay },
	};
}

describe('ensureRoomsProcess', () => {
	it('WHEN the process is already healthy it does not spawn', async () => {
		const config = makeRoomsConfigFixture({ endpoint: 'http://127.0.0.1:47871' });
		const { dependencies, mocks } = makeDependencies();
		mocks.checkHealth.mockResolvedValue(true);

		await expect(ensureRoomsProcess(config, dependencies)).resolves.toBeUndefined();

		expect(mocks.checkHealth).toHaveBeenCalledTimes(1);
		expect(mocks.checkHealth).toHaveBeenCalledWith('http://127.0.0.1:47871/health');
		expect(mocks.spawnProcess).not.toHaveBeenCalled();
		expect(mocks.delay).not.toHaveBeenCalled();
	});

	it('WHEN the process is unreachable it spawns detached and polls until healthy', async () => {
		const config = makeRoomsConfigFixture({
			endpoint: 'http://127.0.0.1:47871',
			serverUrl: 'http://127.0.0.1:4096',
			expectedVersion: '2.2.5',
		});
		const { dependencies, mocks } = makeDependencies();
		mocks.checkHealth
			.mockResolvedValueOnce(false)
			.mockResolvedValueOnce(false)
			.mockResolvedValueOnce(true);

		await expect(ensureRoomsProcess(config, dependencies)).resolves.toBeUndefined();

		expect(mocks.spawnProcess).toHaveBeenCalledTimes(1);
		const [command, args, options] = mocks.spawnProcess.mock.calls[0] ?? [];
		expect(command).toBe(process.execPath);
		expect(args).toEqual([
			process.argv[1],
			'serve',
			'--endpoint',
			'http://127.0.0.1:47871',
			'--expected-version',
			'2.2.5',
			'--server',
			'http://127.0.0.1:4096',
		]);
		expect(options).toEqual({ detached: true, stdio: 'ignore' });
		expect(mocks.unref).toHaveBeenCalledTimes(1);
		expect(mocks.checkHealth).toHaveBeenCalledTimes(3);
		expect(mocks.checkHealth).toHaveBeenCalledWith(`http://127.0.0.1:47871${PROCESS_HEALTH_PATH}`);
		expect(mocks.delay).toHaveBeenCalledTimes(1);
	});

	it('WHEN the spawned process never becomes healthy it throws SERVER_ERROR naming the endpoint', async () => {
		const config = makeRoomsConfigFixture({ endpoint: 'http://127.0.0.1:47999' });
		const { dependencies, mocks } = makeDependencies();

		const promise = ensureRoomsProcess(config, dependencies);

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'SERVER_ERROR',
			message: 'Rooms process at http://127.0.0.1:47999 did not become ready.',
		});
		expect(mocks.spawnProcess).toHaveBeenCalledTimes(1);
		expect(mocks.delay).toHaveBeenCalled();
	});

	it('WHEN the spawned process emits an error it throws SERVER_ERROR naming the endpoint', async () => {
		const config = makeRoomsConfigFixture({ endpoint: 'http://127.0.0.1:47998' });
		const { dependencies, mocks } = makeDependencies();
		const child = new EventEmitter();

		dependencies.spawnProcess = vi.fn(
			() =>
				new Promise<never>((_resolve, reject) => {
					child.once('error', reject);
					child.emit('error', new Error('spawn ENOENT'));
				}),
		);

		const promise = ensureRoomsProcess(config, dependencies);

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'SERVER_ERROR',
			message: 'Rooms process at http://127.0.0.1:47998 did not become ready.',
		});
		expect(dependencies.spawnProcess).toHaveBeenCalledTimes(1);
		expect(mocks.delay).toHaveBeenCalled();
	});
});
