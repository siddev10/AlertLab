# Architecture — Phase 7C

```mermaid
flowchart LR
  User[Browser] -->|loads React app| Vite[Vite dev server :5173]
  User -->|Axios requests| HTTP[Node listener :5000]
  HTTP --> App[Express app]
  Test[Vitest + Supertest] -->|imports app| App
  App --> Stack[Helmet, CORS, Morgan, JSON parser]
  Stack --> Health[Health router]
  Stack --> Ready[Readiness router]
  Ready --> State[Mongoose connection state]
  Ready --> JSON
  Stack --> Engineers[Engineer router]
  Engineers --> Guard[Zod validation and connection check]
  Stack --> Policies[Policy router]
  Policies --> Guard
  Stack --> Simulations[Simulation router]
  Simulations --> Guard
  Stack --> Dashboard[Dashboard summary router]
  Dashboard --> Guard
  Guard --> Controller[Resource controller]
  Controller --> Service[Resource service]
  Service --> Models[Engineer, Policy and Simulation models]
  Service --> Engine[Pure simulation engine]
  Engine --> Shifts[Asia/Kolkata shift checks]
  Controller --> JSON
  Stack --> Errors[Not found and error handlers]
  Health --> JSON[JSON response]
  Errors --> JSON
```

## Boundaries

- **Client:** React Router keeps one shell around the overview, configuration, simulations, history, reports and 404. The shell checks process health and database readiness independently. Database status is unknown when health fails. The dashboard loads the global summary and one ten-row simulation page concurrently. Each request uses the shared Axios base URL and five-second timeout. Refresh and retry cancel obsolete work but retain previously loaded sections. Failures mark affected retained data as stale. The IST timestamp records completion of the last successful dashboard refresh, not the time the button was clicked. There is no polling.
- **UI:** Tailwind's Vite plugin compiles CSS theme tokens. The `@` alias points at client source so future shadcn/ui-compatible primitives can live in `components/ui` without leaking page-specific logic.
- **Server:** Zod validates runtime settings. Express middleware applies security headers, an allowed browser origin, metadata-only logging and a 100 KB JSON limit. Errors have a public JSON shape independent of exception details.
- **Lifecycle** is owned by `server.js`. Importing the app or models opens no sockets. Process health remains independent of MongoDB.
- **Build:** npm workspaces share dependencies through a single root lockfile. Vite produces a static bundle; the API runs as a separate Node process.

## Management pages

[React Router routes](../client/src/App.jsx) share the existing sidebar, connectivity checks and a toast provider. The data router enables in-app navigation guards for unsaved changes. The dashboard fetches fresh aggregates when remounted; no client-maintained global counts or persistent draft store are involved.

[Directory](../client/src/components/ui/Directory.jsx) shares filters, pagination, responsive rows, confirmed mutations and deletion prompts. Its results component also powers the responder picker. [useDirectory](../client/src/hooks/useDirectory.js) debounces search for 300 ms, resets pages on filter changes, clamps out-of-range pages against server totals and uses the existing abortable resource hook. [Management requests](../client/src/api/management.js) use the shared Axios instance, unwrap success envelopes and map failures to safe messages.

Native modal dialogs provide focus containment, background isolation, Escape handling and focus return. Portals let the picker open the same [engineer drawer](../client/src/components/engineers/EngineerDrawer.jsx) without nesting HTML forms. Editing uses the full engineer row and sends only changed writable fields. Enabling 24×7 omits both shift times; the server clears them.

The [policy editor](../client/src/pages/PolicyEditorPage.jsx) fetches a policy by ID and resolves up to ten attached responders in parallel for shift details omitted from the projection. Missing references require replacement or removal. Drafts retain the selected people independently of picker results. Stable keys follow assignments through reordering. Writes replace the ordered array with only `engineerId`, `channel` and numeric `timeoutMinutes`.

[Policy validation and summary](../client/src/utils/policy.js) separate blocking field errors from advisory hints. Only one level, waiting beyond target, an unavailable primary, no available selection and multiple unavailable selections are hints. The sum of configured timeouts is not an acknowledgement prediction. Simulation alone evaluates shifts and actual elapsed time; the server risk engine is unchanged.

## Simulation interface

The [configuration page](../client/src/pages/SimulationPage.jsx) requests active policies by page and shares the policy editor's full detail loader. A selected ID is independent of search results. The [draft helpers](../client/src/utils/simulation.js) read IST calendar parts, submit an explicit `+05:30` offset and serialize one response per current assignment. Presets change only form state. No eligibility, outcome or risk calculations run in the client.

[Simulation requests](../client/src/api/simulations.js) use the same Axios instance. A pending submission blocks duplicate clicks. Only a 201 response with a saved ID opens the [report](../client/src/pages/ReportPage.jsx), which fetches the saved record by URL. The scale uses the larger of target and actual time (elapsed if unacknowledged). Timeline rows follow array order, even when timestamps tie. Findings and recommendations are separate lists. Neither the report nor its expandable snapshot requires live policy or engineer reads.

[History](../client/src/pages/HistoryPage.jsx) uses server-side filters, a 300 ms search debounce and page bounds from the response. Query parameters restore the directory on return. The policy picker lists current policies, including inactive ones; deleting a policy does not hide its reports. Run Again loads the original report by ID, compares the live configuration to the snapshot and matches responses by engineer ID. Removed assignments are discarded and new assignments require a choice. No rerun is posted automatically. A concurrent policy edit can still occur before submission; server validation and saved snapshots are authoritative.

## Dashboard reads

