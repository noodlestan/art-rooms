import { createGenericOperation } from '@art-lib/operations';

import type { RoomsContext } from '../../private/context/types.js';
import { createRoomsProcess } from '../../private/process/createRoomsProcess.js';

export async function runServe(ctx: RoomsContext): Promise<void> {
	ctx.operations.log(createGenericOperation('serve'));

	const roomsProcess = createRoomsProcess(ctx.config, { logger: ctx.logger });
	const address = await roomsProcess.start();

	ctx.logger.log({
		level: 'info',
		text: `Rooms process listening at ${address}.`,
		ts: Date.now(),
	});

	await new Promise<void>(resolve => {
		const shutdown = (): void => {
			roomsProcess
				.stop()
				.then(() => resolve())
				.catch(error => {
					const detail = error instanceof Error ? error.message : String(error);
					ctx.logger.log({
						level: 'error',
						text: `Failed to stop rooms process: ${detail}`,
						ts: Date.now(),
					});
					resolve();
				});
		};

		process.once('SIGINT', shutdown);
		process.once('SIGTERM', shutdown);
	});
}
