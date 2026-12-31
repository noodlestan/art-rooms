import type { RoomsErrorCode } from '../../types.js';

export class RoomsError extends Error {
	readonly code: RoomsErrorCode;

	constructor(code: RoomsErrorCode, message: string, options?: ErrorOptions) {
		super(message, options);
		this.name = 'RoomsError';
		this.code = code;
	}
}
