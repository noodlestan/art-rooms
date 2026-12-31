import { RoomsError } from '../../../private/opencode/RoomsError.js';
import type { ErrorResult } from '../../../types.js';

export function createErrorResult(error: unknown): ErrorResult {
	if (error instanceof RoomsError) {
		return {
			ok: false,
			error: {
				code: error.code,
				message: error.message,
			},
		};
	}

	const detail = error instanceof Error ? error.message : String(error);

	return {
		ok: false,
		error: {
			code: 'SERVER_ERROR',
			message: `Failed to list identities: ${detail}`,
		},
	};
}
