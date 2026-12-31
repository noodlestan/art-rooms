import { createGenericOperation } from '@art-lib/operations';

import type { RoomsContext } from '../../private/context/types.js';
import { createOpencodeClient } from '../../private/opencode/createOpencodeClient.js';
import { presentResult } from '../../private/present/presentResult.js';
import type { ErrorResult } from '../../types.js';
import type { SendEnvelopeCommandOptions } from '../types.js';

export async function runSendEnvelope(
	ctx: RoomsContext,
	options: SendEnvelopeCommandOptions,
): Promise<ErrorResult> {
	ctx.operations.log(
		createGenericOperation('send-envelope', {
			from: options.from,
			to: options.to,
		}),
	);

	const client = createOpencodeClient(ctx.config);
	await client.attach();

	const result: ErrorResult = {
		ok: false,
		error: {
			code: 'INVALID_PARAMS',
			message: 'send envelope is not implemented until iteration 3.',
		},
	};
	presentResult(result, { json: options.json });

	return result;
}
