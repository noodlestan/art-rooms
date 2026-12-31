import type { RoomsResult } from '../../types.js';

export async function requestRoomsProcess(
	endpoint: string,
	pathname: string,
	init?: RequestInit,
): Promise<RoomsResult> {
	const url = new URL(pathname, endpoint);
	const response = await fetch(url, init);
	const body = await response.json();
	return body as RoomsResult;
}
