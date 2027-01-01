import { describe, expect, it } from 'vitest';

import { composeEnvelopeText } from './composeEnvelopeText.js';

describe('composeEnvelopeText', () => {
	it('WHEN content is a single line it wraps it in the envelope element', () => {
		const text = composeEnvelopeText({
			from: 'beta',
			to: 'alpha',
			reportTo: 'beta',
			content: 'hello',
		});

		expect(text).toBe('<envelope from="beta" to="alpha" report-to="beta">\n\nhello\n\n</envelope>');
	});

	it('WHEN content has multiple lines it is inserted verbatim', () => {
		const content = 'first line\nsecond line <raw> & unescaped';
		const text = composeEnvelopeText({
			from: 'beta',
			to: 'alpha',
			reportTo: 'gamma',
			content,
		});

		expect(text).toBe(
			`<envelope from="beta" to="alpha" report-to="gamma">\n\n${content}\n\n</envelope>`,
		);
	});
});
