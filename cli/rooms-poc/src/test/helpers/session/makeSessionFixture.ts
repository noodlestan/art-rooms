import type { SessionInfo } from '@opencode/client';

export function makeSessionFixture(overrides: Partial<SessionInfo> = {}): SessionInfo {
	return {
		id: 'ses_1',
		projectID: 'project_1',
		time: {
			created: 0,
			updated: 0,
		},
		...overrides,
	} as unknown as SessionInfo;
}
