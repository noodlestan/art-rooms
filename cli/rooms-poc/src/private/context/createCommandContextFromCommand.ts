import type { Command } from 'commander';

import { parseEndpointOption } from '../../options/parseEndpointOption.js';
import { parseExpectedVersionOption } from '../../options/parseExpectedVersionOption.js';
import { parseOutputModeOption } from '../../options/parseOutputModeOption.js';
import { parseServerOption } from '../../options/parseServerOption.js';
import { parseTimeoutOption } from '../../options/parseTimeoutOption.js';

import { createCommandContext } from './createCommandContext.js';
import type { RoomsContext } from './types.js';

export function createCommandContextFromCommand(command: Command): RoomsContext {
	return createCommandContext(
		{
			server: parseServerOption(command),
			endpoint: parseEndpointOption(command),
			expectedVersion: parseExpectedVersionOption(command),
			timeout: parseTimeoutOption(command),
		},
		parseOutputModeOption(command),
	);
}
