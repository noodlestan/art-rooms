# Opencode

**Purpose:** Decisions about the opencode client for the Rooms PoC.

## Decision: Opencode Is The Only Backend

**Status:** Adopted

**Context:** Several agent managers exist, but only opencode is in use now, for both installing the tool and hosting sessions.

**Decision:** Support opencode only for the PoC, on both sides. Keep the tool contract neutral: no opencode types outside the adapter and the identity object.

**Consequences:** One adapter to build; another manager means another adapter, not a contract change. This scoping applies to the PoC only — the product direction is MCP with runtime adapters (see the product ADRs in `art-rooms/knowledge/adr/`).

## Decision: Adopt `@opencode/client` With Service Discovery

**Status:** Adopted

**Context:** The CLI must attach to sessions that are already running — the user's TUI sessions against the background service — identify them, and send messages they actually process. Embedded hosting assembles a private in-memory server and cannot attach to running sessions.

**Decision:** Use `@opencode/client@2.2.5` (exact pin matching the installed server generation) over HTTP. Attach with `Service.discover()` to the registered background service, verify `server.info().version` at startup and fail loudly on mismatch, and never stop the shared service. Deliver with `session.prompt` using a caller-generated idempotency id, steer by default (`queue` opt-in), and confirm processing via inbox/message/event signals rather than the enqueue acknowledgement. See `design/opencode.md` for the verified surface and wrapper specification.

**Consequences:** The v2 API is experimental; exact pinning plus the startup version check contain the risk. Sessions in standalone or explicit-server processes are invisible to discovery. Events are live-only, so the long-running CLI resyncs by polling after reconnects.
