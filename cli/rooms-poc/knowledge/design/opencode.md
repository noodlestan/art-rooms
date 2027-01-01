# Design: Opencode

**Purpose:** Define the opencode client design: how the tool attaches to a running opencode service, identifies sessions, and delivers messages for processing.

## Connection

- Client: `@opencode/client@2.2.5`, pinned exactly to the installed server generation (see [../adr/opencode.md](../adr/opencode.md)). Startup verifies `server.info().version` against the pin and fails loudly on mismatch — the v2 API is experimental.
- Attach (local mode): `Service.discover()` from `@opencode/client/service` reads the background service registration file (`$XDG_STATE_HOME/opencode/service.json`, default `~/.local/state/opencode/service.json`: `{id, version, url, pid, password}`) and attaches to the already-running service. It spawns and stops nothing.
- The PoC never launches a server — launch-if-not-running is product scope, not PoC scope. An absent service is an error.
- Authentication: basic auth via `Service.headers(endpoint)`.
- Remote mode: explicit server URL plus credentials from configuration (never logged), exposed as `--server` on the CLI.
- The CLI never stops the shared service (`Service.stop()` is forbidden in attach mode). Sessions in `--standalone`/`--server` processes are invisible to discovery; the CLI targets the same service the user's TUI uses.

## Server Operations

| Operation       | Call                                                                   | Used for                                                 |
| --------------- | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| Attach          | `Service.discover()`                                                   | Locate the running service (url, pid, password, version) |
| Version check   | `server.info()`                                                        | Verify the pinned generation before any work             |
| List sessions   | `session.list({search, directory, parentID, archived, limit, cursor})` | Resolving identities                                     |
| Get session     | `session.get({sessionID})`                                             | Verifying a resolved identity                            |
| Active sessions | `session.active()`                                                     | Running-state snapshot                                   |
| Create session  | `session.create({title, agent, model, location, metadata})`            | Starting a receiver session                              |
| Delete session  | `session.remove({sessionID})`                                          | Rollback, probe cleanup                                  |
| Deliver message | `session.prompt({sessionID, id, text, metadata, delivery, resume})`    | Sending an envelope for processing                       |
| Inbox           | `session.inbox.list({sessionID})`                                      | Confirming enqueue → delivery transition                 |
| Messages        | `message.list({sessionID, limit, order})`                              | Confirming processing and replies                        |
| Wait            | `experimental.session.wait({sessionID})`                               | Awaiting execution stop                                  |
| Events          | `event.subscribe({types, signal})`                                     | Observing execution lifecycle live                       |

## Identity Mapping

- The process holds an in-memory identity registry (name → session id, plus agent/model): derived when sessions are created or first discovered at attach, verified with `session.get`, and lost on restart. `list identities` exposes this registry — "who can I talk to from here".
- Stable identity is the session id (`ses_…`); titles are mutable and non-unique, so derivation never trusts a title alone and fails on ambiguity.
- Rooms PoC titles use the convention `envelope:{room}:{identity}`, with the room a process-internal constant (`main`): room is model/persistence detail, not a CLI parameter or a management surface in the PoC.
- Session `metadata` is persisted opaque JSON, inherited by children, and not server-filterable — filter client-side. Message `metadata` is stored but invisible to the model; envelopes themselves travel in `text`.
- Identity names match `^[A-Za-z0-9][A-Za-z0-9_-]*$`. Derivation paginates `session.list` fully (cursor; default page 50) and exact-matches titles client-side — server `search` treats `%`/`_` as wildcards and is never trusted for identity.
- Activity comes from `session.active()` plus `time.updated` timestamps. Session creation defaults `location.directory` to the process's configured project directory.

## Flows

`send envelope`:

1. Ensure the process is running; attach was completed at process start.
2. Subscribe to events before sending (bounded buffer, fast consumer).
3. Look up the receiver in the in-memory registry; if absent, create the session (title convention, agent mode, model params, metadata) in the target directory and register the identity; verify registered sessions with `session.get` on use.
4. Deliver with `session.prompt`: caller-generated idempotency `id` (`msg_<uuid>` — the server validates that message ids start with `msg_`), envelope content as `text`, correlation `metadata`, `delivery: "steer"` by default (`--queue` for no-overtaking), `resume` unset so execution starts.
5. Confirm processing via the inbox→message transition (same message id), execution events, and/or `experimental.session.wait` — never trust the enqueue acknowledgement alone.
6. Return the identity object (including `room`).

`list identities`:

1. Ensure the process is running (started on demand if needed).
2. Return the in-memory registry entries with a fresh activity snapshot.

## Verification (2026-12-30)

Against the running background service (`opencode v2.2.5`, discovered at its registered URL), with disposable probe sessions (deleted afterwards):

