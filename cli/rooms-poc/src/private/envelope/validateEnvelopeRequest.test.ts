import { describe, expect, it } from 'vitest';

import { RoomsError } from '../opencode/index.js';
import type { SendEnvelopeRequest } from '../process/types.js';

import { validateEnvelopeRequest } from './validateEnvelopeRequest.js';

function makeRequest(overrides: Partial<SendEnvelopeRequest> = {}): SendEnvelopeRequest {
	return {
		from: 'beta',
		to: 'alpha',
		reportTo: 'beta',
		text: '<envelope from="beta" to="alpha" report-to="beta">\n\nhello\n\n</envelope>',
		...overrides,
	};
}

function catchError(callback: () => void): unknown {
	try {
		callback();
	} catch (error) {
		return error;
	}
	return undefined;
}

describe('validateEnvelopeRequest', () => {
	it('WHEN the request is valid it does not throw', () => {
		expect(() =>
			validateEnvelopeRequest(
				makeRequest({
					model: 'provider/model',
					variant: 'high',
					queue: true,
					timeoutSeconds: 30,
				}),
			),
		).not.toThrow();
	});

	it('WHEN an identity is invalid it rejects with INVALID_PARAMS', () => {
		const cases: Array<[Partial<SendEnvelopeRequest>, string]> = [
			[{ from: 'bad name' }, '--from'],
			[{ to: 'bad name' }, '--to'],
			[{ reportTo: 'bad name' }, '--report-to'],
		];

		for (const [overrides, optionName] of cases) {
			const error = catchError(() => validateEnvelopeRequest(makeRequest(overrides)));
			expect(error).toBeInstanceOf(RoomsError);
			expect(error).toMatchObject({
				code: 'INVALID_PARAMS',
				message: `Invalid identity 'bad name' for ${optionName}: expected to match ^[A-Za-z0-9][A-Za-z0-9_-]*$.`,
			});
		}
	});

	it('WHEN the envelope text is empty or whitespace-only it rejects with INVALID_PARAMS', () => {
		const error = catchError(() => validateEnvelopeRequest(makeRequest({ text: '   \n\t' })));

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: 'Envelope content must not be empty.',
		});
	});

	it('WHEN the model is malformed it rejects with INVALID_PARAMS', () => {
		const error = catchError(() => validateEnvelopeRequest(makeRequest({ model: 'invalid' })));

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: "Invalid --model value 'invalid': expected <provider/model>.",
		});
	});

	it('WHEN variant is present without model it rejects with INVALID_PARAMS', () => {
		const error = catchError(() => validateEnvelopeRequest(makeRequest({ variant: 'high' })));

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: '--variant requires --model.',
		});
	});

	it('WHEN variant is whitespace-only it rejects with INVALID_PARAMS', () => {
		const error = catchError(() =>
			validateEnvelopeRequest(makeRequest({ model: 'provider/model', variant: '   ' })),
		);

		expect(error).toBeInstanceOf(RoomsError);
		expect(error).toMatchObject({
			code: 'INVALID_PARAMS',
			message: "Invalid --variant value '   ': expected a non-empty value.",
		});
	});

	it('WHEN timeoutSeconds is not a finite positive number it rejects with INVALID_PARAMS', () => {
		const invalidValues = [0, -1, Number.NaN, Number.POSITIVE_INFINITY];

		for (const timeoutSeconds of invalidValues) {
			const error = catchError(() => validateEnvelopeRequest(makeRequest({ timeoutSeconds })));
			expect(error).toBeInstanceOf(RoomsError);
			expect(error).toMatchObject({
				code: 'INVALID_PARAMS',
				message: `Invalid --timeout value '${timeoutSeconds}': expected a positive number of seconds.`,
			});
		}
	});
});
