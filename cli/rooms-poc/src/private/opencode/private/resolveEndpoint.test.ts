import { describe, expect, it } from 'vitest';

import { makeRoomsConfigFixture } from '../../../test/helpers/config/makeRoomsConfigFixture.js';
import { createOpencodeApiMock } from '../../../test/helpers/opencode/createOpencodeApiMock.js';
import { createOpencodeSdkDependenciesMock } from '../../../test/helpers/opencode/createOpencodeSdkDependenciesMock.js';
import { RoomsError } from '../RoomsError.js';

import { resolveEndpoint } from './resolveEndpoint.js';

function setup() {
	const { api } = createOpencodeApiMock();
	const { dependencies, mocks } = createOpencodeSdkDependenciesMock(api);
	return { dependencies, mocks };
}

describe('resolveEndpoint', () => {
	it('WHEN a remote server URL is configured it returns it without discovery', async () => {
		const { dependencies, mocks } = setup();
		const config = makeRoomsConfigFixture({
			serverUrl: 'http://remote:4096',
			serverPassword: 'secret',
		});

		const endpoint = await resolveEndpoint(config, dependencies);

		expect(endpoint).toEqual({
			url: 'http://remote:4096',
			auth: {
				type: 'basic',
				username: 'opencode',
				password: 'secret',
			},
		});
		expect(mocks.discover).not.toHaveBeenCalled();
	});

	it('WHEN a remote server URL has no password it returns it without auth', async () => {
		const { dependencies, mocks } = setup();
		const config = makeRoomsConfigFixture({ serverUrl: 'http://remote:4096' });

		const endpoint = await resolveEndpoint(config, dependencies);

		expect(endpoint).toEqual({ url: 'http://remote:4096' });
		expect(mocks.discover).not.toHaveBeenCalled();
	});

	it('WHEN no remote server URL is configured it discovers the local service', async () => {
		const { dependencies, mocks } = setup();
		const discovered = { url: 'http://127.0.0.1:4096' };
		mocks.discover.mockResolvedValue(discovered);
		const config = makeRoomsConfigFixture({ serviceFile: '/tmp/service.json' });

		const endpoint = await resolveEndpoint(config, dependencies);

		expect(endpoint).toEqual(discovered);
		expect(mocks.discover).toHaveBeenCalledWith({ file: '/tmp/service.json' });
	});

	it('WHEN no local service is discovered it throws SERVER_ERROR naming the file', async () => {
		const { dependencies, mocks } = setup();
		mocks.discover.mockResolvedValue(undefined);
		const config = makeRoomsConfigFixture({ serviceFile: '/tmp/service.json' });

		const promise = resolveEndpoint(config, dependencies);

		await expect(promise).rejects.toBeInstanceOf(RoomsError);
		await expect(promise).rejects.toMatchObject({
			code: 'SERVER_ERROR',
			message: "No opencode service discovered at '/tmp/service.json'.",
		});
	});

	it('WHEN discovery rejects it propagates the error', async () => {
		const { dependencies, mocks } = setup();
		const error = new Error('discovery failed');
		mocks.discover.mockRejectedValue(error);
		const config = makeRoomsConfigFixture();

		await expect(resolveEndpoint(config, dependencies)).rejects.toBe(error);
	});
});
