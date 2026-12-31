import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { presentResult } from './presentResult.js';

const stdoutWriteMock = vi.fn<(chunk: string) => void>();
const stdoutWriteSpy = vi.spyOn(process.stdout, 'write').mockImplementation(chunk => {
	stdoutWriteMock(String(chunk));
	return true;
});

beforeEach(() => {
	stdoutWriteMock.mockClear();
});

afterAll(() => stdoutWriteSpy.mockRestore());

describe('presentResult', () => {
	it('WHEN json is requested it prints exactly one JSON object', () => {
		const result = {
			ok: true as const,
			identity: {
				identity: 'alpha',
				room: 'main',
				sessionId: 'ses_1',
			},
		};

		presentResult(result, { json: true });

		expect(stdoutWriteMock).toHaveBeenCalledTimes(1);
		expect(stdoutWriteMock).toHaveBeenCalledWith(`${JSON.stringify(result)}\n`);
	});

	it('WHEN json is not requested it prints a human line', () => {
		presentResult({ ok: true, identities: [] });

		expect(stdoutWriteMock).toHaveBeenCalledTimes(1);
		expect(stdoutWriteMock).toHaveBeenCalledWith('identities: none\n');
	});
});
