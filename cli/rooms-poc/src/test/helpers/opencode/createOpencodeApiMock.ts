import type { Mock } from 'vitest';
import { vi } from 'vitest';

import type { OpencodeApi } from '../../../private/opencode/types.js';

export type OpencodeApiMocks = {
	serverInfo: Mock;
	sessionList: Mock;
	sessionGet: Mock;
	sessionCreate: Mock;
	sessionRemove: Mock;
	sessionActive: Mock;
	sessionInboxList: Mock;
	sessionPrompt: Mock;
	sessionWait: Mock;
	messageList: Mock;
	eventSubscribe: Mock;
};

/** @mocks OpencodeApi */
export function createOpencodeApiMock(): { api: OpencodeApi; mocks: OpencodeApiMocks } {
	const mocks: OpencodeApiMocks = {
		serverInfo: vi.fn(),
		sessionList: vi.fn(),
		sessionGet: vi.fn(),
		sessionCreate: vi.fn(),
		sessionRemove: vi.fn(),
		sessionActive: vi.fn(),
		sessionInboxList: vi.fn(),
		sessionPrompt: vi.fn(),
		sessionWait: vi.fn(),
		messageList: vi.fn(),
		eventSubscribe: vi.fn(),
	};
	const api = {
		server: {
			info: mocks.serverInfo,
		},
		session: {
			list: mocks.sessionList,
			get: mocks.sessionGet,
			create: mocks.sessionCreate,
			remove: mocks.sessionRemove,
			active: mocks.sessionActive,
			inbox: {
				list: mocks.sessionInboxList,
			},
			prompt: mocks.sessionPrompt,
		},
		message: {
			list: mocks.messageList,
		},
		experimental: {
			session: {
				wait: mocks.sessionWait,
			},
		},
		event: {
			subscribe: mocks.eventSubscribe,
		},
	} as unknown as OpencodeApi;

	return { api, mocks };
}
