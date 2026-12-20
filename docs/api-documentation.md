# AlertLab API — Phase 7A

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

## GET /dashboard/summary

`GET /api/dashboard/summary` takes no parameters. **200** returns global aggregates, not a page. Example for an empty database:

```json
{
  "success": true,
  "message": "Dashboard summary retrieved",
  "data": {
    "engineers": { "total": 0, "available": 0 },
    "policies": { "total": 0, "active": 0 },
    "simulations": {
      "total": 0,
      "compliant": 0,
      "breached": 0,
      "unacknowledged": 0,
      "averageAcknowledgementMinutes": null,
      "risk": { "critical": 0, "high": 0, "medium": 0, "low": 0, "none": 0, "notAnalyzed": 0 }
    }
  }
}
```

Available means `availability: "available"`, not shift eligibility. Active means `isActive: true`. Compute compliance as 100 × compliant / total including unacknowledged runs; no runs means no rate. The average includes numeric zero, excludes null and is null if no one acknowledged. Counts are per run, not per finding. Each versioned report counts toward its highest severity or `none` for no findings. Exclude `notAnalyzed` from the risk denominator. Use `GET /api/simulations?limit=10` separately for recent runs.

**503** `Database unavailable` for disconnection or driver connectivity failures; **500** `Internal server error` for unexpected failures. Both use the standard failure envelope.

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

## Simulations

Requires MongoDB. These routes create and read reports; there are no edit or delete routes. See the [engine walkthrough](./simulation-engine.md) for the timing rules.

### POST /simulations/run

Send JSON with exactly these fields. Replace the IDs with those of your own test policy and engineers. The full examples adapt the Phase 5 fixture to version 1. The risk excerpt and history row below come from the Phase 6 disposable check.

```json
{
  "incidentName": "Payments [API]",
  "incidentTime": "2026-12-20T23:58:00+05:30",
  "policyId": "6b27862404b1d8e8d53ce279",
  "scenario": [
    {
      "engineer": "6b27862404b1d8e8d53ce277",
      "response": "no_response"
    },
    {
      "engineer": "6b27862404b1d8e8d53ce278",
      "response": "acknowledge",
      "delayMinutes": 3
    }
  ]
}
```

- `incidentName`: 1–150 characters after trimming. `incidentTime`: ISO 8601 date and time with `Z` or an explicit offset such as `+05:30`. Dates are stored as instants with millisecond precision and returned in UTC.
- `policyId` and each `engineer`: 24 hexadecimal characters. Supply one entry per assigned engineer, including anyone unavailable or never reached. Order is irrelevant; case variants of an ID are duplicates.
- `response`: either `no_response` with no delay field, or `acknowledge` with a JSON integer `delayMinutes` from 0 through 1440. A delay beyond the level timeout is valid but ignored after timeout. Additional fields at either depth are rejected. Policy and engineer settings come only from the database.

**201** after persistence. Each engineer event has a one-based level, name and configured channel from the snapshots. A channel on a skipped event does not mean a notification was sent. Summary counts refer to evaluated levels. `targetDeltaMinutes` is target minus acknowledgement: positive is remaining time, negative is overrun, zero is exactly on target. On exhaustion it, `acknowledgingEngineer` and `acknowledgementMinutes` are null; `elapsedMinutes` is still the full simulated duration.

