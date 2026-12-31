import { createGenericOperation } from '@art-lib/operations';

import type { RoomsContext } from '../../private/context/types.js';
import { RoomsError } from '../../private/opencode/RoomsError.js';
import { presentResult } from '../../private/present/presentResult.js';
import { PROCESS_IDENTITIES_PATH } from '../../private/process/constants.js';
import { ensureRoomsProcess } from '../../private/process/ensureRoomsProcess.js';
import { requestRoomsProcess } from '../../private/process/requestRoomsProcess.js';
import type { ErrorResult, IdentitiesResult } from '../../types.js';
import type { ListIdentitiesCommandOptions } from '../types.js';

import { createErrorResult } from './private/createErrorResult.js';

export async function runListIdentities(
	ctx: RoomsContext,
	options: ListIdentitiesCommandOptions,
): Promise<IdentitiesResult | ErrorResult> {
	ctx.operations.log(createGenericOperation('list-identities'));

	try {
		await ensureRoomsProcess(ctx.config);

		const response = await requestRoomsProcess(ctx.config.endpoint, PROCESS_IDENTITIES_PATH);

		if (!response.ok) {
			const result: ErrorResult = {
				ok: false,
				error: response.error,
			};
			presentResult(result, { json: options.json });
			return result;
		}

		if (!('identities' in response)) {
			throw new RoomsError(
				'SERVER_ERROR',
				`Rooms process at ${ctx.config.endpoint} returned an unexpected identity result.`,
			);
		}

		const result: IdentitiesResult = {
			ok: true,
			identities: response.identities,
		};
		presentResult(result, { json: options.json });
		return result;
	} catch (error) {
		const result = createErrorResult(error);
		presentResult(result, { json: options.json });
		return result;
	}
}
