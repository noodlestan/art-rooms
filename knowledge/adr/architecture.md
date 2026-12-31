# Architecture

**Purpose:** Decisions about Art Rooms as an architecture: the messaging service at the core, its HTTP interface, and reactive event propagation.

## Decision: Messaging Service As Core

**Status:** Proposed

**Context:** Messaging, session management and delivery must be available to agent tools, CLI clients and a future web UI.

**Decision:** Implement a messaging service as the central owner of rooms, identities, sessions, envelopes, delivery and observable state. It persists rooms, identities and sent-message history in a database (storage shape deferred to service design); it attaches to an existing opencode server or launches one when none is running.

**Consequences:** Interfaces are clients of the service. Business logic does not live in the CLI, MCP server or native tool adapters.

## Decision: HTTP As Service Interface

**Status:** Proposed

**Context:** Multiple clients need access to messaging and session operations, including a future web UI.

**Decision:** Expose service operations through an HTTP API.

**Consequences:** Clients share a consistent application interface independently of their integration mechanism.

## Decision: Reactive Event Propagation

**Status:** Proposed

**Context:** The web UI must reflect agent activity, messages, session changes and delivery state in real time.

**Decision:** Make service events a first-class part of the architecture, scoped to a room. Use a server-to-client event stream, initially SSE.

**Consequences:** All interfaces observe the same state transitions. The UI does not depend on polling or CLI-specific activity.