- `Service.discover()` returned the live service; `server.info()` reported version `2.2.5` with matching pid/url.
- `session.create` persisted title, metadata and location; the probe was found by title search and directory filter, and verified by `session.get`.
- `session.prompt` acknowledged in ~0.7s (`delivery: "steer"`); execution followed (inbox delivered → execution started/succeeded), the assistant reply and `idle` marker appeared in `message.list`, and `experimental.session.wait` returned at completion.
- Re-sending with the same message id returned the original acknowledgement without duplicating the message.
- Busy-session semantics probed: `steer` injects at the next step boundary within the turn; `queue` waits until the prior turn completes; `resume: false` leaves the item inbox-only until a later trigger.
- Cleanup verified: `session.remove` deletes the probe (`session.get` then reports not found).
- Error shapes probed: `session.get`/`session.prompt` on an unknown id throw `SessionNotFoundError` ("Session not found: ses_…"). Creating a session with an unknown model succeeds (the ref is stored, variant defaulted), but execution fails fast: an `idle` message with `outcome: "failed"` and `error {type: "provider.no-route", message: "Model unavailable: <provider>/<model>"}` — the detection path for `INVALID_MODEL`.

## Client Wrapper Specification

The wrapper (`src/private/opencode/`) owns all server interaction; commands never call the client directly.

**Lifecycle:**

- Process: a long-running process, started explicitly or lazily on first CLI invocation. Agents talk to it through the CLI commands, which are thin clients over a loopback endpoint. It holds the identity registry in memory (seeded at attach, extended at creation) and nothing else — no database, no web UI; diagnostics go to stderr, and CLI stdout carries only the result contract.
- Attach once at startup: `Service.discover()` plus version verification. The PoC never launches a server (launch-if-not-running is product scope); an absent service surfaces as an error to the calling CLI command.
- Stay available: keep the event subscription alive with a bounded buffer and a fast consumer; events are live-only with no replay — on disconnect, resubscribe and resync via inbox/message/active polls. Registered sessions may still be renamed, moved or deleted server-side, so verify with `session.get` on use.
- Shutdown: abort event/request signals and exit. The registry dies with the process. Never stop the shared service.

**Operations:**

| Wrapper operation                         | Client call                                              | Notes                                                                         |
| ----------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `attach()`                                | `Service.discover()` + `server.info()`                   | Version mismatch → `SERVER_ERROR` naming expected/observed                    |
| `listSessions({directory, search})`       | `session.list` (paginated)                               | Caller filters by room title/metadata                                         |
| `lookupIdentity(name)`                    | in-memory registry (seeded at attach)                    | Miss → create-and-register path; ambiguity at derivation → `UNKNOWN_IDENTITY` |
| `createSession({...})`                    | `session.create`                                         | Agent/model/metadata/location set at create                                   |
| `deliver(id, {text, metadata, delivery})` | `session.prompt`                                         | Idempotency id per logical envelope; steer default, queue opt-in              |
| `confirmDelivered(id, messageId)`         | inbox/message polls, `experimental.session.wait`, events | Enqueue ack alone is not delivery                                             |
| `removeSession(id)`                       | `session.remove`                                         | Best-effort rollback/cleanup                                                  |

**Model handling:** `--model <provider/model>` and `--variant` map to create-time `model {id, providerID, variant}`; the addressed identity's agent mode maps to create-time `agent`. Params apply at creation only: for an already-registered receiver they are ignored, and the returned identity reports the session's actual agent/model. There is no `--effort` (the server has no effort field). Validate against the server's model listing when available; an execution failure recorded as an `idle` message with `provider.no-route` maps to `INVALID_MODEL` (verified — see Verification).

**Confirmation timeout:** processing confirmation (inbox→message transition and/or assistant reply) is bounded by `--timeout` (default 30s). Timeout maps to `DELIVERY_FAILED`; the message may still process later, and its idempotency id makes a safe re-check possible. `experimental.session.wait` alone never confirms delivery.

**Error mapping** (onto `design/errors.md`):

| Condition                                                                         | Code                   |
| --------------------------------------------------------------------------------- | ---------------------- |
| No service discovered, version mismatch, unreachable server, unexpected status    | `SERVER_ERROR`         |
| Identity reference ambiguous, or session no longer resolves                       | `UNKNOWN_IDENTITY`     |
| Requested model unavailable (validation or `provider.no-route` execution failure) | `INVALID_MODEL`        |
| Session creation rejected                                                         | `SESSION_START_FAILED` |
| Prompt rejected, execution failed, or confirmation timed out                      | `DELIVERY_FAILED`      |
| Invalid CLI parameters                                                            | `INVALID_PARAMS`       |

**Config inputs:** see the Configuration table in [cli.md](cli.md) — the single inventory (flags, environment, precedence flag > environment > built-in default; version verification applies in local and remote modes).
