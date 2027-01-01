const MAX_INTENT_LENGTH = 80;
const ELLIPSIS = '…';

export type FormatEnvelopeLogLineInput = {
	from: string;
	to: string;
	content: string;
};

function extractIntent(content: string): string {
	const lines = content.split(/\r?\n/);
	const firstNonEmptyLine = lines.find(line => line.trim().length > 0);
	const intent = firstNonEmptyLine === undefined ? '' : firstNonEmptyLine.trim();

	if (intent.length > MAX_INTENT_LENGTH) {
		return `${intent.slice(0, MAX_INTENT_LENGTH - ELLIPSIS.length)}${ELLIPSIS}`;
	}

	return intent;
}

export function formatEnvelopeLogLine(input: FormatEnvelopeLogLineInput): string {
	const { from, to, content } = input;
	const intent = extractIntent(content);

	return `${from} → ${to} | ${intent}`;
}
