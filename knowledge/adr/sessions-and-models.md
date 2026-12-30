# Sessions and Models

**Purpose:** Decisions about runtime-owned session management, runtime-aware model configuration, and a common telemetry contract with optional runtime-specific data.

## Decision: Runtime Adapter Owns Session Management

**Status:** Proposed

**Context:** Art Rooms creates and manages execution sessions but must remain independent of the underlying agent runtime.

**Decision:** Delegate session creation, inspection and lifecycle operations to runtime adapters.

**Consequences:** Session-specific APIs and types remain inside their adapters. The service works with a runtime-neutral session contract.

## Decision: Runtime-Aware Model Configuration

**Status:** Proposed

**Context:** Model selection and parameters differ across agent runtimes and providers.

**Decision:** Keep model configuration associated with session creation, preserving runtime-specific parameters through adapters.

**Consequences:** Art Rooms does not assume that model, variant and effort have identical semantics across runtimes.

## Decision: Runtime-Aware Session Telemetry

**Status:** Proposed

**Context:** Identity listings and the web UI need session status, duration, message counts and context size, scoped to a room.

**Decision:** Expose a common session information contract while allowing runtime-specific telemetry to be unavailable.

**Consequences:** Context size and other runtime-dependent measurements are optional rather than fabricated or inferred.
