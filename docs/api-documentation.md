# AlertLab API — Phase 4

Development base URL: `http://localhost:5000/api`. Responses use JSON.

## GET /health

Checks that the API process can respond. No request body, parameters or authentication are required. This is not a MongoDB connectivity or readiness check.

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/health
```

**200 OK**

```json
{
  "success": true,
  "message": "AlertLab API is running",
  "data": { "status": "healthy" }
}
```

## GET /ready

Use `GET /api/ready` to check database readiness. It takes no parameters, authentication or request body. Each request reads Mongoose connection state without issuing a database query. State updates can lag an outage.

**200 OK** when `readyState` is 1

```json
{
  "success": true,
  "message": "Application is ready",
  "data": { "database": "connected" }
}
```

**503 Service Unavailable** for every other state, including startup without a configured database in development

```json
{
  "success": false,
  "message": "Database unavailable",
  "data": { "database": "disconnected" }
}
```

The readiness failure includes database state. General API errors use the envelope below.

## Engineers

All five routes require a connected database. Use JSON for writes. Success responses contain `success: true`, a message and `data`. IDs are 24 hexadecimal characters.

- `POST /engineers` returns 201 with the saved engineer in `data`.
- `GET /engineers/:id` returns 200 with the engineer.
- `PATCH /engineers/:id` returns 200 with the updated engineer. Send at least one writable field. Omitted fields retain their values unless continuous coverage clears the shift.
- `DELETE /engineers/:id` returns 200 with `data` containing only `_id`. Any referencing policy, including an inactive one, blocks deletion.
- `GET /engineers` returns 200 with `data.engineers` and `data.pagination`.

Example POST body for an overnight shift

```json
{
  "name": "Sam Lee",
  "email": "Sam@Example.com",
  "role": "Cloud Engineer",
  "shiftStart": "22:00",
  "shiftEnd": "06:00"
}
```

Provide a name of 2–80 characters after trimming, a valid email (trimmed and lowercased) and an exact role from `DevOps Engineer`, `Site Reliability Engineer`, `Cloud Engineer`, `Backend Engineer` or `Engineering Manager`. Availability defaults to `available` and accepts `unavailable` and `on_leave` as well.

`is24x7` defaults to false. Scheduled coverage requires two distinct Asia/Kolkata times in 24-hour `HH:mm` format. A patch of `{ "is24x7": true }` removes both times. Supplied times must still be well formed. To switch back, send false and both boundaries together. Unknown fields, database operators and internal fields such as `_id` are rejected.

List requests accept one value each for `search` (literal case-insensitive substring of name or email, up to 100 characters), exact `role` and `availability`, and positive decimal integers `page` (default 1) and `limit` (default 10, maximum 100). The offset must be a safe integer. Results sort by descending `createdAt`, then descending `_id`. Pages beyond the last keep the requested page number.

Example response to `GET /api/engineers?search=Sam&availability=available&page=2&limit=5` with one match

```json
{
  "success": true,
  "message": "Engineers retrieved",
  "data": {
    "engineers": [],
    "pagination": { "page": 2, "limit": 5, "total": 1, "totalPages": 1 }
  }
}
```

Invalid input returns 400. A missing engineer returns 404. A duplicate normalized email or a blocked deletion returns 409. Database unavailability returns 503 with `{ "success": false, "message": "Database unavailable" }`.

## Policies

Use JSON and a connected database. Success responses use `{ success: true, message, data }`. Policy and engineer IDs are 24 hexadecimal characters.

| Method and path        | Status | Contents of `data`                                    |
| ---------------------- | ------ | ----------------------------------------------------- |
| `POST /policies`       | 201    | Created policy                                        |
| `GET /policies`        | 200    | `policies` array and `pagination`                     |
| `GET /policies/:id`    | 200    | Policy with engineer display details                  |
| `PATCH /policies/:id`  | 200    | Updated policy                                        |
| `DELETE /policies/:id` | 200    | Deleted policy's `_id` only, message `Policy deleted` |

Example POST body (replace both IDs with existing engineer IDs):

```json
{
  "name": "Payment Service Critical Response",
  "serviceName": "Payment Gateway",
  "severity": "critical",
  "targetMinutes": 10,
  "isActive": true,
  "escalationLevels": [
    { "engineerId": "abcdef123456789012345678", "timeoutMinutes": 5, "channel": "slack" },
    { "engineerId": "123456789012345678abcdef", "timeoutMinutes": 3, "channel": "phone" }
  ]
}
```

- Trimmed `name` is 3–100 characters and `serviceName` is 1–100. Severity is `critical`, `high`, `medium` or `low`. The target is an integer from 1 to 1440 minutes. Only `isActive` is optional on creation; it is a JSON boolean defaulting to true.
- Submit 1–10 ordered levels, each with a distinct existing engineer, an integer timeout of 1–120 minutes and channel `email`, `slack`, `phone` or `sms`. ID casing does not create a different engineer. Off-shift, unavailable and on-leave engineers are valid. Total timeouts may exceed the target.
- PATCH accepts one or more of the same fields, e.g. `{ "isActive": false }`. Omitted values are retained. To reorder or remove assignments, send the entire replacement array. Only a replacement rechecks engineer existence. Unknown, internal and nested extra fields are rejected.

Example list request: `GET /api/policies?search=gateway&severity=critical&isActive=false&page=1&limit=10`. Supply each parameter at most once. Search is a literal, case-insensitive substring of name or service name (maximum 100 characters, no NUL). Severity is exact; `isActive` accepts only lowercase `true` or `false`. Page and limit are positive decimal integers, default 1 and 10, maximum limit 100, safe integer offset. Order is descending `createdAt`, then descending `_id`. No matches return 200:

```json
{
  "success": true,
  "message": "Policies retrieved",
  "data": { "policies": [], "pagination": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 } }
}
```

Both GET endpoints retain each level's `engineerId` and add a read-only `engineer` containing `_id`, `name`, `role` and `availability`, or `null` if missing. Omit this display object from writes. Deleting a policy never deletes engineers or simulations. Active and inactive policies block engineer deletion until the last reference is removed. Snapshots remain independent. See [concurrency limitations](./architecture.md#policy-requests).

Failures use `{ "success": false, "message": "..." }`:

- **400** `Invalid policy request` for invalid fields, query parameters or IDs; `One or more referenced engineers do not exist` for unresolved assignments.
- **404** `Policy not found` for a valid but absent policy ID.
- **409** `Engineer is referenced by a policy` on blocked engineer deletion, or `Policy changed; reload and retry` on a detected save version conflict.
- **503** `Database unavailable` for a disconnected database or connectivity failure. **500** `Internal server error` for unexpected failures.

## Errors

An unmatched route returns **404 Not Found**:

```json
{ "success": false, "message": "Route not found" }
```

The JSON parser runs before routing. Malformed JSON with `Content-Type: application/json` returns **400** (`Malformed JSON`). Oversized JSON returns **413** (`Request body too large`). Unsupported JSON encodings return **415** (`Unsupported media type`). Unexpected errors return **500** (`Internal server error`). All use the same error envelope without stack traces.
