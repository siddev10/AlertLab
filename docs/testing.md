# Phase 3 verification

`npm.cmd test` passed 131 tests in seven files. [Engineer HTTP tests](../server/tests/engineerRoutes.test.js) exercise the five endpoints through Supertest with in-memory Mongoose documents and mocked queries and writes. Cases include both coverage transitions, hostile inputs, literal search, pagination, missing records, duplicate writes, policy references, snapshot protection, outages and sanitized errors. The startup suite retains connection mocks while loading real schema and model exports.

To reproduce the automated verification, run these checks from the repository root. Review untracked files in the status output separately because Git's diff check excludes them.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
git diff --check
git status
```

## Manual engineer checks

These steps were not run. Use an isolated disposable local MongoDB instance with an empty database and wait for the unique email index to finish building. In a fresh PowerShell session at the repository root, start the API.

```powershell
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/alertlab_phase3_disposable'
$env:PORT = '5000'
npm.cmd start
```

In another terminal, confirm readiness, create one record, retrieve it and change coverage. Expect 201 on creation and 200 on the other successful requests. The list should contain one match and the updated engineer should have no shift times.

```powershell
$api = 'http://localhost:5000/api'
Invoke-RestMethod "$api/ready"
$url = "$api/engineers"
$body = @{
  name = 'Sam Lee'
  email = 'Sam@Example.com'
  role = 'Cloud Engineer'
  shiftStart = '22:00'
  shiftEnd = '06:00'
} | ConvertTo-Json
$created = Invoke-RestMethod $url -Method Post -ContentType 'application/json' -Body $body
$item = "$url/$($created.data._id)"
Invoke-RestMethod $item
Invoke-RestMethod "${url}?search=sam&limit=5"
Invoke-RestMethod $item -Method Patch -ContentType 'application/json' -Body '{"is24x7":true}'
```

Restart the API against the same fixture and check that the edit persisted. Repeat the POST for a 409, delete only the created record, then expect 404 on retrieval. PowerShell reports the two expected HTTP errors as exceptions.

```powershell
Invoke-RestMethod $item
Invoke-RestMethod $url -Method Post -ContentType 'application/json' -Body $body
Invoke-RestMethod $item -Method Delete
Invoke-RestMethod $item
```

Stop the server and dispose of the fixture. Mocked tests cannot establish persistence, index enforcement or driver recovery during a real outage.

# Phase 2 verification

On 19 December 2026, `npm.cmd test` passed **90 tests in six files** from the repository root. The suite used temporary Supertest listeners, mocked MongoDB connection calls and in-memory Mongoose document validation.

- Four existing health and HTTP error regressions passed unchanged.
- Nine database tests covered configuration, startup, connection reuse, failure cleanup, shutdown and importing the app without connecting. The failure test checks captured logs for a synthetic credential. Two readiness tests exercised HTTP 200 and 503 with controlled connection states.
- Thirty-two engineer tests covered normalization, index declaration, field limits and shifts. Twenty policy tests exercised level order, duplicate IDs, ranges and required fields.
- Twenty-three simulation tests covered snapshot hydration, missing and invalid acknowledgement times, response consistency, timeline data and risk validation.

Run `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run build` and `git diff --check` after the suite. All passed. Review `git diff --stat` alongside `git --no-optional-locks status --short --branch` because the diff excludes untracked files.

## Original Phase 2 cases

- **1–7** in [engineer.test.js](../server/tests/engineer.test.js) accept a valid engineer, reject a missing name, invalid email and invalid time, accept overnight shifts and explicit 24×7 coverage without shifts, and reject equal regular shift boundaries. Additional tests check all five role names, reject obsolete roles and verify that omitting `is24x7` defaults to false and requires two valid shift times.
- **8–14** in [policy.test.js](../server/tests/policy.test.js) accept a valid policy and reject empty `escalationLevels`, a negative timeout, unknown severity, duplicate `engineerId` values, fractional timeouts and more than ten levels.
- **15–19** in [simulation.test.js](../server/tests/simulation.test.js) validate a simulation with `policyId` and embedded snapshots, reject invalid outcomes and negative acknowledgement times, accept zero minutes and enforce null for unacknowledged incidents.
- **20–21** in [ready.test.js](../server/tests/ready.test.js) verify the complete HTTP 503 and 200 responses using disconnected and connected Mongoose states.

## Independent database checks still needed

Use an isolated disposable MongoDB instance under your control. Keep credentials out of logs and source files. These steps were not run during automated verification.

1. Start development without a URI and verify health returns 200 and readiness returns 503. Stop the server.
2. Set the server process URI to the disposable database, run `npm.cmd start` and request both probes. Expect 200 from each. Stop the database and allow for driver detection. Expect readiness to become 503 while health stays 200. Restart MongoDB and check recovery.
3. In an isolated integration fixture, await `Engineer.init()` and insert two engineers whose addresses normalize to the same value. Expect MongoDB duplicate key error 11000 on the second insert.
4. Persist a policy, engineer and simulation. Edit the source records, reload the simulation without population and compare its embedded data with the originals. Stop the API and dispose of the fixture.

Mocked operations cannot establish Atlas connectivity, index enforcement, durable persistence or recovery. The historical production startup check below predates the Phase 2 URI requirement.

# Phase 1 verification

Verified on Windows using Node.js 24.14.0 and npm 11.9.0, 19 December 2026.

## Automated API tests

Run `npm.cmd test` from the root. Vitest runs once. [The suite](../server/tests/health.test.js) passes the Express app to Supertest, which manages its own temporary listener. No MongoDB or separately started service is required.

| Case                                 | Verified result                                                         |
| ------------------------------------ | ----------------------------------------------------------------------- |
| GET /api/health without a database   | Passed: HTTP 200                                                        |
| Health JSON contract                 | Passed: JSON content type and exact success, message and healthy status |
| GET /api/missing                     | Passed: HTTP 404 and Route not found envelope                           |
| POST /api/health with malformed JSON | Passed: HTTP 400 and Malformed JSON envelope before routing             |

Result: **1 file passed, 4 tests passed**. The malformed request tests middleware, not a supported POST operation.

## Live checks

1. Run `npm.cmd run dev` in one terminal. In another, run the following:

   ```powershell
   Invoke-WebRequest -UseBasicParsing http://localhost:5000/api/health
   Invoke-WebRequest -UseBasicParsing http://localhost:5173/
   ```

   Both returned HTTP 200. A health request with the configured browser origin also returned the corresponding CORS allow-origin header.

2. Open the client. The live API produced **Connected**. In a browser check, delaying and aborting a health request produced **Checking…** with Retry disabled, then **Disconnected**. Removing the interception and clicking Retry restored **Connected**. To reproduce manually, block the health URL in browser developer tools, retry, unblock it and retry again.
3. Browser document width matched viewport width at 320, 375, 640 and 1280 CSS pixels. These were manual browser checks, not part of the automated suite.
4. Stop development and run `npm.cmd start` with `NODE_ENV=production`. The API returned HTTP 200 without Nodemon.

## Dependency review

The initial audit flagged two moderate findings through Nodemon 3.1.14 and minimatch 10.2.6. Nodemon is pinned to 3.1.11, which resolves minimatch 3.1.5. The final `npm.cmd audit` reported zero vulnerabilities. Recheck the dependency chain when updating Nodemon.

Future simulation unit tests should use explicit virtual times. Keep any future database integration suite separate from the process-health tests.
