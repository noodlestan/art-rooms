# Design: Errors

**Purpose:** Define the tool result contract and the error taxonomy returned to agents.

## Result Contract

```json
{
  "ok": true,
  "identity": {
    "identity": "...",
    "room": "main",
    "agent": "...",
    "model": "provider/model",
    "sessionId": "ses_...",
    "created": true
  }
}
```

```json
{
  "ok": false,
  "error": { "code": "UNKNOWN_IDENTITY", "message": "No session matches identity 'worker-9'." }
}
```

- Always exactly one object on stdout with `--json` (`{ok, identity}` for `send envelope`, `{ok, identities}` for `list identities`, `{ok:false, error}` on failure).
- Never claim delivery unless the server accepted the message.

## Error Codes

| Code                   | Cause                                                                                                                                    | Result                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `UNKNOWN_IDENTITY`     | Identity reference is ambiguous, or names a session that no longer resolves (absence on `send envelope` is create-on-miss, not an error) | Error; no session created                                |
| `INVALID_MODEL`        | The requested model is unavailable (validation or execution `provider.no-route`)                                                         | Error; session creation not attempted, or rolled back    |
| `INVALID_PARAMS`       | Missing or invalid CLI parameters                                                                                                        | Error; includes a usage hint                             |
| `SESSION_START_FAILED` | Session creation failed                                                                                                                  | Error; includes the backend message                      |
| `DELIVERY_FAILED`      | The prompt was rejected, execution failed, or delivery confirmation timed out                                                            | Error; includes the session id                           |
| `SERVER_ERROR`         | No service discovered, version mismatch, unreachable server, or malformed response                                                       | Error; includes expected/observed versions when relevant |

## Rules

- Exit code `0` on success, non-zero on error; the code carries the detail. Distinct exit codes per error are a later idea (see `_roadmap/index.md`).
- No retries in the MVP.
- Rollback of a session created for a failed delivery is best-effort (delete endpoint to confirm).
