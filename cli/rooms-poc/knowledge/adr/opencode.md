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

## Decision: Pin The Matched 1.19.6 Server And SDK Pair

**Status:** Adopted

**Context:** Research (2026-12-30) found the published SDK (1.19.6) does not match the installed opencode v2.2.5 server: prompt routes return 404 and the SDK spawn parser does not match v2 startup output. No 2.x server is published to npm. The npm pair `opencode-ai@1.19.6` + `@opencode-ai/sdk@1.19.6` verifies end-to-end, including prompt delivery.

**Decision:** Pin `@opencode-ai/sdk@1.19.6` and require the `opencode-ai` 1.19.6 server — spawned by the wrapper from a configured binary, or an external 1.19.6 server. The v2.2.5 line is rejected for the PoC until a matching SDK publishes. The wrapper owns spawn and password handling; see `design/opencode.md` (Client Wrapper Specification) for the contract this decision enables.

**Consequences:** Spawn mode requires the 1.19.6 binary on the machine (via `OPENCODE_BIN` or `PATH`); sessions created by other server versions are invisible. Revisit when a v2 SDK publishes. This pinning refines the earlier generic SDK-adoption decision above.

## Decision: V2 Embedded SDK Deferred To The Product Service

**Status:** Proposed

**Context:** Follow-up evaluation (2026-12-30) of the v2 generation: `@opencode/sdk@2.7.0` embedded host and `@opencode/client@2.7.0` network client against the installed 2.2.5 server. The embedded API is richer (create-time agent/model/metadata, structured errors and events), but its store is per-host ephemeral and bare hosts load no agents/models; the network client's prompt enqueues without observed execution. Neither is verified end-to-end for PoC CLI semantics (cross-invocation persistence plus recipient execution) — see `design/opencode.md` (V2 Evaluation).

**Decision:** Keep the 1.19.6 pin for the PoC CLI. Target the v2 embedded host for the future long-running product service, where a persistent host lifecycle fits; revisit the PoC pin only when embedded persistence and agent loading are wired and verified.

**Consequences:** The PoC proves envelope flow on the verified v1 pair; the product service design inherits two named research items (persistent store configuration, instance agent/model loading) instead of discovering them mid-build.
