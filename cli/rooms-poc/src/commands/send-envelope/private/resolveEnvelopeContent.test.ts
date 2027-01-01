import { describe, expect, it, vi } from 'vitest';

import { resolveEnvelopeContent } from './resolveEnvelopeContent.js';

describe('resolveEnvelopeContent', () => {
	it('WHEN content is a plain value it returns it unchanged without reading stdin', async () => {
		const readStdin = vi.fn(async () => 'from stdin');

		const content = await resolveEnvelopeContent('hello', readStdin);

		expect(content).toBe('hello');
		expect(readStdin).not.toHaveBeenCalled();
	});

	it('WHEN content is a dash it returns the value read from stdin', async () => {
		const readStdin = vi.fn(async () => 'piped content');

		const content = await resolveEnvelopeContent('-', readStdin);

		expect(content).toBe('piped content');
		expect(readStdin).toHaveBeenCalledTimes(1);
	});
});