```json
{
  "success": true,
  "message": "Simulation created",
  "data": {
    "incidentName": "Payments [API]",
    "incidentTime": "2026-12-20T18:28:00.000Z",
    "policyId": "6b27862404b1d8e8d53ce279",
    "policySnapshot": {
      "name": "Payments",
      "serviceName": "Gateway",
      "severity": "critical",
      "targetMinutes": 10,
      "isActive": true,
      "escalationLevels": [
        {
          "engineerId": "6b27862404b1d8e8d53ce277",
          "timeoutMinutes": 5,
          "channel": "sms"
        },
        {
          "engineerId": "6b27862404b1d8e8d53ce278",
          "timeoutMinutes": 5,
          "channel": "sms"
        }
      ]
    },
    "responderSnapshot": [
      {
        "name": "Sam",
        "email": "sam@example.org",
        "role": "Cloud Engineer",
        "availability": "available",
        "is24x7": false,
        "shiftStart": "22:00",
        "shiftEnd": "06:00",
        "engineer": "6b27862404b1d8e8d53ce277"
      },
      {
        "name": "Lee",
        "email": "lee@example.org",
        "role": "Cloud Engineer",
        "availability": "available",
        "is24x7": false,
        "shiftStart": "22:00",
        "shiftEnd": "06:00",
        "engineer": "6b27862404b1d8e8d53ce278"
      }
    ],
    "scenario": [
      {
        "engineer": "6b27862404b1d8e8d53ce277",
        "response": "no_response"
      },
      {
        "engineer": "6b27862404b1d8e8d53ce278",
        "response": "acknowledge",
        "delayMinutes": 3
      }
    ],
    "timeline": [
      {
        "type": "incident_triggered",
        "timestamp": "2026-12-20T18:28:00.000Z",
        "elapsedMinutes": 0,
        "description": "Incident triggered."
      },
      {
        "type": "notified",
        "timestamp": "2026-12-20T18:28:00.000Z",
        "elapsedMinutes": 0,
        "engineer": "6b27862404b1d8e8d53ce277",
        "description": "Notified Sam via sms.",
        "engineerName": "Sam",
        "level": 1,
        "channel": "sms"
      },
      {
        "type": "timeout",
        "timestamp": "2026-12-20T18:33:00.000Z",
        "elapsedMinutes": 5,
        "engineer": "6b27862404b1d8e8d53ce277",
        "description": "No acknowledgement from Sam within 5 min.",
        "engineerName": "Sam",
        "level": 1,
        "channel": "sms"
      },
      {
        "type": "notified",
        "timestamp": "2026-12-20T18:33:00.000Z",
        "elapsedMinutes": 5,
        "engineer": "6b27862404b1d8e8d53ce278",
        "description": "Notified Lee via sms.",
        "engineerName": "Lee",
        "level": 2,
        "channel": "sms"
      },
      {
        "type": "acknowledged",
        "timestamp": "2026-12-20T18:36:00.000Z",
        "elapsedMinutes": 8,
        "engineer": "6b27862404b1d8e8d53ce278",
        "description": "Lee acknowledged the incident.",
        "engineerName": "Lee",
        "level": 2,
        "channel": "sms"
      },
      {
        "type": "outcome",
        "timestamp": "2026-12-20T18:36:00.000Z",
        "elapsedMinutes": 8,
        "description": "Acknowledged within the target."
      }
    ],
    "riskAnalysisVersion": 1,
    "risks": [
      {
        "code": "PRIMARY_TIMEOUT",
        "severity": "medium",
        "message": "The primary responder timed out after 5 minutes."
      }
    ],
    "recommendations": ["Review primary response coverage and the first timeout."],
    "outcome": "compliant",
    "acknowledgementMinutes": 8,
    "_id": "6b27862404b1d8e8d53ce27a",
    "createdAt": "2026-12-20T07:39:16.771Z",
    "updatedAt": "2026-12-20T07:39:16.771Z",
    "__v": 0,
    "summary": {
      "riskAnalysisAvailable": true,
      "overallRisk": "medium",
      "riskCount": 1,
      "riskBreakdown": { "critical": 0, "high": 0, "medium": 1, "low": 0 },
      "_id": "6b27862404b1d8e8d53ce27a",
      "createdAt": "2026-12-20T07:39:16.771Z",
      "incidentName": "Payments [API]",
      "incidentTime": "2026-12-20T18:28:00.000Z",
      "policyId": "6b27862404b1d8e8d53ce279",
      "policyName": "Payments",
      "serviceName": "Gateway",
      "severity": "critical",
      "targetMinutes": 10,
      "outcome": "compliant",
      "acknowledgementMinutes": 8,
      "elapsedMinutes": 8,
      "acknowledgingEngineer": {
        "engineer": "6b27862404b1d8e8d53ce278",
        "name": "Lee"
      },
      "engineersNotified": 2,
      "engineersSkipped": 0,
      "timeouts": 1,
      "levelsEvaluated": 2,
      "targetDeltaMinutes": 2
    }
  }
}
```

