import { RoomsError } from '../opencode/index.js';
import { IDENTITY_NAME_PATTERN } from '../process/constants.js';
import type { SendEnvelopeRequest } from '../process/types.js';

import { parseModelRef } from './parseModelRef.js';

function validateIdentity(value: string, optionName: string): void {
	if (!IDENTITY_NAME_PATTERN.test(value)) {
		throw new RoomsError(
			'INVALID_PARAMS',
			`Invalid identity '${value}' for ${optionName}: expected to match ${IDENTITY_NAME_PATTERN.source}.`,
		);
	}
}

export function validateEnvelopeRequest(request: SendEnvelopeRequest): void {
	validateIdentity(request.from, '--from');
	validateIdentity(request.to, '--to');
	validateIdentity(request.reportTo, '--report-to');

	if (request.text.trim().length === 0) {
		throw new RoomsError('INVALID_PARAMS', 'Envelope content must not be empty.');
	}

	if (request.model !== undefined) {
		parseModelRef(request.model);
	}

	if (request.variant !== undefined) {
		if (request.model === undefined) {
			throw new RoomsError('INVALID_PARAMS', '--variant requires --model.');
		}
		if (request.variant.trim().length === 0) {
			throw new RoomsError(
				'INVALID_PARAMS',
				`Invalid --variant value '${request.variant}': expected a non-empty value.`,
			);
		}
	}

	if (request.timeoutSeconds !== undefined) {
		const timeoutSeconds = request.timeoutSeconds;
		const isValidTimeout = Number.isFinite(timeoutSeconds) && timeoutSeconds > 0;
		if (!isValidTimeout) {
			throw new RoomsError(
				'INVALID_PARAMS',
				`Invalid --timeout value '${timeoutSeconds}': expected a positive number of seconds.`,
			);
		}
	}
}
