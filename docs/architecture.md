# Architecture — Phase 3

```mermaid
flowchart LR
  User[Browser] -->|loads React app| Vite[Vite dev server :5173]
  User -->|GET /api/health via Axios| HTTP[Node listener :5000]
  HTTP --> App[Express app]
  Test[Vitest + Supertest] -->|imports app| App
  App --> Stack[Helmet, CORS, Morgan, JSON parser]
  Stack --> Health[Health router]
  Stack --> Ready[Readiness router]
  Ready --> State[Mongoose connection state]
  Ready --> JSON
  Stack --> Engineers[Engineer router]
  Engineers --> Guard[Zod validation and connection check]
  Guard --> Controller[Engineer controller]
  Controller --> Service[Engineer service]
  Service --> Models[Engineer and Policy models]
  Controller --> JSON
  Stack --> Errors[Not found and error handlers]
  Health --> JSON[JSON response]
  Errors --> JSON
```

## Boundaries

- **Client:** React Router maps the root URL to the initialization page. A shared Axios client owns the API base URL and five-second timeout. The page cancels obsolete requests and checks the response contract before displaying success. Retry starts another request; there is no polling.
- **UI:** Tailwind's Vite plugin compiles CSS theme tokens. The `@` alias points at client source so future shadcn/ui-compatible primitives can live in `components/ui` without leaking page-specific logic.
- **Server:** Zod validates runtime settings. Express middleware applies security headers, an allowed browser origin, metadata-only logging and a 100 KB JSON limit. Errors have a public JSON shape independent of exception details.
- **Lifecycle** is owned by `server.js`. Importing the app or models opens no sockets. Process health remains independent of MongoDB.
- **Build:** npm workspaces share dependencies through a single root lockfile. Vite produces a static bundle; the API runs as a separate Node process.

## MongoDB lifecycle

Zod trims the URI and treats whitespace as absent. Tests skip dotenv. Missing production configuration stops startup. Development can start without a URI. When configured, the server awaits the shared Mongoose connection attempt with a five-second server selection timeout. An open connection is reused. Logs omit driver errors and connection details.

SIGINT and SIGTERM share one shutdown operation. A signal during startup prevents listening. Once listening, the server stops accepting connections, allows up to ten seconds for requests to finish and then closes remaining HTTP connections before disconnecting MongoDB. Connection and listener failures trigger cleanup and a nonzero exit status.

## Engineer requests

The router parses inputs into `res.locals` before checking readiness. Express 5 forwards rejected controller promises to the error handler. Controllers format HTTP responses. The service constructs database filters from validated values, runs the page and count queries concurrently and checks the merged schedule before saving a patch. Separate reads can reflect different concurrent writes. Email conflicts rely on MongoDB returning 11000, so ensure the unique index has finished building.

Deletion checks every policy for `escalationLevels.engineerId` before deleting one engineer. A policy writer can still add a reference between those operations. Future policy writes must coordinate with deletion to close this race. Engineer edits and deletions leave embedded simulation snapshots intact.

Connection state can lag an outage. The guard rejects a known disconnect immediately and the error handler maps driver network and server selection failures to 503. Reverting the Phase 3 code requires no schema migration and leaves persisted changes in place.

## Document contracts

All three models have timestamps.

- **Engineer** trims names and normalizes email to lowercase. A unique email index applies only to engineers. Roles are `DevOps Engineer`, `Site Reliability Engineer`, `Cloud Engineer`, `Backend Engineer` and `Engineering Manager`. Availability defaults to `available` and also accepts `unavailable` and `on_leave`. Coverage defaults to `is24x7: false`. Scheduled engineers must supply distinct `shiftStart` and `shiftEnd` values in `HH:mm` format in Asia/Kolkata. Shifts may cross midnight. Explicitly setting `is24x7: true` allows both times to be omitted.
- **Policy** defaults to active. Severity is `low`, `medium`, `high` or `critical`. The target is 1–1440 whole minutes. Position in `escalationLevels` determines escalation order. Each of 1–10 levels references a different engineer through `engineerId`, waits 1–120 whole minutes and uses `email`, `sms`, `phone` or `slack`. Future CRUD services must verify referenced engineers exist and protect referenced records from deletion. An ObjectId alone cannot guarantee existence.
- **Simulation** references the source policy through `policyId` and embeds its configuration and ordered levels in `policySnapshot`. Each policy engineer has one entry in `responderSnapshot` with identity, availability and shift settings, plus one scenario entry. Capture copies when recording a run and read history from them without populating current records. The schema stores timeline events, risks and recommendations. It performs no escalation calculations.

Scenario responses use `acknowledge` with a finite non-negative delay in minutes or `no_response` without a delay. A `compliant` or `breached` outcome requires finite non-negative acknowledgement minutes, including zero. An `unacknowledged` outcome requires null.
