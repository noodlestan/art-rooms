import {
	ClientError,
	isModelNotFoundError,
	isProviderNotFoundError,
	isSessionNotFoundError,
	isUnsupportedModelError,
} from '@opencode/client';

import type { RoomsErrorCode } from '../../types.js';

import { RoomsError } from './RoomsError.js';

function readErrorMessage(error: unknown): string {
	if (error instanceof Error) {
		return error.message;
	}
	return String(error);
}

export function mapOpencodeError(error: unknown, fallbackCode: RoomsErrorCode): RoomsError {
	if (error instanceof RoomsError) {
		return error;
	}

	if (isSessionNotFoundError(error)) {
		return new RoomsError('UNKNOWN_IDENTITY', error.message, { cause: error });
	}

	if (
		isModelNotFoundError(error) ||
		isUnsupportedModelError(error) ||
		isProviderNotFoundError(error)
	) {
		return new RoomsError('INVALID_MODEL', error.message, { cause: error });
	}

	if (error instanceof ClientError) {
		return new RoomsError('SERVER_ERROR', `Opencode request failed: ${error.message}`, {
			cause: error,
		});
	}

	return new RoomsError(fallbackCode, readErrorMessage(error), { cause: error });
}
