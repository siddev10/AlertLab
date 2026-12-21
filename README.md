# AlertLab

![React 19](https://img.shields.io/badge/React-19-087EA4)
![Node.js 24 LTS](https://img.shields.io/badge/Node.js-24_LTS-397A30)
![Express 5](https://img.shields.io/badge/Express-5-333333)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-00684A)

**Would someone acknowledge an incident before the target expires?** AlertLab lets DevOps and site reliability teams test an escalation policy against a specific incident time, staffing situation and set of hypothetical responses. Each run produces a saved timeline, an acknowledgement outcome and recommendations.

[See a report](docs/screenshots/simulation-breached.png) · [Set up locally](#installation-and-setup) · [Try a scenario](#example-simulation) · [Review Code0 use](#ai-assisted-development)

![Populated AlertLab dashboard showing synthetic demonstration data](docs/screenshots/dashboard.png)

## Problem and solution

A second responder can look like adequate backup on paper. If the primary waits out a five-minute timeout and the backup takes eight minutes to respond, the team misses a ten-minute target by three minutes. A shift ending during that wait can remove the backup entirely.

AlertLab replays the escalation in virtual time so teams can compare coverage and timeout choices before an incident. **Email, SMS, phone and Slack are simulated channels. No messages or calls are sent.**

## Key features

| Workspace  | What you can do                                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard  | Review saved outcomes, average acknowledgement time, risk distribution and recent runs. Compare the last ten runs with their targets.                                                                |
| Engineers  | Search, filter, add, edit and remove responders. Model availability, leave, 24×7 coverage and overnight shifts.                                                                                      |
| Policies   | Order 1–10 distinct engineers, set channels and timeouts, define service, severity and target, and activate or deactivate policies. Even inactive policies protect assigned engineers from deletion. |
| Simulation | Select an active policy, set the incident time and choose a response for every assigned engineer. Inspect skips, notifications, timeouts and the first acknowledgement in order.                     |
| Reports    | Compare elapsed time with the target. Review risk evidence, recommended changes and the original policy and responder snapshots.                                                                     |
| History    | Search and filter paginated reports by policy and outcome. Use **Run Again** to prepare a new run against current assignments.                                                                       |

The responsive interface supports desktop and narrow layouts. See the [mobile report](docs/screenshots/simulation-mobile.png) and [browser verification notes](docs/testing.md).

## Screenshots and demonstration

The dashboard above shows eight saved runs from an isolated synthetic demonstration database. Follow the workflow from staffing to a saved report. Select an image to inspect it at full size.

| Engineer management                                                         | Escalation policy builder                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| ![Engineer directory](docs/screenshots/demo-engineers.png)                  | ![Ordered policy levels](docs/screenshots/demo-policies.png) |
| **Simulation configuration**                                                | **Result and timeline**                                      |
| ![Incident and responder settings](docs/screenshots/demo-configuration.png) | ![Escalation timeline](docs/screenshots/demo-success.png)    |
| **Risk analysis and recommendations**                                       | **Simulation history**                                       |
| ![Risk findings and advice](docs/screenshots/demo-risks.png)                | ![Saved reports](docs/screenshots/demo-history.png)          |

Compare [compliant](docs/screenshots/demo-success.png), [breached](docs/screenshots/simulation-breached.png) and [unacknowledged](docs/screenshots/demo-unacknowledged.png) results.

## Technology stack

| Layer                  | Technologies                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------- |
| Client                 | React 19, React Router 8, Axios, Tailwind CSS 4, Lucide React, Recharts                |
| API                    | Node.js, Express 5, Helmet, CORS, Morgan, dotenv                                       |
| Validation and storage | Zod 4, Mongoose 9, MongoDB                                                             |
| Testing                | Vitest in both workspaces, Supertest for HTTP contracts                                |
| Development            | JavaScript ES modules, npm workspaces, Vite 8, Concurrently, Nodemon, ESLint, Prettier |

## System architecture

```mermaid
flowchart TD
  UI["React SPA"] -->|Axios| API["Express REST API /api"]
  API --> MW["Helmet, CORS, logging and JSON parsing"]
  MW --> Routes["Express routes"]
  Routes --> Checks["Health and readiness probes"]
  Routes --> Validation["Zod request validation"]
  Validation --> Controllers["HTTP controllers"]
  Controllers --> Services["Dashboard, engineer, policy and simulation services"]
  Services -->|Snapshots and scenario| Engine["Virtual time simulation engine"]
  Engine -->|Timeline and outcome| Services
  Services -->|Run and timeline metrics| Risk["Risk analysis engine"]
  Risk -->|Findings and advice| Services
  Services <-->|Read and persist| Models["Mongoose models"]
  Models <--> DB[("MongoDB")]
```

The [Express app](server/src/app.js) composes middleware and routes. The [server entry point](server/src/server.js) owns startup and shutdown. Controllers translate HTTP requests into service calls. The simulation service loads the active policy and responders, calls both engines and saves the complete report before returning HTTP 201.

### REST API at a glance

All paths below start with `/api`. See the [API reference](docs/api-documentation.md) for payloads, filters and error cases.

| Method             | Path                               | Purpose                                       |
| ------------------ | ---------------------------------- | --------------------------------------------- |
| GET                | `/dashboard/summary`               | Aggregate operational metrics                 |
| GET, POST          | `/engineers`, `/policies`          | List or create records                        |
| GET, PATCH, DELETE | `/engineers/:id`, `/policies/:id`  | Read, update or remove one record             |
| POST               | `/simulations/run`                 | Execute and save a scenario                   |
| GET                | `/simulations`, `/simulations/:id` | Browse summaries or retrieve one saved report |

## Core engineering decisions

- **Virtual clock.** The engine walks policy order using the incident instant plus elapsed minutes. Identical inputs produce the same events and outcome without sleeping or consulting the system clock.
- **Coverage at each level.** Unavailable, on-leave and off-shift engineers are skipped immediately. Shifts use Asia/Kolkata time, include the start and exclude the end. A 22:00–06:00 shift spans midnight.
- **Two separate deadlines.** A response exactly at its level timeout counts. A later response is ignored, and silence consumes the full timeout. The first accepted response stops escalation. An acknowledgement exactly at the overall target is compliant. A later one is breached. Exhaustion leaves acknowledgement time null.
- **Explainable risk.** Ten rules inspect configuration and events, including the total timeout budget, missing coverage and consecutive timeouts. Findings are ordered by severity, with rule order breaking ties. Duplicate advice appears once. A compliant run can still expose a weak backup plan.
- **Historical consistency.** Reports retain the policy, responders, scenario, timeline and versioned analysis. Edits and deletions do not rewrite old reports. Reruns match choices by engineer ID, drop removed assignments and require choices for new ones before resubmission.
- **Input boundaries.** Express limits JSON to 100 KB. Zod checks request shapes, services check relationships and Mongoose validates stored records. Successful data responses use `{ success: true, message, data }`. Centralized errors use `{ success: false, message }` without stack traces. Readiness also includes database status on failure.

## Installation and setup

Use Node.js 24 LTS (24.14 or newer on that line), npm 11, Git and an isolated MongoDB database. Run commands from the repository root. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

```sh
git clone https://github.com/siddev10/AlertLab.git
cd AlertLab
npm ci
```

The root lockfile covers both workspaces. For a new checkout, use the [server example](server/.env.example) and [client example](client/.env.example) as templates for local settings or supply process variables. Keep private values out of Git.

| Workspace | Variable            | Example or default                                                                   |
| --------- | ------------------- | ------------------------------------------------------------------------------------ |
| Server    | `PORT`              | `5000`                                                                               |
| Server    | `NODE_ENV`          | `development`                                                                        |
| Server    | `CLIENT_URL`        | `http://localhost:5173` (allowed browser origin)                                     |
| Server    | `MONGODB_URI`       | Blank in the example. For local MongoDB use `mongodb://127.0.0.1:27017/alertlab_dev` |
| Client    | `VITE_API_BASE_URL` | `http://localhost:5000/api` (public, includes the prefix)                            |

For **MongoDB Atlas**, create a database user scoped to the assessment database, allow your client IP and supply the driver's connection string with the database name through the server environment. If DNS SRV lookups fail, use the cluster's standard non-SRV `mongodb://` connection string with the supplied hosts and options. Keep credentials out of client settings, logs and screenshots.

## Running the application

```sh
npm run dev
```

Open [the dashboard](http://localhost:5173). The API base is `http://localhost:5000/api`. Use `npm run dev:client` and `npm run dev:server` for separate terminals.

- [GET /api/health](http://localhost:5000/api/health) returns 200 for a running process.
- [GET /api/ready](http://localhost:5000/api/ready) returns 200 when Mongoose is connected and 503 otherwise. A blank URI permits development startup with unavailable database features. Production requires a URI. A configured connection must succeed before the listener starts.

For a production build, set the public API URL before `npm run build`. Serve `client/dist` on a static host that falls back to `index.html` for client routes such as `/history`. Keep API requests out of that fallback. Set the allowed client origin and production server settings, then run `npm start` for the API.

## Example simulation

1. In **Engineers**, create Asha Rao (`asha@example.com`, DevOps Engineer) and Ravi Shah (`ravi@example.com`, Site Reliability Engineer). Set both to available with 24×7 coverage.
2. Create an active **Checkout escalation** policy for service **Checkout**, high severity, with a ten-minute acknowledgement target. Put Asha first with email and five minutes, then Ravi with SMS and ten minutes.
3. In **Run Simulation**, select the policy. Enter **Checkout latency** for 20 December 2026 at 23:58 IST. Choose no response for Asha and acknowledgement after eight minutes for Ravi.
4. Run the simulation. Asha times out at 00:03 the next day. Ravi acknowledges at 00:11. The report should show **13 minutes, breached by 3 minutes**.
5. Inspect the high-severity target breach, the 15-minute timeout budget and the primary timeout. Review the advice about responder order and shorter timeouts.
6. Open **History**, find the report and select **Run Again**. Change Ravi's delay to five minutes and submit. Compare the new compliant result at exactly ten minutes with the original breach. The timeout budget still warrants attention.

## Testing and quality assurance

The Phase 9A run passed **449 tests in 16 files** on Node 24.14.0 and npm 11.9.0. The 119 client tests cover dashboard, management and simulation behaviour. The 330 server tests cover models, HTTP contracts, readiness, timing, snapshots and risk rules. Passing tests do not establish a coverage percentage.

| Root command           | Check                                       |
| ---------------------- | ------------------------------------------- |
| `npm test`             | Run both Vitest suites once                 |
| `npm run lint`         | Check JavaScript and JSX with ESLint        |
| `npm run format:check` | Check formatting with Prettier              |
| `npm run build`        | Compile the Vite client for production      |
| `git diff --check`     | Check changed lines for whitespace problems |

ESLint, the production build and the final Prettier check passed in Phase 9A. The build used the example API URL with local environment files disabled. [Earlier verification](docs/testing.md) records separate disposable MongoDB 8.0 integration tests and browser runs. Those checks exercised persistence, deletion and historical consistency. Phase 9A did not repeat database writes, Atlas connectivity or browser testing.

## AI-assisted development

I used Code0 to break the work into phases, turn requirements into validation rules and regression tests, and implement features on separate branches. Codex also helped me revise this documentation and check its formatting and links.

| Problem                                                             | How Code0 helped                                                        | What I checked                                                                                                            | Outcome                                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| A running API may have no database connection                       | Separated process health from MongoDB readiness and added startup tests | I investigated Atlas `querySrv ECONNREFUSED` and configured the standard non-SRV connection string.                       | MongoDB connected and the API started on port 5000.                                                                            |
| Saved reports need consistent assignments and outcomes              | Added engineer, policy and simulation schema validation and tests       | I ran `npm test` in Phase 2, including the database and model suites.                                                     | All 90 tests passed across six files.                                                                                          |
| Engineer updates need a valid ID and must respect policy references | Built CRUD endpoints, validation, deletion protection and HTTP tests    | I inspected paginated records, availability and shifts with PowerShell and traced a failed PATCH to an empty ID variable. | I confirmed the route was `PATCH /api/engineers/:id`. The Phase 3 suite passed 131 tests, including conflict and outage cases. |
| A compliant run can hide a primary timeout                          | Added ten risk rules, timeline metrics and deduplicated advice          | Manual check pending: reproduce the eight-minute example in the activity record.                                          | The 326-test Phase 6 suite passed, including threshold and ordering checks. The compliant run still flagged the timeout.       |
| Later edits could change the meaning of a saved report              | Saved versioned analysis and tested legacy reports and source deletion  | Manual check pending: change a test policy target and reopen the original report.                                         | Five automated MongoDB scenarios passed. Saved evidence survived edits and deletion.                                           |

During development, I also ran `npm run lint`, `npm run format:check` and `npm run build` successfully. I personally inspected the rendered dashboard, engineer management and escalation policy screens. The automated browser checks for keyboard navigation, retries and mobile layouts were separate from my visual review.

The [Code0 activity record](docs/ai-development.md) includes prompt summaries, commits, test results, remaining manual checks and the Phase 9A documentation audit.

## Supporting documentation

[Architecture](docs/architecture.md) · [API contracts](docs/api-documentation.md) · [Simulation engine](docs/simulation-engine.md) · [Risk rules](docs/risk-analysis.md) · [Testing and reproduction](docs/testing.md) · [AI development](docs/ai-development.md)

## Limitations and future improvements

AlertLab is a standalone assessment project. It models acknowledgement using supplied responses and one timezone. It cannot verify delivery, predict human behaviour or measure incident resolution. The API has no authentication. Keep it on a trusted development network with disposable data.

Possible future work includes access controls, multi-timezone schedules and comparisons across multiple scenarios. No public deployment is required to run the walkthrough locally.

## Author

**Siddhant Devsale** · [siddev10/AlertLab on GitHub](https://github.com/siddev10/AlertLab)
