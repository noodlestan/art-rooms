# Design: CLI

**Purpose:** Define the command surface, parameters, and output contract of the Rooms PoC.

## Command Surface

Two entry points, mirrored from the envelopes skill:

```bash
art-rooms-poc send envelope --to <identity> --from <identity> --content <text|-> \
  [--report-to <identity>] \
  [--model <provider/model>] [--variant <variant>] [--effort <effort>] \
  [--queue] \
  [--server <url>] [--json]

art-rooms-poc list identities [--server <url>] [--json]
```

- `--content -` reads the envelope content from stdin; otherwise the value is the content.
- `--to`, `--from`, and `--content` are required by `send envelope`.
- `--report-to` defaults to `--from`.
- Rooms are internal to the process model (a single constant room, `main`) — not a CLI parameter in the PoC.
- Commands are thin clients of the long-running process (loopback endpoint, started on demand on first invocation); the identity registry lives in that process's memory.
- `--queue` delivers behind the recipient's current turn instead of steering into it (default): queued messages never overtake.
- `--server` selects an explicit server URL (remote mode) instead of discovering the local background service (see [opencode.md](opencode.md)).
- Model params are optional: when omitted, the receiver session is created with the backend default model.
- `--server` overrides the server URL for one invocation (see [opencode.md](opencode.md)).

## Output Contract

Success returns an identity object for the receiver:

```json
{
  "identity": "envelope-architect",
  "room": "main",
  "agent": "opencode",
  "model": "provider/model",
  "sessionId": "ses_...",
  "created": true
}
```

- `created` is `true` only when the tool started the session in this invocation. `room` is the process's constant internal room (`main`).
- `list identities` returns a list of identity objects without `created`.
- `--json` prints exactly one JSON object (or array) on stdout.
- Without `--json`, prints a short human line and the envelope log line.

Every delivered envelope is logged to stdout as one line (the PoC envelope log). Envelope history on disk is a later idea, listed in the Art Rooms planning roadmap index.

## Execution Model

- Long-running process: started explicitly or on first CLI invocation, it discovers the running opencode service, verifies its version, subscribes to events, derives and holds the identity registry in memory, and serves the CLI commands until shutdown — without ever stopping the shared service or launching a server. See [opencode.md](opencode.md).
- Identities are server-first within the addressed room; a small identity registry file is the MVP fallback. See [../adr/opencode.md](../adr/opencode.md).
- Configuration resolution: CLI flags > environment variables > defaults.
- Exit code is `0` on success and non-zero on error; the error code in the payload carries the detail (see [errors.md](errors.md)).

## Foundations

Mirrors `checkouts/art-works/cli/workspace`:

- **Commander** — one command per verb; options parsed per command; a command context created per command (`createCommandContext`).
- **Command structure** — `src/commands/{verb}/run{Verb}.ts`, with `private/` helpers and colocated `*.test.ts` unit tests.
- **Operation logger** — `@art-lib/logger` and `@art-lib/operations` carried by the command context, with quiet / normal / verbose output modes.
- **Config** — `src/config/` with `defineConfig`, a config loader, types, and constants.
- **Unit tests** — vitest under `src/`, colocated with the modules.
- **Integration tests** — vitest under `test/`, against the built bundle.
- **Conventions** — `@noodlestan/conventions-typescript` and `@noodlestan/conventions-typescript-testing`.
