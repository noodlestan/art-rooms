# Design: CLI

**Purpose:** Define the command surface, parameters, and output contract of the Rooms PoC.

## Command Surface

Two entry points, mirrored from the envelopes skill:

```bash
art-rooms-poc send envelope --to <identity> --from <identity> --content <text|-> \
  [--report-to <identity>] \
  [--model <provider/model>] [--variant <variant>] \
  [--queue] [--timeout <seconds>] \
  [--server <url>] [--json]

art-rooms-poc list identities [--server <url>] [--json]
```

- `--content -` reads the envelope content from stdin; otherwise the value is the content.
- `--to`, `--from`, and `--content` are required by `send envelope`.
- `--report-to` defaults to `--from`. The CLI composes the `<envelope from="…" to="…" report-to="…">` element around `--content`; callers pass the message body, not pre-composed XML.
- Rooms are internal to the process model (a single constant room, `main`) — not a CLI parameter in the PoC.
- Commands are thin clients of the long-running process (loopback endpoint, started on demand on first invocation); the identity registry lives in that process's memory.
- Delivery steers into the recipient's current turn by default; `--queue` delivers behind the current turn instead — queued messages never overtake.
- `--server` selects an explicit server URL (remote mode) instead of discovering the local background service (see [opencode.md](opencode.md)).
- Model params (`--model`, `--variant`) apply at session creation only. When the receiver already exists they are ignored, and the returned identity reports the session's actual agent/model. When omitted at creation, the server's default model for the agent is used. There is no `--effort` in the PoC: the server has no effort field (model variants cover it where applicable).

## Output Contract

Success returns `{ "ok": true, "identity": { … } }` (`send envelope`) or `{ "ok": true, "identities": [ … ] }` (`list identities`); failure returns `{ "ok": false, "error": { "code": …, "message": … } }` (see [errors.md](errors.md)). With `--json`, exactly one such JSON object is printed on stdout. Without `--json`, a short human line goes to stdout (`send envelope`), and `list identities` renders an aligned table with columns `identity | agent | model | session | last activity` (`-` for missing values; `lastActivity` as an ISO string).

One identity shape everywhere (`Identity`):

```json
{
  "identity": "envelope-architect",
  "room": "main",
  "agent": "architect",
  "model": "provider/model",
  "sessionId": "ses_...",
  "created": true
}
```

- `agent`/`model` are omitted when unknown — never fabricated. `room` is the process's constant internal room (`main`).
- `created` is present only on `send envelope` (`true` only when this invocation created the session). `lastActivity` is present only on `list identities`.
- The envelope log line (`from → to | intent`) goes to **stderr**; stdout carries only the result contract. Envelope history on disk is a later idea, listed in the Art Rooms planning roadmap index.

## Execution Model

- Long-running process: started explicitly or on first CLI invocation, it discovers the running opencode service, verifies its version, subscribes to events, derives and holds the identity registry in memory, and serves the CLI commands until shutdown — without ever stopping the shared service or launching a server. See [opencode.md](opencode.md).
- Identities live only in the process registry (seeded from matching sessions at attach, extended at creation; lost on restart). See [opencode.md](opencode.md).
- Configuration resolution: CLI flag > environment variable > built-in default (see Configuration below).
- Exit code is `0` on success and non-zero on error; the error code in the payload carries the detail (see [errors.md](errors.md)).

## Configuration

Single inventory for the PoC (version verification via `server.info()` applies in both local and remote modes):

| Input                | CLI flag                    | Environment                                                   | Default                                       |
| -------------------- | --------------------------- | ------------------------------------------------------------- | --------------------------------------------- |
| Service (local)      | registration-file discovery | `OPENCODE_SERVICE_FILE`                                       | `~/.local/state/opencode/service.json`        |
| Service (remote)     | `--server <url>`            | `OPENCODE_SERVER_URL`                                         | discovery                                     |
| Remote auth          | —                           | `OPENCODE_SERVER_PASSWORD` (basic auth `opencode:<password>`) | —                                             |
| Expected version     | `--expected-version`        | `OPENCODE_EXPECTED_VERSION`                                   | pinned client version (`2.2.5`)               |
| Process endpoint     | `--endpoint`                | `ART_ROOMS_POC_ENDPOINT`                                      | loopback default                              |
| Room                 | —                           | —                                                             | constant `main` (not configurable in the PoC) |
| Model/variant        | `--model`, `--variant`      | —                                                             | server default at creation                    |
| Delivery             | `--queue`                   | —                                                             | steer                                         |
| Confirmation timeout | `--timeout <seconds>`       | —                                                             | `30`                                          |

## Foundations

Mirrors `checkouts/art-works/cli/workspace`:

- **Commander** — one command per verb; options parsed per command; a command context created per command (`createCommandContext`).
- **Command structure** — `src/commands/{verb}/run{Verb}.ts`, with `private/` helpers and colocated `*.test.ts` unit tests.
- **Operation logger** — `@art-lib/logger` and `@art-lib/operations` carried by the command context, with quiet / normal / verbose output modes.
- **Config** — `src/config/` with `defineConfig`, a config loader, types, and constants.
- **Unit tests** — vitest under `src/`, colocated with the modules.
- **Integration tests** — vitest under `test/`, against the built bundle.
- **Conventions** — `@noodlestan/conventions-typescript` and `@noodlestan/conventions-typescript-testing`.
