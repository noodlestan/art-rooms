# Agent Integration

**Purpose:** Decisions about how agent runtimes and other clients reach the messaging service: MCP as the shared tool contract, optional native adapters, and the CLI as an independent client.

## Decision: MCP As Cross-Runtime Tool Interface

**Status:** Proposed

**Context:** Agent sessions need to invoke messaging operations across OpenCode, Claude Code and Codex.

**Decision:** Expose messaging operations through an MCP server.

**Consequences:** A shared tool contract serves multiple agent runtimes without implementing separate business logic or runtime-specific tool definitions.

## Decision: Native Tool Adapters Where Beneficial

**Status:** Proposed

**Context:** Agent hosts may offer native tool registration and permission capabilities beyond their MCP integration.

**Decision:** Allow runtime-specific native adapters where they provide meaningful integration benefits. They must delegate to the same service operations.

**Consequences:** Native integrations cannot introduce independent messaging behaviour or contracts.

## Decision: CLI As Independent Client

**Status:** Proposed

**Context:** Command-line access is useful for operators, scripting and environments without an agent tool interface.

**Decision:** Provide a CLI as a client of the service, independent of the MCP and native adapters.

**Consequences:** CLI commands do not own identities, sessions or messaging state.
