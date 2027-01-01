import type { IncomingMessage } from 'node:http';

import { RoomsError } from '../../opencode/index.js';

const EMPTY_BODY_MESSAGE = 'Request body must be a JSON object.';
const INVALID_JSON_MESSAGE = 'Request body must be valid JSON.';

export async function readJsonBody(request: IncomingMessage): Promise<unknown> {
	const chunks: Buffer[] = [];

	for await (const chunk of request) {
		const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
		chunks.push(buffer);
	}

	const raw = Buffer.concat(chunks).toString('utf8');

	if (raw.trim().length === 0) {
		throw new RoomsError('INVALID_PARAMS', EMPTY_BODY_MESSAGE);
	}

	try {
		return JSON.parse(raw) as unknown;
	} catch (error) {
		throw new RoomsError('INVALID_PARAMS', INVALID_JSON_MESSAGE, { cause: error });
	}
}
