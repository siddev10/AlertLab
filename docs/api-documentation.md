# AlertLab API — Phase 3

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

## Errors

An unmatched route returns **404 Not Found**:

```json
{ "success": false, "message": "Route not found" }
```

The JSON parser runs before routing. Malformed JSON with `Content-Type: application/json` returns **400** (`Malformed JSON`). Oversized JSON returns **413** (`Request body too large`). Unsupported JSON encodings return **415** (`Unsupported media type`). Unexpected errors return **500** (`Internal server error`). All use the same error envelope without stack traces.
