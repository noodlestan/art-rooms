# Overview: Art Rooms PoC

**Purpose:** Orient users and contributors to the Art Rooms PoC package.

## What

The Rooms PoC (`@art-rooms/poc`, bin `art-rooms-poc`) sends envelopes between agent sessions and lists known identities. It is a throwaway proof of concept: `send envelope` accepts the envelope parts (`to`, `from`, `content`, optional `report-to`, optional `room` defaulting to `main`) and model params (`model`, optional variant/effort), returns an identity object for the receiver, and creates a session for the receiver when it does not exist. `list identities` shows what the tool knows in a room. Identities are scoped to a room: the same name in different rooms is a different identity.

The envelope contract is owned by `$WORKSPACE/.agents/skills/envelopes/SKILL.md`: the tool transports envelopes and never re-implements their semantics or parses their content.

## Opencode First

Opencode is the only supported agent manager (tool installation) and agent server (session backend) for the PoC. This scoping applies to the PoC only — the product direction is MCP with runtime adapters (see the product ADRs in `art-rooms/knowledge/adr/`). The tool contract stays manager-neutral:

- envelope parts and model params are plain values;
- backend-specific types (session ids, provider/model ids) stay inside the identity object and the adapter;
- other managers can be added later without changing the envelope contract.

## Use Cases

- **Send to an existing identity** — resolve the session in the addressed room and deliver the envelope.
- **Send to a new identity** — create the session in the addressed room with the requested model params and deliver the envelope.
- **List identities in a room** — show what the tool knows in that room so envelopes can be addressed unambiguously.
- **Propagate instructions** — the envelope content carries the propagating instructions; the tool does not add them.
- **Reply via report-to** — the recipient sends its reply back to the identity named in `report-to`.

## Audience

- **Agents** calling the tool.
- **Contributors** extending the CLI or adding agent-manager adapters.

## Service Boundaries

| Service         | Owner                                 | Consumed for                                                             |
| --------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| Opencode server | External agent manager                | Creating sessions, listing sessions, delivering messages.                |
| Envelopes skill | `$WORKSPACE/.agents/skills/envelopes` | Envelope contract and identity semantics — not implemented in this tool. |

## Where to Start

- [index.md](index.md) — the documents table.
- [overview.md](overview.md) — this file.
- [adr/opencode.md](adr/opencode.md) and [adr/cli.md](adr/cli.md) — the two foundational decisions.
- [design/cli.md](design/cli.md), [design/opencode.md](design/opencode.md), [design/errors.md](design/errors.md) — the command surface, the opencode client, and the error contract.
