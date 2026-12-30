# Permissions and Delivery

**Purpose:** Decisions about capability declarations, host permission ownership, service-level authorisation, and delivery state owned by the service.

## Decision: Agent Modes Declare Tool Capabilities

**Status:** Proposed

**Context:** Agent modes should define which messaging operations are appropriate for their responsibilities, while agent hosts have different permission models.

**Decision:** Declare messaging capabilities as part of agent-mode definitions. Runtime adapters translate these declarations into host permissions where supported.

**Consequences:** Capability declarations are consistent across runtimes, but enforcement depends on host capabilities and service-level controls.

## Decision: Host Permissions Govern Tool Invocation

**Status:** Proposed

**Context:** Agent hosts provide their own mechanisms for controlling tool access, including per-agent permissions in OpenCode.

**Decision:** Use host permission mechanisms for tool invocation and approval. Do not recreate the host's permission system inside Art Rooms.

**Consequences:** OpenCode can enforce per-agent-mode permissions natively. Other runtimes use their available permission scopes and restrictions.

## Decision: Delivery State Is Service-Owned

**Status:** Proposed

**Context:** Pausing message delivery must work independently of agent-host permissions and runtime capabilities.

**Decision:** Maintain delivery state within the messaging service per identity in its room, independently of tool invocation permissions.

**Consequences:** Messages can be accepted and queued while an identity's delivery is paused, then delivered when resumed.

## Decision: Service-Level Authorisation

**Status:** Proposed

**Context:** Host permissions control tool invocation but cannot be assumed to provide complete protection against unauthorised service operations.

**Decision:** Keep service-level authorisation independent of agent-host permission configuration.

**Consequences:** Runtime permissions are not treated as proof of sender identity or sufficient authorisation for sensitive operations.
