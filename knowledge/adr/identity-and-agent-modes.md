# Identity and Agent Modes

**Purpose:** Decisions about identities as first-class, session-independent concepts, and agent modes as portable behavioural definitions realised per runtime.

## Decision: Identity As First-Class Concept

**Status:** Proposed

**Context:** Messages address logical agents, while execution sessions can be created, replaced or terminated.

**Decision:** Define identity independently of runtime session identity. An identity references its agent mode and associated execution session.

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
