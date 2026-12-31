import { ClientError } from '@opencode/client';
import { describe, expect, it } from 'vitest';

import { RoomsError } from './RoomsError.js';
import { mapOpencodeError } from './mapOpencodeError.js';

function makeDeclaredError(tag: string, message: string): Error {
	return Object.assign(new Error(message), { _tag: tag });
}

describe('mapOpencodeError', () => {
	it('WHEN the error is already a RoomsError it returns it unchanged', () => {
		const error = new RoomsError('INVALID_PARAMS', 'bad params');

		expect(mapOpencodeError(error, 'SERVER_ERROR')).toBe(error);
	});

	it('WHEN the error is a SessionNotFoundError it maps to UNKNOWN_IDENTITY', () => {
		const error = makeDeclaredError('SessionNotFoundError', 'Session not found: ses_1');

		const mapped = mapOpencodeError(error, 'SERVER_ERROR');

		expect(mapped).toBeInstanceOf(RoomsError);
		expect(mapped.code).toBe('UNKNOWN_IDENTITY');
		expect(mapped.message).toBe('Session not found: ses_1');
		expect(mapped.cause).toBe(error);
	});

	it('WHEN the error is a model-related declared error it maps to INVALID_MODEL', () => {
		const tags = ['ModelNotFoundError', 'UnsupportedModelError', 'ProviderNotFoundError'];

		for (const tag of tags) {
			const mapped = mapOpencodeError(makeDeclaredError(tag, `missing ${tag}`), 'SERVER_ERROR');
			expect(mapped.code).toBe('INVALID_MODEL');
			expect(mapped.message).toBe(`missing ${tag}`);
		}
	});

	it('WHEN the error is a ClientError it maps to SERVER_ERROR', () => {
		const error = new ClientError('Transport', { detail: 'network down' });

		const mapped = mapOpencodeError(error, 'DELIVERY_FAILED');

		expect(mapped.code).toBe('SERVER_ERROR');
		expect(mapped.message).toBe('Opencode request failed: Transport: network down');
	});

	it('WHEN the error is an unknown Error it maps to the fallback code', () => {
		const error = new Error('boom');

		const mapped = mapOpencodeError(error, 'SESSION_START_FAILED');

		expect(mapped.code).toBe('SESSION_START_FAILED');
		expect(mapped.message).toBe('boom');
	});

	it('WHEN the error is not an Error it stringifies it with the fallback code', () => {
		const mapped = mapOpencodeError('boom', 'DELIVERY_FAILED');

		expect(mapped.code).toBe('DELIVERY_FAILED');
		expect(mapped.message).toBe('boom');
	});
});
