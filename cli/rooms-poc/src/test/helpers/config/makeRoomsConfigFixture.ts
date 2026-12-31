import { defineConfig } from '../../../config/defineConfig.js';
import type { PartialRoomsConfig, RoomsConfig } from '../../../config/types.js';

export function makeRoomsConfigFixture(overrides: PartialRoomsConfig = {}): RoomsConfig {
	return defineConfig({
		serviceFile: '/tmp/opencode/service.json',
		expectedVersion: '2.2.5',
		endpoint: 'http://127.0.0.1:0',
		projectDirectory: '/tmp/rooms-project',
		confirmationTimeoutSeconds: 30,
		...overrides,
	});
}
