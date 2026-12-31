import { describe, expect, it } from 'vitest';

import {
	DEFAULT_CONFIRMATION_TIMEOUT_SECONDS,
	DEFAULT_ENDPOINT,
	DEFAULT_EXPECTED_VERSION,
	DEFAULT_SERVICE_FILE,
} from './constants.js';
import { defineConfig } from './defineConfig.js';

describe('defineConfig', () => {
	it('WHEN no config is given it applies the documented defaults', () => {
		const config = defineConfig({});

		expect(config.serviceFile).toBe(DEFAULT_SERVICE_FILE);
		expect(config.serverUrl).toBeUndefined();
		expect(config.serverPassword).toBeUndefined();
		expect(config.expectedVersion).toBe(DEFAULT_EXPECTED_VERSION);
		expect(config.endpoint).toBe(DEFAULT_ENDPOINT);
		expect(config.projectDirectory).toBe(process.cwd());
		expect(config.confirmationTimeoutSeconds).toBe(DEFAULT_CONFIRMATION_TIMEOUT_SECONDS);
	});

	it('WHEN values are given it keeps them', () => {
		const config = defineConfig({
			serviceFile: '/tmp/service.json',
			serverUrl: 'http://127.0.0.1:4096',
			serverPassword: 'secret',
			expectedVersion: '2.2.4',
			endpoint: 'http://127.0.0.1:9999',
			projectDirectory: '/tmp/project',
			confirmationTimeoutSeconds: 5,
		});

		expect(config).toEqual({
			serviceFile: '/tmp/service.json',
			serverUrl: 'http://127.0.0.1:4096',
			serverPassword: 'secret',
			expectedVersion: '2.2.4',
			endpoint: 'http://127.0.0.1:9999',
			projectDirectory: '/tmp/project',
			confirmationTimeoutSeconds: 5,
		});
	});
});
