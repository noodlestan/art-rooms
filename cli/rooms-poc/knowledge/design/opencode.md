# Design: Opencode

**Purpose:** Define the opencode client design: how the tool connects to the server, which operations it uses, how identities map to sessions, the verified server/SDK combination, and the client wrapper specification.

## Connection

- Client: `@opencode-ai/sdk@1.19.6` (v1 client) against a server from the matched `opencode-ai@1.19.6` pair (see [../adr/opencode.md](../adr/opencode.md)).
- Base URL resolution: `--server` flag > `OPENCODE_SERVER_URL` environment variable > spawned local server. There is no fixed default port: `opencode serve` binds a chosen/random port and prints `opencode server listening on <url>` at startup.
- Authentication: a server started with `OPENCODE_SERVER_PASSWORD` set requires basic auth `opencode:<password>`; without it the server is unsecured (warning printed). The client config carries the password from `OPENCODE_SERVER_PASSWORD`.
- API paths are unprefixed on the v1 server (`/session`, `/config/providers`, …). The v2 server line (2.x) serves a web app at those paths — see Research Findings.

## Server Operations

| Operation       | Request                                                                  | Used for                                  |
| --------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| List sessions   | `session.list()` — `GET /session?directory=&limit=&search=`              | Resolving identities, activity timestamps |
| Create session  | `session.create({title})` — `POST /session`                              | Starting a receiver session               |
| Get session     | `session.get({sessionID})`                                               | Inspecting one session                    |
| Delete session  | `session.delete({sessionID})`                                            | Rollback, stale-session purge             |
| List providers  | `config.providers()` — `GET /config/providers`                           | Model validation                          |
| Deliver message | `session.prompt({sessionID, model?, agent?, variant?, noReply?, parts})` | Sending the envelope content              |

Model/agent parameters are **per-prompt** on the v1 server: create accepts only `parentID` and `title`. The wrapper maps CLI `--model <provider/model>` to `{providerID, modelID}`, `--variant` to `variant`, and the addressed identity's agent mode to `agent`, all on the delivery prompt.

## Identity Mapping

- Identity is carried by the session title using the convention `envelope:{room}:{identity}`; `list identities` strips the prefixes and filters by the addressed room.
- Uniqueness is assumed within the room on the server the tool connects to, so rooms sharing one server cannot collide.
- Session objects carry `agent` and `model {id, providerID, variant}` once the session has run; before that the wrapper reports the requested params, never fabricated values.
- Activity status comes from session timestamps (`time.updated`); stale sessions can be filtered or purged via delete.

## Flows

`send envelope`:

1. Validate parameters (including the addressed room, default `main`).
2. Connect to the server (spawned or external) and check reachability.
3. Resolve the identity in the addressed room from the session list.
4. If absent, create the session with the room-qualified title convention.
5. Deliver the envelope content as a text-part prompt with the resolved model/agent/variant.
6. Return the identity object (including `room`).

`list identities`:

1. Connect to the server and check reachability.
2. List sessions, keep the ones matching the identity convention for the addressed room.
3. Return identity objects with last activity.

## Research Findings (2026-12-30)

Evaluated against the needs of the command-surface plan; spikes ran on isolated servers with scratch data directories (user session store never mutated).

**Version matrix:**

| Server                      | SDK                                           | Result                                                                                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opencode v2.2.5 (installed) | `@opencode-ai/sdk@1.19.6` (v1 and v2 clients) | List/create/get/delete work over `/api` with basic auth; prompt routes (`/message`, `/prompt_async`) return bare 404; SDK spawn helper times out (parses `opencode server listening`, binary prints `server listening`); no 2.x server published to npm |
| opencode-ai 1.19.6 (npm)    | `@opencode-ai/sdk@1.19.6` (v1 client)         | **Verified end-to-end** (below)                                                                                                                                                                                                                         |

**Verified on the 1.19.6 pair:**

- `session.list()` returns sessions sorted by recent update with `id, slug, projectID, directory, path, title, version, time` plus `agent` and `model {id, providerID, variant}` after activity.
- `session.create({title})` works; `session.get` on an unknown id returns a structured error; `session.delete` removes the session (`search` query confirms).
- `session.prompt` with an explicit `model` (and `variant`, `agent`) delivers and records messages; `messages` returns user/assistant entries. `noReply: true` inserts a user message without generating a reply.
- `config.providers()` lists providers and their model ids — usable for model validation. (Aliases exist: `opencode/muse-ember-1.1-free` prompts successfully although the listed id is `muse-ember-1.1`.)
- Unknown model at prompt: server rejects with `ProviderModelNotFoundError` (visible in server logs); the SDK surfaces a generic `UnknownError {message, ref}`.
- Prompting **without** an explicit model failed (`AI_APICallError` in server logs) in the spike environment — the wrapper must always resolve an explicit model.
- Connection failure throws (`TypeError: fetch failed`) rather than returning an error object; HTTP failures return `{error}`.
- There is no health call on the v1 client; `session.list({limit: 1})` serves as the reachability probe.

