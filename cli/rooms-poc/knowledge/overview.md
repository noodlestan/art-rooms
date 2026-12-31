# Overview: Art Rooms PoC

**Purpose:** Orient users and contributors to the Art Rooms PoC package.

## What

The Rooms PoC (`@art-rooms/poc`, bin `art-rooms-poc`) sends envelopes between agent sessions and lists known identities. It is a throwaway proof of concept run as a long-running process: agents reach it through two CLI commands, it derives identities when sessions are created or discovered at attach and holds them in memory (lost on restart, no database), and restarting it forgets the registry. `send envelope` accepts the envelope parts (`to`, `from`, `content`, optional `report-to`) and model params (`model`, optional variant), returns an identity object for the receiver, and creates a session for the receiver when it does not exist. `list identities` answers "who can I talk to from here". Rooms are internal to its model (single constant room), not a CLI parameter.

The envelope contract is owned by `$WORKSPACE/.agents/skills/envelopes/SKILL.md`: the tool transports envelopes and never re-implements their semantics or parses their content. The CLI composes the outer `<envelope>` element from the `to`/`from`/`report-to` parts around `--content`.

## Opencode First

Opencode is the only supported agent manager (tool installation) and agent server (session backend) for the PoC. This scoping applies to the PoC only — the product direction is MCP with runtime adapters (see the product ADRs in `art-rooms/knowledge/adr/`). The tool contract stays manager-neutral:

- envelope parts and model params are plain values;
- backend-specific types (session ids, provider/model ids) stay inside the identity object and the adapter;
- other managers can be added later without changing the envelope contract.

## Use Cases

- **Send to an existing identity** — look it up in the process registry and deliver the envelope.
- **Send to a new identity** — create the session with the requested model params, register it, and deliver the envelope.
- **List known identities** — show the process registry so agents can ask who they can talk to from here.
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
