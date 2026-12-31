export {
	HTTP_STATUS_NOT_FOUND,
	HTTP_STATUS_OK,
	IDENTITY_NAME_PATTERN,
	PROCESS_HEALTH_PATH,
	PROCESS_IDENTITIES_PATH,
} from './constants.js';
export { createIdentityRegistry } from './createIdentityRegistry.js';
export { createRoomsProcess } from './createRoomsProcess.js';
export { ensureRoomsProcess } from './ensureRoomsProcess.js';
export { requestRoomsProcess } from './requestRoomsProcess.js';
export type {
	AmbiguousIdentity,
	IdentityRegistry,
	IdentityRegistryEntry,
	RegistrySeedResult,
	RoomsProcess,
	RoomsProcessOptions,
} from './types.js';
