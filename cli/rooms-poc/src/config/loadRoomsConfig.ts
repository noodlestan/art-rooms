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
import { defineConfig } from './defineConfig.js';
import { readOptionalValue } from './private/readOptionalValue.js';
import type { RoomsConfig, RoomsConfigOptions, RoomsEnvironment } from './types.js';

export function loadRoomsConfig(
	options: RoomsConfigOptions = {},
	env: RoomsEnvironment = process.env,
): RoomsConfig {
	const serviceFile = readOptionalValue(env[ENV_SERVICE_FILE]) ?? DEFAULT_SERVICE_FILE;
	const serverUrl = readOptionalValue(options.server) ?? readOptionalValue(env[ENV_SERVER_URL]);
	const serverPassword = readOptionalValue(env[ENV_SERVER_PASSWORD]);
	const expectedVersion =
		readOptionalValue(options.expectedVersion) ??
		readOptionalValue(env[ENV_EXPECTED_VERSION]) ??
		DEFAULT_EXPECTED_VERSION;
	const endpoint =
		readOptionalValue(options.endpoint) ?? readOptionalValue(env[ENV_ENDPOINT]) ?? DEFAULT_ENDPOINT;
	const projectDirectory = options.projectDirectory ?? process.cwd();
	const confirmationTimeoutSeconds = options.timeout ?? DEFAULT_CONFIRMATION_TIMEOUT_SECONDS;

	return defineConfig({
		serviceFile,
		serverUrl,
		serverPassword,
		expectedVersion,
		endpoint,
		projectDirectory,
		confirmationTimeoutSeconds,
	});
}
