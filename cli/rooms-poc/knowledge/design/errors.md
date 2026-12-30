# Design: Errors

**Purpose:** Define the tool result contract and the error taxonomy returned to agents.

## Result Contract

```json
{
  "ok": true,
  "identity": { "identity": "...", "agent": "opencode", "sessionId": "ses_...", "created": true }
}
```

```json
{
  "ok": false,
  "error": { "code": "UNKNOWN_IDENTITY", "message": "No session matches identity 'worker-9'." }
}
```

- Always exactly one object on stdout with `--json`.
- Never claim delivery unless the server accepted the message.

## Error Codes

| Code                   | Cause                                                                       | Result                                                |
| ---------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------- |
| `UNKNOWN_IDENTITY`     | A reference names an identity that cannot be resolved in the addressed room | Error; no session created                             |
| `INVALID_MODEL`        | The backend rejects the model, variant, or effort                           | Error; session creation not attempted, or rolled back |
| `INVALID_PARAMS`       | Missing or invalid CLI parameters                                           | Error; includes a usage hint                          |
| `SESSION_START_FAILED` | Session creation failed                                                     | Error; includes the backend message                   |
| `DELIVERY_FAILED`      | The session exists but the message was not delivered                        | Error; includes the session id                        |
| `SERVER_ERROR`         | Non-2xx response, unreachable server, or malformed response                 | Error; includes the HTTP status when available        |

## Rules

- Exit code `0` on success, non-zero on error; the code carries the detail. Distinct exit codes per error are a later idea (see `_roadmap/index.md`).
- No retries in the MVP.
- Rollback of a session created for a failed delivery is best-effort (delete endpoint to confirm).
