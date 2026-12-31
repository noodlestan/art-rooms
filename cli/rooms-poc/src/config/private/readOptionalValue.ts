export function readOptionalValue(value?: string): string | undefined {
	if (value === undefined || value.length === 0) {
		return undefined;
	}
	return value;
}
