# AlertLab

**Test your incident response before a real incident tests you.**

AlertLab is a standalone incident escalation simulator for DevOps and site reliability teams. It is an internship assessment project for Frigga Cloud Labs, inspired by cloud incident management workflows such as Shankh. It has no official Frigga Cloud integration.

## Problem and proposed solution

An escalation policy can look complete but still leave an incident unanswered. An engineer may be off shift, a backup may be unavailable, or timeouts may consume the acknowledgement budget before a responder is notified.

The simulator replays hypothetical incidents against a policy using a virtual clock. Its timeline shows who was eligible, how long each level took and whether the acknowledgement target was met.

## Implementation status

**Phase 1** introduced the initialization screen (replaced in Phase 7A), process health, HTTP error handling and shared workspace tooling.

**Phase 2** adds MongoDB startup and shutdown, a [readiness probe](http://localhost:5000/api/ready) and Mongoose validation for engineers, ordered escalation policies and historical simulation records.

**Phase 3** adds [engineer management](./docs/api-documentation.md#engineers) at `/api/engineers`. Create, list, retrieve, patch and delete engineers through the API. These operations require MongoDB and return 503 when disconnected. Try the [disposable database walkthrough](./docs/testing.md#manual-engineer-checks) locally. The API has no authentication, so keep it on a trusted development network.

**Phase 4** adds [escalation policy management](./docs/api-documentation.md#policies) at `/api/policies`. Create, search, paginate, retrieve, edit, reorder and delete policies. Each policy references 1–10 distinct engineers. Unavailable responders and timeouts exceeding the target are allowed so teams can test risky configurations later. Even inactive policies block deletion of assigned engineers. Removing policies does not erase simulation snapshots. See the [PowerShell walkthrough](./docs/testing.md#manual-policy-checks).

**Phase 5** adds [simulation execution and history](./docs/api-documentation.md#simulations). Run an active policy with `POST /api/simulations/run`, list reports with `GET /api/simulations` and retrieve one with `GET /api/simulations/:id`. Reports retain their original policy and responders. See the [algorithm](./docs/simulation-engine.md) and [PowerShell walkthrough](./docs/testing.md#manual-simulation-checks).

**Phase 6** adds [ten risk rules](./docs/risk-analysis.md) to new simulations. Reports explain findings and suggest changes even when the incident meets its target. History distinguishes older reports from runs with zero findings. Dashboards and notification delivery remain outside this phase.

**Phase 7A** replaces the initialization screen with a responsive dashboard. The [summary API](./docs/api-documentation.md#get-dashboardsummary) supplies global counts, acknowledgement averages and risk distribution. The dashboard compares the ten latest runs with their targets and links the five newest to report routes.

**Phase 7B** adds two configuration workflows to the existing shell:

- **Engineers** (`/engineers`): search by name or email, filter by role or availability, add or edit responders, change availability inline and manage 24×7 or scheduled IST coverage. Remove all policy assignments before deleting a responder.
- **Escalation Policies** (`/policies`): search by policy or service, filter, preview, activate, deactivate or delete. Create at `/policies/new` or edit at `/policies/:id/edit`. Choose 1–10 distinct responders, set channels and timeouts and move levels into the desired order. The live summary compares configured wait with the target; warnings are advisory, not simulated results.

See [browser checks and screenshots](./docs/testing.md#phase-7b-verification).
**Phase 7C** completes the simulation workflow. [Browser evidence and reproduction steps](./docs/testing.md#phase-7c-verification) cover all three outcomes.

1. **Run Simulation** (`/simulate`): choose an active policy or start from its preview. Enter an incident name and IST date and time, then choose immediate acknowledgement, primary timeout, all responders failing or a custom scenario. Late acknowledgements are allowed as inputs. The engine uses virtual time and sends no notifications.
2. **Report** (`/simulations/:id`): compare actual acknowledgement against the target, inspect ordered events, review stored findings and recommendations, and expand the original configuration. Missing analysis in older reports is not the same as no findings.
3. **History** (`/history`): search incidents, filter by policy and outcome, and page through saved results. **Run Again** starts an editable draft using the current policy. Configure new responders or choose another policy if the original is unavailable. Submitting creates a separate report. Return to the dashboard for refreshed metrics.

Unsaved field edits are local to the page. After an ambiguous network failure, check history before retrying: the API does not deduplicate separate submissions.

## Architecture and stack

- [Client](./client): React, Vite, Tailwind CSS v4, React Router, Axios, Lucide React and Recharts.
- [Server](./server): Node.js, Express, Zod, dotenv, CORS, Helmet and Morgan. Mongoose connects to MongoDB and defines the three document schemas.
- Tooling: npm workspaces, Concurrently, Nodemon, ESLint, Prettier, Vitest and Supertest. Both workspaces use JavaScript ES modules.

The browser calls the API directly over HTTP. The [Express app](./server/src/app.js) can be tested independently of the [listener](./server/src/server.js). See [architecture](./docs/architecture.md) and the [API contract](./docs/api-documentation.md).

## Getting started

Use Node.js 24.14+ on the 24 LTS line and npm 11. Start in the repository root with ports 5000 and 5173 free. For dashboard data, start a local MongoDB instance first and set the process variable below. Omit that line to check the disconnected state without MongoDB.

```powershell
npm.cmd install
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/alertlab_dev'
npm.cmd run dev
```

Open [the client](http://localhost:5173) and check [API health](http://localhost:5000/api/health). Stop development with Ctrl+C. PowerShell can use `npm.cmd` even when its execution policy blocks `npm.ps1`. Use `npm ci` for clean, lockfile-based installs.

## Root commands

| Command                | Purpose                                         |
| ---------------------- | ----------------------------------------------- |
| `npm install`          | Install both workspaces and shared tools        |
| `npm run dev`          | Run both development servers together           |
| `npm run dev:client`   | Run Vite only                                   |
| `npm run dev:server`   | Run Express with Nodemon                        |
| `npm run build`        | Build static frontend files in `client/dist`    |
| `npm start`            | Start only the API with Node, without a watcher |
| `npm test`             | Run workspace test suites once                  |
| `npm run lint`         | Check JavaScript and JSX                        |
| `npm run format`       | Apply Prettier                                  |
| `npm run format:check` | Check formatting without writing                |

## Environment

Defaults match the [server example](./server/.env.example) and [client example](./client/.env.example). Set overrides in the corresponding workspace environment and restart the process.

| Workspace | Variable          | Default / meaning                                      |
| --------- | ----------------- | ------------------------------------------------------ |
| server    | PORT              | 5000                                                   |
| server    | NODE_ENV          | development; set to production for deployment          |
| server    | CLIENT_URL        | http://localhost:5173 — browser origin allowed by CORS |
| server    | MONGODB_URI       | Optional in development, required in production        |
| client    | VITE_API_BASE_URL | http://localhost:5000/api — include the API prefix     |

For local development with MongoDB, set the server process variable `MONGODB_URI` to a database you control, for example `mongodb://127.0.0.1:27017/alertlab_dev` on a local disposable instance. Start the API with `npm.cmd start`. Keep private connection strings in server-side secret storage.

With a blank URI in development, the API warns once, health returns 200 and readiness returns 503. Production requires a URI. A configured connection must succeed before HTTP starts in either mode.

Vite exposes client variables to browsers at build time. Never put credentials in them. For deployment, configure the API URL before building, host the static output separately and set the server's allowed origin accordingly. The API does not serve the frontend.

## Testing

Run `npm test` without starting either service. Then run `npm run lint`, `npm run format:check`, `npm run build` and `npm audit`. See [verification notes](./docs/testing.md) for coverage and reproduction steps. [Agent guidelines](./AGENTS.md) and the [Code0 activity template](./docs/ai-development.md) are maintained separately.
