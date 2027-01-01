import type { Mock } from 'vitest';
import { vi } from 'vitest';

import type { OpencodeClient } from '../../../private/opencode/types.js';

export type OpencodeClientMocks = {
	attach: Mock;
	listSessions: Mock;
	getSession: Mock;
	createSession: Mock;
	removeSession: Mock;
	listActiveSessions: Mock;
	listMessages: Mock;
	listInbox: Mock;
	deliver: Mock;
	waitForSession: Mock;
	subscribeEvents: Mock;
	confirmDelivered: Mock;
	dispose: Mock;
};

/** @mocks OpencodeClient */
export function createOpencodeClientMock(): {
	client: OpencodeClient;
	mocks: OpencodeClientMocks;
} {
	const mocks: OpencodeClientMocks = {
		attach: vi.fn(),
		listSessions: vi.fn(),
		getSession: vi.fn(),
		createSession: vi.fn(),
		removeSession: vi.fn(),
		listActiveSessions: vi.fn(),
		listMessages: vi.fn(),
		listInbox: vi.fn(),
		deliver: vi.fn(),
		waitForSession: vi.fn(),
		subscribeEvents: vi.fn(),
		confirmDelivered: vi.fn(),
		dispose: vi.fn(),
	};
	const client = mocks as unknown as OpencodeClient;

	return { client, mocks };
}
