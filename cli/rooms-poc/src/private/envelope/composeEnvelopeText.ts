export type ComposeEnvelopeTextInput = {
	from: string;
	to: string;
	reportTo: string;
	content: string;
};

export function composeEnvelopeText(input: ComposeEnvelopeTextInput): string {
	const { from, to, reportTo, content } = input;

	return `<envelope from="${from}" to="${to}" report-to="${reportTo}">\n\n${content}\n\n</envelope>`;
}
