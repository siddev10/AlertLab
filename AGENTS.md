# AlertLab contributor guide

## Scope

AlertLab helps DevOps and SRE teams test incident escalation policies before production incidents. It is a standalone assessment project, not an official Frigga Cloud or Shankh integration.

Implement only the requested phase. Phase 1 provides an initialization page and process health API. Do not treat planned features, placeholder directories or the rules below as implementation requests. Preserve existing behavior, API contracts, user edits and Git configuration. Inspect status and relevant code before editing. Do not commit, push or publish unless explicitly asked.

## Repository map

- Root: private npm workspaces, shared lockfile, command orchestration, ESLint flat config and Prettier.
- `client/src/main.jsx` mounts React; `App.jsx` holds React Router routes. Page components live in `pages`. Keep Axios setup in `api` and design tokens in `index.css`.
- `client/src/components`: reusable shadcn/ui-compatible primitives in `ui`, structural components in `layout`, feature components in their respective directories. Put reusable hooks in `hooks`, pure helpers in `utils`, static values in `constants`, imported assets in `assets` and unprocessed public files in `client/public`.
- `server/src/app.js` composes Express middleware and routes. Only `server.js` starts the listener and owns shutdown. `config` validates settings; `middleware` handles cross-cutting concerns.
- For future work, map URLs in `routes`, translate HTTP in `controllers`, validate inputs in `validators`, keep business rules in `services`, and isolate Mongoose persistence in `models`. Use `utils` for pure utilities and `scripts` for explicit maintenance tasks. Do not add empty abstractions.
- `server/tests` contains Vitest and Supertest suites. `docs` holds architecture, implemented API contracts, verification notes, activity templates and real screenshot evidence when available.

## Conventions

Use JavaScript ES modules only. Use explicit relative import extensions on Node and the `@` source alias on the client. Prefer named functions, camelCase variables, PascalCase React components and small modules with a clear responsibility. Use async/await for I/O. Follow ESLint and Prettier rather than adding competing style rules.

Use React with Vite, Tailwind CSS v4 via its Vite plugin, React Router, Axios and Lucide React. Reserve Recharts for real data. Keep the navy, indigo and cyan theme accessible. Use semantic elements, keyboard focus, reduced-motion support and clear loading, failure and retry states. Never present synthetic success indicators as live data.

Use Node.js, Express, Zod, dotenv, cors, Helmet and Morgan. MongoDB via Mongoose is planned, not connected. Keep imports free of listener or database side effects. Separate deterministic calculations from I/O and wall-clock time.

## API and security

- Return appropriate HTTP status codes. Success: `{ success: true, message, data }`. Failure: `{ success: false, message }`. Use centralized error handling and safe public messages.
- Keep `GET /api/health` a process-only check. Do not infer database readiness from it.
- Never read, request, print or commit real credentials or secret files. Consult only the example environment files. Do not create or modify real environment files as part of setup.
- Treat all Vite variables as public. Keep database access and secrets on the server. Validate inputs and environment values; bound request sizes. Do not log headers, query strings, bodies, tokens, connection strings or raw exceptions containing user data.
- Keep CORS origin-specific. CORS is not authorization. Keep security headers enabled and never expose stack traces.

## Workflow and verification

Run from the repository root using Node 24.14+ on the 24 LTS line and npm 11. In Windows PowerShell substitute `npm.cmd` for `npm` if script execution is restricted.

- `npm install` installs all workspaces. Use `npm ci` for a clean locked installation. Keep one root lockfile. Avoid unnecessary dependencies, nested lockfiles, forced upgrades and peer-dependency bypasses.
- `npm run dev` starts both services; `npm run dev:client` and `npm run dev:server` isolate them. `npm start` runs the API without Nodemon.
- `npm test` runs once. Add regression coverage for behavior changes. Keep process health tests independent of MongoDB; isolate future integration fixtures from live data.
- `npm run lint`, `npm run format:check` and `npm run build` check code and frontend output. `npm run format` rewrites files; review the diff. Run `npm audit` after dependency changes.
- Run relevant checks after edits. For UI or network changes verify live success and failure paths, keyboard access and narrow layouts. Check Git status for unrelated files and update affected docs.
- Never fabricate tests, output, screenshots, AI use, prompts, evidence or commits. Report skipped or failed checks and their reasons. Use the Code0 template only for actual activities. Distinguish generated contributions from independent verification and manual fixes.

## Future simulation contract — documentation only

1. Skip unavailable engineers immediately.
2. Skip engineers outside their working shift.
3. Support overnight shifts crossing midnight.
4. Include the shift start and exclude the shift end: `[start, end)`.
5. No response consumes the configured timeout.
6. Accept a response within or exactly at the timeout.
7. Ignore late responses once escalation advances.
8. Stop escalating upon acknowledgement.
9. Acknowledgement exactly at the target is compliant.
10. Exhausting all levels leaves the incident unacknowledged.
11. Use virtual elapsed time, never actual delays.
12. Identical inputs must yield deterministic outcomes.
13. Preserve historical policy and engineer snapshots, independent of subsequent edits.
14. Use Asia/Kolkata as the initial application timezone.
15. Evaluate shift eligibility at each level's virtual notification time, not just at incident creation.
