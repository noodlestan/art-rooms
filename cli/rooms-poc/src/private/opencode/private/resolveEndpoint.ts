import type { DiscoverOptions, Endpoint } from '@opencode/client/service';

import { REMOTE_AUTH_USERNAME } from '../../../config/constants.js';
import type { RoomsConfig } from '../../../config/types.js';
import { RoomsError } from '../RoomsError.js';
import type { OpencodeSdkDependencies } from '../types.js';

export async function resolveEndpoint(
	config: RoomsConfig,
	dependencies: OpencodeSdkDependencies,
): Promise<Endpoint> {
	if (config.serverUrl !== undefined) {
		const password = config.serverPassword;
		if (password === undefined) {
			return { url: config.serverUrl };
		}
		return {
			url: config.serverUrl,
			auth: {
				type: 'basic',
				username: REMOTE_AUTH_USERNAME,
				password,
			},
		};
	}

	const discoverOptions: DiscoverOptions = { file: config.serviceFile };
	const endpoint = await dependencies.discover(discoverOptions);

	if (endpoint === undefined) {
		throw new RoomsError(
			'SERVER_ERROR',
			`No opencode service discovered at '${config.serviceFile}'.`,
		);
	}

	return endpoint;
}
