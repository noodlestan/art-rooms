export type SendEnvelopeCommandOptions = {
	to: string;
	from: string;
	content: string;
	reportTo?: string;
	model?: string;
	variant?: string;
	queue: boolean;
	timeout: number;
	json: boolean;
};

export type ListIdentitiesCommandOptions = {
	json: boolean;
};
