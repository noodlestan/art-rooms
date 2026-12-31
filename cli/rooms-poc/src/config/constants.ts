import { homedir } from 'node:os';
import { join } from 'node:path';

export const ENV_SERVICE_FILE = 'OPENCODE_SERVICE_FILE';
export const ENV_SERVER_URL = 'OPENCODE_SERVER_URL';
export const ENV_SERVER_PASSWORD = 'OPENCODE_SERVER_PASSWORD';
export const ENV_EXPECTED_VERSION = 'OPENCODE_EXPECTED_VERSION';
export const ENV_ENDPOINT = 'ART_ROOMS_POC_ENDPOINT';

const { XDG_STATE_HOME: stateHome } = process.env;

export const DEFAULT_SERVICE_FILE = join(
	stateHome ?? join(homedir(), '.local', 'state'),
	'opencode',
	'service.json',
);
export const DEFAULT_EXPECTED_VERSION = '2.2.5';
export const DEFAULT_ENDPOINT = 'http://127.0.0.1:47870';
export const DEFAULT_CONFIRMATION_TIMEOUT_SECONDS = 30;
export const REMOTE_AUTH_USERNAME = 'opencode';
export const ROOM_NAME = 'main';
export const SESSION_TITLE_PREFIX = 'envelope';
