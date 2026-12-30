# Opencode

**Purpose:** Decisions about the opencode backend for the Rooms PoC.

## Decision: Opencode Is The Only Backend

**Status:** Adopted

**Context:** Several agent managers exist, but only opencode is in use now, for both installing the tool and hosting sessions.

**Decision:** Support opencode only for the PoC, on both sides. Keep the tool contract neutral: no opencode types outside the adapter and the identity object.

**Consequences:** One adapter to build; another manager means another adapter, not a contract change. This scoping applies to the PoC only — the product direction is MCP with runtime adapters (see the product ADRs in `art-rooms/knowledge/adr/`).

## Decision: Adopt `@opencode-ai/sdk`

**Status:** Adopted

**Context:** The tool talks to the opencode server, and the SDK is the supported client contract.

**Decision:** Use `@opencode-ai/sdk` from the start instead of hand-rolled HTTP calls.

**Consequences:** The SDK version defines the server API surface; pin it in `package.json`.