## V2 Evaluation (2026-12-30, follow-up)

The v2 generation (installed server 2.2.5) has two published SDK candidates, both evaluated after the main research:

| Candidate                                                                             | Create                                                | Prompt                                            | Execution to reply                                                                                                                                    | Persistence across invocations                                                      |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `@opencode/sdk@2.7.0` embedded (`OpenCode.create()`)                                  | Full params: `agent`, `model`, `metadata`, `location` | Enqueues inbox user message (`delivery: "steer"`) | Starts, then fails: `Agent not found: "build"` — bare host loads no agents/models (`model.list` empty until catalog refresh)                          | **Per-host ephemeral**: a second host instance cannot see the first host's sessions |
| `@opencode/client@2.7.0` network vs spawned 2.2.5 (`baseUrl` = host root, basic auth) | Full params + metadata                                | Enqueues inbox user message                       | Not observed: session never became active, no assistant message within 180 s (trigger unresolved; an event-subscription probe hung and was abandoned) | Server store (shared)                                                               |

Error shapes on v2 are cleaner: thrown structured errors (`SessionNotFoundError`, `ClientError`) and execution failures recorded as `idle` messages with `error {type, message}` (example: `provider.no-route` for an unknown model).

**Conclusion:** neither v2 candidate is verified end-to-end for PoC CLI semantics (cross-invocation persistence plus recipient execution). The embedded host remains the product-direction candidate for the future long-running service, pending instance wiring for agents/models and a persistent store. The 1.19.6 pin below therefore stands for the PoC; see the ADR amendment in `adr/opencode.md`.

## Client Wrapper Specification

The wrapper (`src/private/opencode/`) owns all server interaction behind one internal interface; commands never touch the SDK directly.

**Lifecycle:**

- Resolve target: external `--server`/`OPENCODE_SERVER_URL` (with `OPENCODE_SERVER_PASSWORD` when set), else spawn `opencode` (binary from `OPENCODE_BIN`, default `PATH` lookup) with a wrapper-generated `OPENCODE_SERVER_PASSWORD`, capturing the `opencode server listening on <url>` line; close on exit. The spawned server must be the pinned 1.19.6 pair; a foreign server version will fail operations and surface as `SERVER_ERROR`.
- Client: `createOpencodeClient({baseUrl, directory, headers})` with `directory` from config (the project the server is scoped to).

**Operations:**

| Wrapper operation                                      | SDK call                          | Notes                                                                                             |
| ------------------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `probe()`                                              | `session.list({limit: 1})`        | Reachability; throws → `SERVER_ERROR`                                                             |
| `listSessions()`                                       | `session.list()`                  | Room filtering happens in the caller via titles                                                   |
| `createSession({title})`                               | `session.create({body: {title}})` | Agent/model are per-prompt, not create-time                                                       |
| `getSession(id)`, `deleteSession(id)`                  | `session.get/delete`              | Delete is best-effort rollback                                                                    |
| `listProviderModels()`                                 | `config.providers()`              | Model validation source                                                                           |
| `deliver(id, {model, agent, variant, parts, noReply})` | `session.prompt(...)`             | Default delivery is a sync prompt (recipient processes a turn); `noReply` insert mode is reserved |

**Model resolution:** requested `--model <provider/model>` + `--variant` > configured default from config > `INVALID_MODEL`. Always explicit (see Research Findings). Validate against `listProviderModels()` when available; aliases may prompt successfully even when not listed verbatim, so a listed-miss is a warning-level signal, while a server prompt rejection after validation maps below.

**Error mapping** (onto `design/errors.md`):

| Condition                                                                                           | Code                                                                                     |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Network throw / unreachable / spawn failure                                                         | `SERVER_ERROR`                                                                           |
| HTTP error on list/create/get/delete                                                                | `SERVER_ERROR` (get on unknown id → `UNKNOWN_IDENTITY` at call sites that resolve by id) |
| Requested model fails provider validation                                                           | `INVALID_MODEL`                                                                          |
| Prompt rejected after validation (including server-side model-not-found surfaced as `UnknownError`) | `DELIVERY_FAILED`, message carries the server ref                                        |
| Create rejected                                                                                     | `SESSION_START_FAILED`                                                                   |

**Config inputs:** `--server`, `OPENCODE_SERVER_URL`, `OPENCODE_SERVER_PASSWORD`, `OPENCODE_BIN`, `--room` (default `main`), `--model`, `--variant`, project `directory`. Resolution order everywhere: CLI flag > environment > config file > built-in default.
