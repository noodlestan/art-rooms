import type { RoomsResult } from '../../types.js';

import { formatHumanLine } from './formatHumanLine.js';
import type { PresentOptions } from './types.js';

export function presentResult(result: RoomsResult, options: PresentOptions = {}): void {
	if (options.json === true) {
		process.stdout.write(`${JSON.stringify(result)}\n`);
		return;
	}
	process.stdout.write(`${formatHumanLine(result)}\n`);
}
