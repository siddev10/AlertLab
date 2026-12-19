# AlertLab

**Test your incident response before a real incident tests you.**

AlertLab is a standalone incident escalation simulator for DevOps and site reliability teams. It is an internship assessment project for Frigga Cloud Labs, inspired by cloud incident management workflows such as Shankh. It has no official Frigga Cloud integration.

## Problem and proposed solution

An escalation policy can look complete but still leave an incident unanswered. An engineer may be off shift, a backup may be unavailable, or timeouts may consume the acknowledgement budget before a responder is notified.

The planned simulator will replay hypothetical incidents against a policy using a virtual clock. A timeline will show who was eligible, how long each level took, whether the target was met, and what to change before a real incident.

## Implementation status

**Phase 1 — implemented:** a responsive initialization page checks the Express API, reports connection failures and supports retry. The API exposes process health, handles malformed input and unknown routes, and runs without a database. Workspaces share a lockfile, linting and formatting configuration.

**Planned, not implemented:** engineer availability and shifts, multilevel escalation policies, deterministic incident simulation, risk analysis, snapshot-based history and a dashboard. There is no database connection, authentication or external notification delivery.

## Architecture and stack

- [Client](./client): React, Vite, Tailwind CSS v4, React Router, Axios and Lucide React. Recharts is installed for later reporting.
- [Server](./server): Node.js, Express, Zod, dotenv, CORS, Helmet and Morgan. Mongoose is installed for a future MongoDB phase.
- Tooling: npm workspaces, Concurrently, Nodemon, ESLint, Prettier, Vitest and Supertest. Both workspaces use JavaScript ES modules.

The browser calls the API directly over HTTP. The [Express app](./server/src/app.js) can be tested independently of the [listener](./server/src/server.js). See [architecture](./docs/architecture.md) and the [API contract](./docs/api-documentation.md).

## Getting started

Use Node.js 24.14+ on the 24 LTS line and npm 11 (verified with Node 24.14.0 and npm 11.9.0). Start in the repository root with ports 5000 and 5173 free. No Atlas account, local MongoDB or environment files are needed.

```powershell
npm.cmd install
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
| server    | MONGODB_URI       | Empty and unused in Phase 1                            |
| client    | VITE_API_BASE_URL | http://localhost:5000/api — include the API prefix     |

Vite exposes client variables to browsers at build time. Never put credentials in them. For deployment, configure the API URL before building, host the static output separately and set the server's allowed origin accordingly. The API does not serve the frontend.

## Testing

Run `npm test` without starting either service. Then run `npm run lint`, `npm run format:check`, `npm run build` and `npm audit`. See [verification notes](./docs/testing.md) for coverage and reproduction steps. [Agent guidelines](./AGENTS.md) and the [Code0 activity template](./docs/ai-development.md) are maintained separately.
