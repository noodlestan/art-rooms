# Guide: Art Rooms

> Host and manage the Art Rooms implementation packages and source code.

Monorepo containing the Art Rooms implementation packages and source code. Planning artefacts are maintained in `artificials/rooms/`.

## Recommended Reading

Agents SHOULD scan these files for relevant clarifications when faced with ambiguity or omissions that may result from missing definitions.

- `_guide.md` — this file.
- `_records/repository.art` — the repository record.

## Repository Layout

```
_guide.md        — this file
_records/        — repository and license records
knowledge/       — implementation knowledge documentation
cli/             — CLI packages
```

## Records Management

Records are co-located with the resources they describe in `_records/` directories:

- **Repository:** `_records/repository.art`
- **License:** `_records/license.art`

## Knowledge References

This repository maintains knowledge references at:

- `knowledge/index.md` — Implementation knowledge.

## Conventions

This repository follows strict conventions.

Read the convention indexes listed below and follow them when planning and executing work.

The following conventions apply to all packages in this repository:

- `./node_modules/@noodlestan/conventions-typescript/art/index.md` — TypeScript conventions.
- `./node_modules/@noodlestan/conventions-unit-tests/art/index.md` — Unit Test conventions.

In case of ambiguity or conflict applying conventions, follow links from the convention indexes to extended convention files and read the examples there for what to follow and what to avoid.

## Operating Instructions

### Operating Instructions: Setting Up

**Instructions:**

Run from the repository root (monorepo):

```bash
npm ci # to install dependencies.
```

### Operating Instructions: Verifying Completion

**Instructions:**

Run from the repository root (monorepo):

```bash
npm run lint # prettier check
npm run peer:check # enforces Noodlestan commons conventions
```

`npm run ci` runs the package builds and tests.
