import { ROOM_NAME, SESSION_TITLE_PREFIX } from '../../../config/constants.js';
import { IDENTITY_NAME_PATTERN } from '../constants.js';

export type ParsedIdentityTitle = {
	room: string;
	identity: string;
};

export function parseIdentityTitle(title?: string): ParsedIdentityTitle | undefined {
	if (title === undefined) {
		return undefined;
	}

	const parts = title.split(':');

	if (parts.length !== 3) {
		return undefined;
	}

	const prefix = parts[0];
	const room = parts[1];
	const identity = parts[2];

	if (prefix !== SESSION_TITLE_PREFIX || room !== ROOM_NAME) {
		return undefined;
	}

	if (identity === undefined || !IDENTITY_NAME_PATTERN.test(identity)) {
		return undefined;
	}

	return {
		room,
		identity,
	};
}
