export type RoomsErrorCode =
	| 'UNKNOWN_IDENTITY'
	| 'INVALID_MODEL'
	| 'INVALID_PARAMS'
	| 'SESSION_START_FAILED'
	| 'DELIVERY_FAILED'
	| 'SERVER_ERROR';

export type Identity = {
	identity: string;
	room: string;
	agent?: string;
	model?: string;
	sessionId: string;
	created?: boolean;
	lastActivity?: number;
};

export type IdentityResult = {
	ok: true;
	identity: Identity;
};

export type IdentitiesResult = {
	ok: true;
	identities: Identity[];
};

export type RoomsErrorPayload = {
	code: RoomsErrorCode;
	message: string;
};

export type ErrorResult = {
	ok: false;
	error: RoomsErrorPayload;
};

export type RoomsResult = IdentityResult | IdentitiesResult | ErrorResult;
