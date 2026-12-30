# Knowledge: Art Rooms

## Decision Records

| Record                                                                             | Purpose                                                                                                     |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [adr/architecture.md](adr/architecture.md)                                         | Messaging service as core, HTTP as service interface, and reactive event propagation                        |
| [adr/agent-integration.md](adr/agent-integration.md)                               | MCP as cross-runtime tool interface, native adapters, and CLI as independent client                         |
| [adr/rooms-identities-and-agent-modes.md](adr/rooms-identities-and-agent-modes.md) | Rooms as first-class scope, identity as first-class, portable agent modes, and runtime-specific realisation |
| [adr/permissions-and-delivery.md](adr/permissions-and-delivery.md)                 | Capability declarations, host permissions, service-level authorisation, and delivery state                  |
| [adr/sessions-and-models.md](adr/sessions-and-models.md)                           | Runtime-owned session management, runtime-aware model configuration and telemetry                           |

## Design Documents

| Document                           | Purpose                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| [design/model.md](design/model.md) | Room, identity and envelope model: definitions, attributes, relationships, rules |

## Package Knowledge References

| Package   | Knowledge Index                                                         |
| --------- | ----------------------------------------------------------------------- |
| Rooms POC | [cli/rooms-poc/knowledge/index.md](../cli/rooms-poc/knowledge/index.md) |
