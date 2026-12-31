import { createGenericOperation } from '@art-lib/operations';

import type { RoomsContext } from '../../private/context/types.js';
import { createOpencodeClient } from '../../private/opencode/createOpencodeClient.js';
import { presentResult } from '../../private/present/presentResult.js';
import type { IdentitiesResult } from '../../types.js';
import type { ListIdentitiesCommandOptions } from '../types.js';

export async function runListIdentities(
	ctx: RoomsContext,
	options: ListIdentitiesCommandOptions,
): Promise<IdentitiesResult> {
	ctx.operations.log(createGenericOperation('list-identities'));

	const client = createOpencodeClient(ctx.config);
	await client.attach();

	const result: IdentitiesResult = {
		ok: true,
		identities: [],
	};
	presentResult(result, { json: options.json });

	return result;
}
