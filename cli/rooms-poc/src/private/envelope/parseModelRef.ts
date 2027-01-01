import { RoomsError } from '../opencode/index.js';

export type ParsedModelRef = {
	providerID: string;
	id: string;
};

function createInvalidModelRefError(value: string): RoomsError {
	return new RoomsError(
		'INVALID_PARAMS',
		`Invalid --model value '${value}': expected <provider/model>.`,
	);
}

export function parseModelRef(value: string): ParsedModelRef {
	const slashIndex = value.indexOf('/');

	if (slashIndex <= 0 || slashIndex === value.length - 1) {
		throw createInvalidModelRefError(value);
	}

	const providerID = value.slice(0, slashIndex);
	const id = value.slice(slashIndex + 1);

	if (/\s/.test(providerID) || /\s/.test(id)) {
		throw createInvalidModelRefError(value);
	}

	return {
		providerID,
		id,
	};
}