#### Risk fields

All analysis fields are server-generated. Sending them on creation returns 400. Version 1 stores ordered findings and unique recommendation strings. See the [rule table](./risk-analysis.md) for codes and severities. The summary counts findings by severity and reports the highest severity separately from policy severity.

Captured fields from scenario B, an immediate acknowledgement with no findings, appear below. For unversioned records the version is absent, stored arrays are preserved, availability is false and all three aggregates are null.

```json
{
  "riskAnalysisVersion": 1,
  "risks": [],
  "recommendations": [],
  "summary": {
    "riskAnalysisAvailable": true,
    "overallRisk": "none",
    "riskCount": 0,
    "riskBreakdown": { "critical": 0, "high": 0, "medium": 0, "low": 0 }
  }
}
```

### GET /simulations/:id

Supply a 24-hex report ID. **200** with `success: true`, message `Simulation retrieved` and the same complete `data` as above. No current policy or engineer is required.

### GET /simulations

Example: `GET /api/simulations?policyId=6b27862404b1d8e8d53ce279&outcome=compliant&search=%5Bapi%5D&limit=1`.

Optional single-value parameters: `outcome` (compliant, breached or unacknowledged), `policyId` (24 hex), `search` (literal case-insensitive incident-name substring, at most 100 characters, no NUL), `page` and `limit` (positive decimal integers, defaults 1 and 10, limit at most 100, safe integer offset). Filters combine with AND. Newest creation first, then descending ID. **200** with compact rows; no matches means an empty array and zero total pages.

```json
{
  "success": true,
  "message": "Simulations retrieved",
  "data": {
    "simulations": [
      {
        "_id": "6b27862404b1d8e8d53ce27a",
        "createdAt": "2026-12-20T07:39:16.771Z",
        "incidentName": "Payments [API]",
        "incidentTime": "2026-12-20T18:28:00.000Z",
        "policyId": "6b27862404b1d8e8d53ce279",
        "policyName": "Payments",
        "serviceName": "Gateway",
        "severity": "critical",
        "targetMinutes": 10,
        "outcome": "compliant",
        "acknowledgementMinutes": 8,
        "riskAnalysisAvailable": true,
        "overallRisk": "medium",
        "riskCount": 1
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 1,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

History omits the version, arrays and breakdown. A legacy row has false availability and null risk and count. This is the captured row for scenario A.

```json
{
  "_id": "6b2793c18ff714ae52cf8937",
  "createdAt": "2026-12-20T08:37:21.580Z",
  "incidentName": "A",
  "incidentTime": "2026-12-20T18:28:00.000Z",
  "policyId": "6b2793c18ff714ae52cf8936",
  "policyName": "Payments",
  "serviceName": "API",
  "severity": "critical",
  "targetMinutes": 10,
  "outcome": "compliant",
  "acknowledgementMinutes": 8,
  "riskAnalysisAvailable": true,
  "overallRisk": "medium",
  "riskCount": 1
}
```

### Simulation errors

Failures use `{ "success": false, "message": "..." }`. Request validation precedes the database readiness check.

- **400** `Invalid simulation request` or `Scenario must match policy engineers`.
- **404** `Policy not found` or `Simulation not found`.
- **409** `Policy is inactive` or `Incomplete policy configuration` (including dangling assignments).
- **503** `Database unavailable`; **500** `Internal server error` for unexpected failures. A failed write does not return a report.

## Errors

An unmatched route returns **404 Not Found**:

```json
{ "success": false, "message": "Route not found" }
```

The JSON parser runs before routing. Malformed JSON with `Content-Type: application/json` returns **400** (`Malformed JSON`). Oversized JSON returns **413** (`Request body too large`). Unsupported JSON encodings return **415** (`Unsupported media type`). Unexpected errors return **500** (`Internal server error`). All use the same error envelope without stack traces.
