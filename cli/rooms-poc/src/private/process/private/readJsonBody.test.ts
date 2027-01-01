import type { IncomingMessage } from 'node:http';
import { Readable } from 'node:stream';

import { describe, expect, it } from 'vitest';

import { RoomsError } from '../../opencode/index.js';

import { readJsonBody } from './readJsonBody.js';

function makeRequest(body: string): IncomingMessage {
	const stream = Readable.from([Buffer.from(body, 'utf8')]);
	return stream as unknown as IncomingMessage;
}

async function catchError(body: string): Promise<unknown> {
	try {
		await readJsonBody(makeRequest(body));
	} catch (error) {
		return error;
	}
	return undefined;
}

describe('readJsonBody', () => {
	it('WHEN the body is valid JSON it returns the parsed value', async () => {
		const value = await readJsonBody(makeRequest('{"to":"alpha","count":2}'));

		expect(value).toEqual({ to: 'alpha', count: 2 });
	});

	it('WHEN the body is empty it throws INVALID_PARAMS', async () => {
		const error = await catchError('');

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: 'Request body must be a JSON object.',
		});
	});

	it('WHEN the body is whitespace-only it throws INVALID_PARAMS', async () => {
		const error = await catchError('   \n');

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: 'Request body must be a JSON object.',
		});
	});

	it('WHEN the body is invalid JSON it throws INVALID_PARAMS', async () => {
		const error = await catchError('{not-json');

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: 'Request body must be valid JSON.',
		});
	});
});
