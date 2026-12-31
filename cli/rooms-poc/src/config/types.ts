export type RoomsConfig = {
	serviceFile: string;
	serverUrl?: string;
	serverPassword?: string;
	expectedVersion: string;
	endpoint: string;
	projectDirectory: string;
	confirmationTimeoutSeconds: number;
};

export type PartialRoomsConfig = Partial<RoomsConfig>;

export type RoomsConfigOptions = {
	server?: string;
	endpoint?: string;
	expectedVersion?: string;
	timeout?: number;
	projectDirectory?: string;
};

export type RoomsEnvironment = Record<string, string | undefined>;
