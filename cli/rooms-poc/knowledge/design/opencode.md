# Design: Opencode

**Purpose:** Define the opencode client design: how the tool attaches to a running opencode service, identifies sessions, and delivers messages for processing.

## Connection

- Client: `@opencode/client@2.2.5`, pinned exactly to the installed server generation (see [../adr/opencode.md](../adr/opencode.md)). Startup verifies `server.info().version` against the pin and fails loudly on mismatch — the v2 API is experimental.
- Attach (local mode): `Service.discover()` from `@opencode/client/service` reads the background service registration file (`$XDG_STATE_HOME/opencode/service.json`, default `~/.local/state/opencode/service.json`: `{id, version, url, pid, password}`) and attaches to the already-running service. It spawns and stops nothing.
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
| Wait            | `session.wait({sessionID})` (experimental)                             | Awaiting execution stop                                  |
| Events          | `event.subscribe({types, signal})`                                     | Observing execution lifecycle live                       |

## Identity Mapping

- Stable identity is the session id (`ses_…`); titles are mutable and non-unique, so addressing resolves through listing, never by title alone.
- Rooms PoC titles use the convention `envelope:{room}:{identity}`. Resolution: `session.list` scoped by directory/project with title search, then client-side exact title/metadata filtering, then verification with `session.get`. Ambiguity (zero or multiple matches) fails resolution.
- Session `metadata` is persisted opaque JSON, inherited by children, and not server-filterable — filter client-side. Message `metadata` is stored but invisible to the model; envelopes themselves travel in `text`.
- Activity comes from `session.active()` plus `time.updated` timestamps.

## Flows

`send envelope`:

1. Attach via discovery (or remote override) and verify server version.
2. Subscribe to events before sending (bounded buffer, fast consumer).
3. Resolve the receiver identity in the addressed room; if absent, create the session (title convention, agent mode, model params, metadata) in the target directory.
4. Deliver with `session.prompt`: caller-generated idempotency `id`, envelope content as `text`, correlation `metadata`, `delivery: "steer"` by default (`--queue` for no-overtaking), `resume` unset so execution starts.
5. Confirm processing via the inbox→message transition (same message id), execution events, and/or `session.wait` — never trust the enqueue acknowledgement alone.
6. Return the identity object (including `room`).

`list identities`:

1. Attach and verify version.
2. Paginate `session.list`, filter to the addressed room's titles/metadata client-side.
3. Return identity objects with activity state.

## Verification (2026-12-30)

Against the running background service (`opencode v2.2.5`, discovered at its registered URL), with disposable probe sessions (deleted afterwards):

- `Service.discover()` returned the live service; `server.info()` reported version `2.2.5` with matching pid/url.
- `session.create` persisted title, metadata and location; the probe was found by title search and directory filter, and verified by `session.get`.
- `session.prompt` acknowledged in ~0.7s (`delivery: "steer"`); execution followed (inbox delivered → execution started/succeeded), the assistant reply and `idle` marker appeared in `message.list`, and `session.wait` returned at completion.
- Re-sending with the same message id returned the original acknowledgement without duplicating the message.
- Busy-session semantics probed: `steer` injects at the next step boundary within the turn; `queue` waits until the prior turn completes; `resume: false` leaves the item inbox-only until a later trigger.
- Cleanup verified: `session.remove` deletes the probe (`session.get` then reports not found).

## Client Wrapper Specification

The wrapper (`src/private/opencode/`) owns all server interaction; commands never call the client directly.

**Lifecycle:**

- Configure: local discovery (registration file, overridable) or remote URL + auth; expected version defaults to the pinned client version; directory/project act as list filters, not client cwd.
- Attach: `Service.discover()` (poll with backoff while waiting for a service in long-running mode; error when absent in pure-attach mode), then version verification. `Service.ensure()` (spawns/replaces a mismatched service) is not used.
- Stay available: keep the event subscription alive with a bounded buffer and fast consumer; events are live-only with no replay — on disconnect, resubscribe and resync via inbox/message/active polls. Re-resolve title→id and re-verify pid/version per send.
- Shutdown: abort event/request signals and exit. There is no client close; never stop the shared service.

**Operations:**

| Wrapper operation                         | Client call                                 | Notes                                                            |
| ----------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| `attach()`                                | `Service.discover()` + `server.info()`      | Version mismatch → `SERVER_ERROR` naming expected/observed       |
| `listSessions({directory, search})`       | `session.list` (paginated)                  | Caller filters by room title/metadata                            |
| `resolveIdentity(room, name)`             | list + `session.get`                        | Zero/multiple matches → `UNKNOWN_IDENTITY`                       |
| `createSession({...})`                    | `session.create`                            | Agent/model/metadata/location set at create                      |
| `deliver(id, {text, metadata, delivery})` | `session.prompt`                            | Idempotency id per logical envelope; steer default, queue opt-in |
| `confirmDelivered(id, messageId)`         | inbox/message polls, `session.wait`, events | Enqueue ack alone is not delivery                                |
| `removeSession(id)`                       | `session.remove`                            | Best-effort rollback/cleanup                                     |

**Model handling:** `--model <provider/model>` and `--variant` map to create-time `model {id, providerID, variant}`; the addressed identity's agent mode maps to create-time `agent`. Validate against the server's model listing when available; an execution failure recorded as an `idle` message with `provider.no-route` maps to `INVALID_MODEL`.

**Error mapping** (onto `design/errors.md`):

| Condition                                                                         | Code                   |
| --------------------------------------------------------------------------------- | ---------------------- |
| No service discovered, version mismatch, unreachable server, unexpected status    | `SERVER_ERROR`         |
| Identity unresolved or ambiguous in the addressed room                            | `UNKNOWN_IDENTITY`     |
| Requested model unavailable (validation or `provider.no-route` execution failure) | `INVALID_MODEL`        |
| Session creation rejected                                                         | `SESSION_START_FAILED` |
| Prompt rejected, or execution failed before the message was delivered             | `DELIVERY_FAILED`      |
| Invalid CLI parameters                                                            | `INVALID_PARAMS`       |

**Config inputs:** `--service-file`, `--server`, `OPENCODE_SERVER_URL`, auth environment, `--expected-version`, `--room` (default `main`), `--model`, `--variant`, `--queue`. Resolution order: CLI flag > environment > config file > built-in default.
