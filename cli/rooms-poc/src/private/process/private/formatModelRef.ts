import type { ModelRef } from '@opencode/client';

export function formatModelRef(model?: ModelRef): string | undefined {
	if (model === undefined) {
		return undefined;
	}
	return `${model.providerID}/${model.id}`;
}
