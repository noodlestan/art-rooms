# Design: Opencode

**Purpose:** Define the opencode client design: how the tool connects to the server, which operations it uses, and how identities map to sessions.

## Connection

- Client: `@opencode-ai/sdk` from the start (see [../adr/opencode.md](../adr/opencode.md)).
- Base URL resolution: `--server` flag > `OPENCODE_SERVER_URL` environment variable > default `http://127.0.0.1:4096` (default to confirm against the running server).
- No embedded server for the MVP: the tool assumes an opencode server is already running.

## Server Operations

Expressed as SDK calls; the HTTP endpoint is the reference behind each. To confirm against the installed SDK version:

| SDK call (to confirm)   | HTTP reference (to confirm)  | Used for                                  |
| ----------------------- | ---------------------------- | ----------------------------------------- |
| `session.list()`        | `GET /session`               | Resolving identities, activity timestamps |
| `session.create({...})` | `POST /session`              | Starting a receiver session               |
| `session.prompt({...})` | `POST /session/{id}/message` | Sending the envelope content              |

## Identity Mapping

- Identity is carried by the session title using the convention `envelope:{room}:{identity}`; `list identities` strips the prefixes and filters by the addressed room.
- Uniqueness is assumed within the room on the server the tool connects to, so rooms sharing one server cannot collide.
- If the session API supports metadata, metadata is preferred over the title convention.
- Activity status comes from the server's session timestamps; stale sessions can be filtered or purged through the server API (delete call to confirm).

## Flows

`send envelope`:

1. Validate parameters (including the addressed room, default `main`).
2. Create the client and check reachability.
3. Resolve the identity in the addressed room from the session list.
4. If absent, create the session with the room-qualified title convention and the model params.
5. Deliver the envelope content as a text message.
6. Return the identity object (including `room`).

`list identities`:

1. Create the client and check reachability.
2. List sessions, keep the ones matching the identity convention for the addressed room.
3. Return identity objects with last activity.
