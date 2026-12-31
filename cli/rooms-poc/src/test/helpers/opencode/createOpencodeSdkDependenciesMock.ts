import type { Endpoint } from '@opencode/client/service';
import type { Mock } from 'vitest';
import { vi } from 'vitest';

import type {
	OpencodeApi,
	OpencodeClientOptions,
	OpencodeSdkDependencies,
} from '../../../private/opencode/types.js';

export type OpencodeSdkDependenciesMocks = {
	discover: Mock<() => Promise<Endpoint | undefined>>;
	headers: Mock<() => { authorization: string } | undefined>;
	makeClient: Mock<(options: OpencodeClientOptions) => OpencodeApi>;
};

export function createOpencodeSdkDependenciesMock(api: OpencodeApi): {
	dependencies: OpencodeSdkDependencies;
	mocks: OpencodeSdkDependenciesMocks;
} {
	const discover = vi.fn<() => Promise<Endpoint | undefined>>(async () => ({
		url: 'http://127.0.0.1:4096',
	}));
	const headers = vi.fn<() => { authorization: string } | undefined>(() => ({
		authorization: 'Basic mock',
	}));
	const makeClient = vi.fn<(options: OpencodeClientOptions) => OpencodeApi>(() => api);
	const mocks = {
		discover,
		headers,
		makeClient,
	};
	const dependencies: OpencodeSdkDependencies = mocks;
	return { dependencies, mocks };
}
