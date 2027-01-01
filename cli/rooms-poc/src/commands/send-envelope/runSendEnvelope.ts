import { createGenericOperation } from '@art-lib/operations';

import type { RoomsContext } from '../../private/context/types.js';
import { composeEnvelopeText, validateEnvelopeRequest } from '../../private/envelope/index.js';
import { RoomsError } from '../../private/opencode/index.js';
import { presentResult } from '../../private/present/presentResult.js';
import { PROCESS_ENVELOPES_PATH } from '../../private/process/constants.js';
import { ensureRoomsProcess } from '../../private/process/ensureRoomsProcess.js';
import { requestRoomsProcess } from '../../private/process/requestRoomsProcess.js';
import type { SendEnvelopeRequest } from '../../private/process/types.js';
import type { ErrorResult, IdentityResult } from '../../types.js';
import type { SendEnvelopeCommandOptions } from '../types.js';

import { createErrorResult } from './private/createErrorResult.js';
import { formatEnvelopeLogLine } from './private/formatEnvelopeLogLine.js';
import { resolveEnvelopeContent } from './private/resolveEnvelopeContent.js';

export async function runSendEnvelope(
	ctx: RoomsContext,
	options: SendEnvelopeCommandOptions,
): Promise<IdentityResult | ErrorResult> {
	ctx.operations.log(
		createGenericOperation('send-envelope', {
			from: options.from,
			to: options.to,
		}),
	);

	try {
		const reportTo = options.reportTo ?? options.from;
		const pendingRequest: SendEnvelopeRequest = {
			from: options.from,
			to: options.to,
			reportTo,
			text: 'pending',
			model: options.model,
			variant: options.variant,
			queue: options.queue,
			timeoutSeconds: options.timeout,
		};
		validateEnvelopeRequest(pendingRequest);

		const content = await resolveEnvelopeContent(options.content);

		if (content.trim().length === 0) {
			throw new RoomsError('INVALID_PARAMS', 'Envelope content must not be empty.');
		}

		const text = composeEnvelopeText({
			from: options.from,
			to: options.to,
			reportTo,
			content,
		});
		const request: SendEnvelopeRequest = {
			...pendingRequest,
			text,
		};
		validateEnvelopeRequest(request);

		await ensureRoomsProcess(ctx.config);
		const response = await requestRoomsProcess(ctx.config.endpoint, PROCESS_ENVELOPES_PATH, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(request),
		});

		if (!response.ok) {
			const result: ErrorResult = {
				ok: false,
				error: response.error,
			};
			presentResult(result, { json: options.json });
			return result;
		}

		if (!('identity' in response)) {
			throw new RoomsError(
				'SERVER_ERROR',
				`Rooms process at ${ctx.config.endpoint} returned an unexpected identity result.`,
			);
		}

		const result: IdentityResult = {
			ok: true,
			identity: response.identity,
		};
		presentResult(result, { json: options.json });

		const logLine = formatEnvelopeLogLine({
			from: options.from,
			to: options.to,
			content,
		});
		process.stderr.write(`${logLine}\n`);

		return result;
	} catch (error) {
		const result = createErrorResult(error);
		presentResult(result, { json: options.json });
		return result;
	}
}
