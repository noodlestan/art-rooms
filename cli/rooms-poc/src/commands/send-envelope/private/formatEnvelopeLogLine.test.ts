import { describe, expect, it } from 'vitest';

import { formatEnvelopeLogLine } from './formatEnvelopeLogLine.js';

describe('formatEnvelopeLogLine', () => {
	it('WHEN content is a single line it formats from, to and the intent', () => {
		const line = formatEnvelopeLogLine({
			from: 'beta',
			to: 'alpha',
			content: 'hello',
		});

		expect(line).toBe('beta → alpha | hello');
	});

	it('WHEN content has leading blank lines and several lines the first non-empty line wins', () => {
		const line = formatEnvelopeLogLine({
			from: 'beta',
			to: 'alpha',
			content: '\n\n  first intent  \nsecond line\nthird line',
		});

		expect(line).toBe('beta → alpha | first intent');
	});

	it('WHEN the intent is exactly 80 characters it is not truncated', () => {
		const content = 'a'.repeat(80);
		const line = formatEnvelopeLogLine({
			from: 'beta',
			to: 'alpha',
			content,
		});

		expect(line).toBe(`beta → alpha | ${content}`);
	});

	it('WHEN the intent is longer than 80 characters it truncates at 80 including the ellipsis', () => {
		const content = 'a'.repeat(81);
		const line = formatEnvelopeLogLine({
			from: 'beta',
			to: 'alpha',
			content,
		});
		const intent = line.slice('beta → alpha | '.length);

		expect(intent.length).toBe(80);
		expect(intent).toBe(`${'a'.repeat(79)}…`);
	});
});
