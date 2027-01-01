async function readProcessStdin(): Promise<string> {
	const chunks: Buffer[] = [];

	for await (const chunk of process.stdin) {
		const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
		chunks.push(buffer);
	}

	return Buffer.concat(chunks).toString('utf8');
}

export async function resolveEnvelopeContent(
	content: string,
	readStdin: () => Promise<string> = readProcessStdin,
): Promise<string> {
	if (content !== '-') {
		return content;
	}

	return readStdin();
}
