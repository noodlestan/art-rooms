import { describe, expect, it } from 'vitest';

import {
	DEFAULT_CONFIRMATION_TIMEOUT_SECONDS,
	DEFAULT_ENDPOINT,
	DEFAULT_EXPECTED_VERSION,
	DEFAULT_SERVICE_FILE,
	ENV_ENDPOINT,
	ENV_EXPECTED_VERSION,
	ENV_SERVER_PASSWORD,
	ENV_SERVER_URL,
	ENV_SERVICE_FILE,
} from './constants.js';
import { loadRoomsConfig } from './loadRoomsConfig.js';

describe('loadRoomsConfig', () => {
	it('WHEN nothing is configured it uses built-in defaults', () => {
		const config = loadRoomsConfig({}, {});

		expect(config.serviceFile).toBe(DEFAULT_SERVICE_FILE);
		expect(config.serverUrl).toBeUndefined();
		expect(config.serverPassword).toBeUndefined();
		expect(config.expectedVersion).toBe(DEFAULT_EXPECTED_VERSION);
		expect(config.expectedVersion).toBe('2.2.5');
		expect(config.endpoint).toBe(DEFAULT_ENDPOINT);
		expect(config.projectDirectory).toBe(process.cwd());
		expect(config.confirmationTimeoutSeconds).toBe(DEFAULT_CONFIRMATION_TIMEOUT_SECONDS);
	});

	it('WHEN environment variables are set they override defaults', () => {
		const config = loadRoomsConfig(
			{},
			{
				[ENV_SERVICE_FILE]: '/env/service.json',
				[ENV_SERVER_URL]: 'http://env-server:4096',
				[ENV_SERVER_PASSWORD]: 'env-password',
				[ENV_EXPECTED_VERSION]: '2.2.3',
				[ENV_ENDPOINT]: 'http://127.0.0.1:48000',
			},
		);

		expect(config.serviceFile).toBe('/env/service.json');
		expect(config.serverUrl).toBe('http://env-server:4096');
		expect(config.serverPassword).toBe('env-password');
		expect(config.expectedVersion).toBe('2.2.3');
		expect(config.endpoint).toBe('http://127.0.0.1:48000');
	});

	it('WHEN CLI options are set they take precedence over environment and defaults', () => {
		const config = loadRoomsConfig(
			{
				server: 'http://flag-server:4096',
				expectedVersion: '2.2.6',
				endpoint: 'http://127.0.0.1:49000',
				timeout: 7,
				projectDirectory: '/flag/project',
			},
			{
				[ENV_SERVICE_FILE]: '/env/service.json',
				[ENV_SERVER_URL]: 'http://env-server:4096',
				[ENV_SERVER_PASSWORD]: 'env-password',
				[ENV_EXPECTED_VERSION]: '2.2.3',
				[ENV_ENDPOINT]: 'http://127.0.0.1:48000',
			},
		);

		expect(config.serviceFile).toBe('/env/service.json');
		expect(config.serverUrl).toBe('http://flag-server:4096');
		expect(config.serverPassword).toBe('env-password');
		expect(config.expectedVersion).toBe('2.2.6');
		expect(config.endpoint).toBe('http://127.0.0.1:49000');
		expect(config.confirmationTimeoutSeconds).toBe(7);
		expect(config.projectDirectory).toBe('/flag/project');
	});

	it('WHEN environment values are empty strings they are ignored', () => {
		const config = loadRoomsConfig(
			{},
			{
				[ENV_SERVICE_FILE]: '',
				[ENV_SERVER_URL]: '',
				[ENV_SERVER_PASSWORD]: '',
				[ENV_EXPECTED_VERSION]: '',
				[ENV_ENDPOINT]: '',
			},
		);

		expect(config.serviceFile).toBe(DEFAULT_SERVICE_FILE);
		expect(config.serverUrl).toBeUndefined();
		expect(config.serverPassword).toBeUndefined();
		expect(config.expectedVersion).toBe(DEFAULT_EXPECTED_VERSION);
		expect(config.endpoint).toBe(DEFAULT_ENDPOINT);
	});
});
