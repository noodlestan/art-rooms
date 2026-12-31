#!/usr/bin/env node
import { Command } from 'commander';

import { runListIdentities } from './commands/list-identities/runListIdentities.js';
import { runSendEnvelope } from './commands/send-envelope/runSendEnvelope.js';
import { runServe } from './commands/serve/runServe.js';
import { createCommandContextFromCommand } from './private/context/createCommandContextFromCommand.js';

type SendEnvelopeCliOptions = {
	to: string;
	from: string;
	content: string;
	reportTo?: string;
	model?: string;
	variant?: string;
	queue?: boolean;
	timeout?: string;
	server?: string;
	endpoint?: string;
	expectedVersion?: string;
	json?: boolean;
};

type ListIdentitiesCliOptions = {
	server?: string;
	endpoint?: string;
	expectedVersion?: string;
	json?: boolean;
};

type ServeCliOptions = {
	server?: string;
	endpoint?: string;
	expectedVersion?: string;
};

const program = new Command();

program
	.name('art-rooms-poc')
	.description('Art Rooms PoC CLI')
	.version(__BUILD_VERSION__)
	.option('-o, --output <mode>', 'One of quiet | normal(default) | verbose');

program
	.command('send')
	.description('Send envelopes')
	.command('envelope')
	.description('Send an envelope to an identity')
	.requiredOption('--to <identity>', 'recipient identity')
	.requiredOption('--from <identity>', 'sender identity')
	.requiredOption('--content <text>', 'envelope content, or - to read from stdin')
	.option('--report-to <identity>', 'identity to report the response to (defaults to --from)')
	.option('--model <provider/model>', 'model to use when creating the receiver session')
	.option('--variant <variant>', 'model variant to use when creating the receiver session')
	.option('--queue', 'queue behind the current turn instead of steering into it')
	.option('--timeout <seconds>', 'confirmation timeout in seconds')
	.option('--server <url>', 'explicit opencode server URL instead of local discovery')
	.option('--endpoint <url>', 'process loopback endpoint')
	.option('--expected-version <version>', 'expected opencode server version')
	.option('--json', 'print the result as one JSON object on stdout')
	.action(async (options: SendEnvelopeCliOptions, command: Command) => {
		const ctx = createCommandContextFromCommand(command);
		const result = await runSendEnvelope(ctx, {
			to: options.to,
			from: options.from,
			content: options.content,
			reportTo: options.reportTo,
			model: options.model,
			variant: options.variant,
			queue: options.queue ?? false,
			timeout: ctx.config.confirmationTimeoutSeconds,
			json: options.json ?? false,
		});

		if (!result.ok) {
			process.exitCode = 1;
		}
	});

program
	.command('list')
	.description('List Rooms resources')
	.command('identities')
	.description('List known identities')
	.option('--server <url>', 'explicit opencode server URL instead of local discovery')
	.option('--endpoint <url>', 'process loopback endpoint')
	.option('--expected-version <version>', 'expected opencode server version')
	.option('--json', 'print the result as one JSON object on stdout')
	.action(async (options: ListIdentitiesCliOptions, command: Command) => {
		const ctx = createCommandContextFromCommand(command);
		await runListIdentities(ctx, { json: options.json ?? false });
	});

program
	.command('serve', { hidden: true })
	.description('Run the Rooms long-running process')
	.option('--server <url>', 'explicit opencode server URL instead of local discovery')
	.option('--endpoint <url>', 'process loopback endpoint')
	.option('--expected-version <version>', 'expected opencode server version')
	.action(async (_options: ServeCliOptions, command: Command) => {
		const ctx = createCommandContextFromCommand(command);
		await runServe(ctx);
	});

program.parse();
