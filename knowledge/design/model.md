# Design: Model

**Purpose:** Define the Art Rooms model — room, identity and envelope — with definitions, attributes, relationships and rules.

## Room

An isolated scope owned by the messaging service. Parallel rooms exist independently in the same system; nothing leaks between them by default.

**Attributes:**

- `id` — slug, unique within the service. Human-readable (example: `main`).
- `createdAt` — when the room came into existence.

**Rules:**

- R1. Rooms are created implicitly on first use (first addressing or listing naming the room). Explicit room management operations are an interface concern, deferred.
- R2. The default room is `main`, applied when an operation names no room.
- R3. Rooms are independent: identities, sessions, envelopes and delivery state never cross rooms unless an operation explicitly addresses another room (R9).

## Identity

A logical agent within exactly one room, independent of any execution session.

**Attributes:**

- `name` — unique within its room only; the same name in another room is a different identity.
- `room` — reference to its room (exactly one).
- `agentMode` — reference to its behavioural definition.
- `session` — reference to the associated execution session; replaceable when the session is recreated or terminated. Runtime session ids stay inside adapters.
- `deliveryState` — `active` or `paused`, per identity in its room.

**Relationships:**

- Belongs to exactly one room.
- References exactly one agent mode.
- Is associated with at most one current execution session at a time.

## Envelope

A self-contained message from one identity to another, transported by the service. Envelope semantics belong to the envelopes skill; the model carries its addressing fields.

**Attributes:**

- `from` — sender identity (room-qualified by its room).
- `to` — recipient identity.
- `report-to` — reply destination identity; defaults to `from`.
- `content` — opaque, self-contained payload.
- `room` — addressing scope: the room in which `to` resolves. Defaults to the sender's room.

**Rules:**

- R4. `list identities` is always scoped to one room.
- R5. Identities resolve within the addressed room; an unknown name in that room does not fall back to another room.
- R6. A session belongs to exactly one room (through its identity).
- R7. Delivery state is per identity in its room: pausing one room's identity does not pause the same name in another room.
- R8. Events and listings are room-scoped; clients filter by room.
- R9. Cross-room addressing is explicit: the sender names the target room (for coordination), and `list rooms` makes rooms discoverable. Cross-room sends never happen implicitly.
- R10. The same agent mode can back identities in different rooms independently.

## Relationships Summary

```text
Room 1──* Identity *──0..1 Session (runtime-owned, via adapter)
Identity *──1 AgentMode
Envelope ── from Identity, to Identity, report-to Identity (resolved in Envelope.room)
```

**Persistence:** The service persists rooms, identities and sent envelopes in a database. The PoC process holds them in memory only — a restart forgets them.
