import {
	DEFAULT_CONFIRMATION_TIMEOUT_SECONDS,
	DEFAULT_ENDPOINT,
	DEFAULT_EXPECTED_VERSION,
	DEFAULT_SERVICE_FILE,
} from './constants.js';
import type { PartialRoomsConfig, RoomsConfig } from './types.js';

export function defineConfig(config: PartialRoomsConfig): RoomsConfig {
	return {
		serviceFile: config.serviceFile ?? DEFAULT_SERVICE_FILE,
		serverUrl: config.serverUrl,
		serverPassword: config.serverPassword,
		expectedVersion: config.expectedVersion ?? DEFAULT_EXPECTED_VERSION,
		endpoint: config.endpoint ?? DEFAULT_ENDPOINT,
		projectDirectory: config.projectDirectory ?? process.cwd(),
		confirmationTimeoutSeconds:
			config.confirmationTimeoutSeconds ?? DEFAULT_CONFIRMATION_TIMEOUT_SECONDS,
	};
}
