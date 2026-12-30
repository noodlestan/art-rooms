# CLI

**Purpose:** Decisions about the CLI shape and its foundations.

## Decision: Mirror The Sibling CLIs

**Status:** Adopted

**Context:** `cli/relayboard` is the current package foundation and `cli/workspace` the mature CLI architecture.

**Decision:** Scaffold `cli/rooms-poc` from `cli/relayboard` in the art-boards checkout and follow `cli/workspace` architecture, dependencies where they apply, and the `@noodlestan/conventions-typescript` and `-typescript-testing` conventions.

**Consequences:** Consistent toolchain and tests; strip relayboard-specific modules (web UI, WebSocket, relayboard records).
