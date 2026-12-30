# @art-rooms/poc

**Purpose:** Throwaway proof-of-concept package for Art Rooms.

**Description:** Art Rooms PoC package (throwaway); skeleton only, with no command surface yet.

> Status: in development — never published. This is a throwaway PoC package; the command surface lands in a later plan.

## Installation

This package is not published to a registry. Build it locally from the
Art Rooms repository root (`npm ci`), then run the package scripts from
this directory.

## Usage

```bash
art-rooms-poc --help
```

## Development

### Build Targets

This package is meant for use in Node.js environments. The entry point is built with `esbuild` via `@noodlestan/esbuild`.

### Scripts

- `npm run dev` — rebuild on change
- `npm run build` — produce the full build
- `npm run build:clean` — remove `dist/`
- `npm run lint` — report prettier, eslint, and `tsc --noEmit` issues
- `npm run lint:fix` — fix formatting and lint issues
- `npm run test` — run every test once
- `npm run test:unit` — run the unit tests under `src/` with coverage
- `npm run test:integration` — run the tests under `test/` against `dist/`
- `npm run ci` — lint, build, and run both test suites

## License

Copyright (c) 2026 [Noodlestan](https://noodlestan.org/).

Published under an [MIT license](https://noodlestan.mit-license.org/).
