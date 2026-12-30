# Rooms, Identities and Agent Modes

**Purpose:** Decisions about rooms as first-class scope, identities as session-independent concepts, and agent modes as portable behavioural definitions realised per runtime.

## Decision: Room As First-Class Scope

**Status:** Proposed

**Context:** Identities were resolved globally, but parallel work needs isolated scopes: the same identity name in two scopes must not collide, and listings must not mix scopes.

**Decision:** A room is a first-class, isolated scope owned by the messaging service. Every identity belongs to exactly one room, and addressing, listings and delivery state are scoped to a room. Cross-room addressing is explicit. See `design/model.md` for the model and rules.

**Consequences:** The same identity name can exist in different rooms as different identities. Interfaces address `(room, identity)`; a default room applies when none is named.

## Decision: Identity As First-Class Concept

**Status:** Proposed

**Context:** Messages address logical agents, while execution sessions can be created, replaced or terminated.

**Decision:** Define identity independently of runtime session identity. An identity belongs to exactly one room and references its agent mode and associated execution session.

**Consequences:** Identity survives session replacement. Runtime session identifiers remain implementation details of the corresponding adapter.

## Decision: Agent Modes As Portable Behavioural Definitions

**Status:** Proposed

**Context:** Agent behaviour, attitude, responsibilities and skill requirements should be consistent across runtimes, including those without native agent-mode support.

**Decision:** Define agent modes within Art Rooms as first-class behavioural definitions, independent of runtime-specific agent configuration.

**Consequences:** Runtime adapters translate agent modes into native agent definitions or equivalent skill-based configurations.

## Decision: Runtime-Specific Agent Mode Realisation

**Status:** Proposed

**Context:** OpenCode, Claude Code and Codex have different agent configuration and execution models.

**Decision:** Implement agent-mode realisation through runtime-specific adapters rather than imposing a universal runtime configuration model.

**Consequences:** Agent-mode definitions remain portable while runtime-specific configuration preserves the capabilities of each host.