The [summary service](../server/src/services/dashboardService.js) uses one aggregation per collection. Conditional sums compute both counts in each inventory read. A simulation projection selects the highest stored severity (or a distinct unversioned category) before grouping, so findings do not multiply outcome counts. The average ignores nulls. This scans history on the server but returns a fixed-size result without loading documents into Node. The reads and recent history are not a transactional snapshot; concurrent writes can appear on different refreshes.

The client derives compliance from the global counts. The table retains newest-first creation order and the chart reverses that same page to plot oldest first. Times use Asia/Kolkata, not the browser timezone. Null acknowledgements break the actual series; no response is not zero elapsed time.

## MongoDB lifecycle

Zod trims the URI and treats whitespace as absent. Tests skip dotenv. Missing production configuration stops startup. Development can start without a URI. When configured, the server awaits the shared Mongoose connection attempt with a five-second server selection timeout. An open connection is reused. Logs omit driver errors and connection details.

SIGINT and SIGTERM share one shutdown operation. A signal during startup prevents listening. Once listening, the server stops accepting connections, allows up to ten seconds for requests to finish and then closes remaining HTTP connections before disconnecting MongoDB. Connection and listener failures trigger cleanup and a nonzero exit status.

## Engineer requests

The router parses inputs into `res.locals` before checking readiness. Express 5 forwards rejected controller promises to the error handler. Controllers format HTTP responses. The service constructs database filters from validated values, runs the page and count queries concurrently and checks the merged schedule before saving a patch. Separate reads can reflect different concurrent writes. Email conflicts rely on MongoDB returning 11000, so ensure the unique index has finished building.

Deletion checks every policy for `escalationLevels.engineerId` before deleting one engineer. Active and inactive references both block deletion. Historical snapshots do not.

Connection state can lag an outage. The shared guard rejects a known disconnect immediately and the error handler maps driver network and server selection failures to 503.

## Policy requests

The [policy router](../server/src/routes/policyRoutes.js) uses the same validation and readiness middleware as engineers. Strict Zod schemas reuse model constraints and normalize hexadecimal IDs before checking uniqueness. The [service](../server/src/services/policyService.js) checks the distinct IDs with one `Engineer.countDocuments` query using `$in` on creation or complete level replacement. Availability, shifts and total timeout do not determine whether a configuration can be saved. PATCH validates the merged writable fields, then sets only the submitted fields and saves through Mongoose.

List and detail reads use plain objects. A single projected lookup per nonempty page or detail request supplies current engineer display fields. A map keyed by ID enriches levels in their original order, leaving missing references visible. No display fields are written back. Deleting a policy issues one ID-scoped delete without cascading. Historical reports must use embedded snapshots, not a join to the current policy or engineers.

**Concurrency:** Reference checks and writes are separate operations, not foreign-key constraints. A policy assignment and engineer deletion can both pass their checks and leave a dangling ID. Preventing this requires coordinating both writers on shared state. Concurrent patches can overwrite the same field; Mongoose version conflicts reported during save return 409, not a guarantee of conflict detection. Page, count and display lookups can observe different writes.

## Simulation requests

The [simulation service](../server/src/services/simulationService.js) reads an active policy and all assigned engineers with one additional query. It validates the stored configuration, maps records by ID and captures every level, including unvisited backups. The [engine](./simulation-engine.md) consumes only plain snapshots, scenario entries and an explicit incident instant. The service waits for a successful insert before returning 201.

The [risk analyzer](./risk-analysis.md) consumes the completed simulation and shared timeline metrics before persistence. A single insert saves the snapshots, timeline, outcome, optional positive integer `riskAnalysisVersion` (1 for new runs), risks and recommendations. The schema has no version default. No migration or additional database call is required. History projects only the version and `risks.severity` for aggregation. Policy severity remains independent.

Detail reads use only the saved document. Summary counters and event display fields are derived from stored evidence, not current assignments. List reads project history columns and count matches concurrently. As with policy requests, separate reads can see different concurrent writes. No simulation update or deletion routes are exposed.

## Document contracts

All three models have timestamps.

- **Engineer** trims names and normalizes email to lowercase. A unique email index applies only to engineers. Roles are `DevOps Engineer`, `Site Reliability Engineer`, `Cloud Engineer`, `Backend Engineer` and `Engineering Manager`. Availability defaults to `available` and also accepts `unavailable` and `on_leave`. Coverage defaults to `is24x7: false`. Scheduled engineers must supply distinct `shiftStart` and `shiftEnd` values in `HH:mm` format in Asia/Kolkata. Shifts may cross midnight. Explicitly setting `is24x7: true` allows both times to be omitted.
- **Policy** defaults to active. Severity is `low`, `medium`, `high` or `critical`. The target is 1–1440 whole minutes. Position in `escalationLevels` determines escalation order. Each of 1–10 levels references a different engineer through `engineerId`, waits 1–120 whole minutes and uses `email`, `sms`, `phone` or `slack`.
- **Simulation** references the source policy through `policyId` and embeds its configuration and ordered levels in `policySnapshot`. Each policy engineer has one entry in `responderSnapshot` with identity, availability and shift settings, plus one scenario entry. Capture copies when recording a run and read history from them without populating current records. The schema stores timeline events, risks and recommendations. It performs no escalation calculations.

Scenario responses use `acknowledge` with a finite non-negative delay in minutes or `no_response` without a delay. A `compliant` or `breached` outcome requires finite non-negative acknowledgement minutes, including zero. An `unacknowledged` outcome requires null.
