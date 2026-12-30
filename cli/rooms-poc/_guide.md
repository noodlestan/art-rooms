# Guide: Art Rooms PoC

The Art Rooms PoC package (`@art-rooms/poc`, binary `art-rooms-poc`) is a throwaway proof-of-concept package. This iteration is the package skeleton only — manifest, build/test/lint foundation, source and test placeholders, release files, and the package record — with no command surface yet.

> Status: never published. The PoC is throwaway.

## Recommended Reading

Agents SHOULD scan these files for relevant clarifications when faced with ambiguity or omissions that may result from missing definitions.

- `_guide.md` — this file: package overview, layout, records, and operating instructions.
- `knowledge/index.md` — use cases, architecture, and the operating model for the PoC.

## Package Layout

```
_guide.md           — this file
_records/           — package record
knowledge/          — index, overview, and architecture docs
src/                — the CLI source
test/               — integration tests against the built bundle
CHANGELOG.md
```

## Records Management

Records are co-located with the resources they describe in `_records/` directories:

- **Package:** `_records/package.art`

## Knowledge References

This package maintains:

- A knowledge reference at `knowledge/index.md`.

## Conventions

This package follows strict conventions.

::READ `../../_guide.md` for repository-wide conventions.

## Operating Instructions

### Operating Instructions: Setting Up

**Instructions:**

Run from the repository root (monorepo):

```bash
npm ci # to install dependencies.
```

### Operating Instructions: Verifying Step

**Instructions:**

Run from this package directory:

```bash
npm run lint:fix # to fix formatting issues automatically
npm run lint # to report other issues (prettier, eslint, tsc --noEmit)
npm run test:unit # runs the unit tests under src/
npm run build # required before the integration tests, which spawn dist/
npm run test:integration # runs the tests under test/ against the built bundles
```

### Operating Instructions: Verifying Completion

**Instructions:**

Runs automatically on pre-commit hook (from the repository root):

```bash
npm run ci # lint, build, and run both test suites
```
