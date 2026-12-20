# Phase 7C verification

On 20 December 2026, Vitest passed **449 tests across 16 files** (119 client, 330 server). The [51 new client cases](../client/tests/simulation.test.js) cover IST boundaries, serialization, input constraints, presets, submission locking, rerun matching, API errors, history queries and rendered states, timeline order, snapshots, risk availability and acknowledgement margins. Browser automation was separate from Vitest.

## Reproduce the workflow

Start fresh local MongoDB and use the [two-terminal setup below](#phase-7b-verification) with a new disposable database name and its actual loopback port. Open the dashboard, add two available 24x7 responders, then create an active two-level policy with a ten-minute target. Use 23:58 IST on 20 December 2026 to exercise a midnight transition. Change level timeouts as shown before each run. For D mark both engineers unavailable. Open each saved report and compare these observed results:

| Case | Timeouts (min) | Responses                      | Outcome        | Ack. (min) | Elapsed (min) | Overall risk |
| ---- | -------------- | ------------------------------ | -------------- | ---------- | ------------- | ------------ |
| A    | 4, 4           | 2 min, immediate               | Compliant      | 2          | 2             | None         |
| B    | 5, 10          | No response, 8 min             | Breached       | 13         | 13            | High         |
| C    | 5, 5           | Both no response               | Unacknowledged | null       | 10            | Critical     |
| D    | 5, 5           | Both unavailable, both skipped | Unacknowledged | null       | 0             | Critical     |

## Browser and storage checks

Headless Chromium used the production bundle in an America/Los_Angeles browser context, Express in test mode and a new loopback-only MongoDB process with a verified PID and temporary data directory. The harness initialized the engineer index, created fixtures via the local API and submitted the runs in the UI. It also exercised separate engineer and policy CRUD through the UI. The harness stopped its processes and removed the temporary database. No Atlas connection, real environment files or existing records were used.

- Verified the saved summaries by ID, report reload, dashboard total and recent report navigation, history search, outcome and policy filters, page size, next page, return with filters/page retained, empty history and no matches.
- Checked active policy search, pagination, changing policy, reload with preselection, invalid incident focus, late-delay hint, keyboard submission and immediate acknowledgement. One intercepted 503 each on submission and history verified draft retention and retry. Invalid report URLs showed an error. No uncaught page errors or unexpected console errors were observed.
- Tested Run Again with unchanged, updated, inactive and deleted policies. Confirmed retained responder choices, removal of obsolete assignments and an unconfigured new responder. Deleted the original policy and engineers and reopened the stored report and snapshot.
- Checked document width on configuration, breached report and history at 1920x1080, 1440x900, 1366x768, 1280x720, 768x1024 and 390x844. No horizontal page overflow was observed. Also submitted a rerun at mobile width. These are Chromium viewport checks, not physical-device or cross-browser certification. Legacy risk states were checked in automated rendering tests rather than by rewriting stored records.

**Screenshots:** [Configuration](./screenshots/simulation-configuration.png) | [Compliant](./screenshots/simulation-compliant.png) | [Breached](./screenshots/simulation-breached.png) | [Unacknowledged](./screenshots/simulation-unacknowledged.png) | [Timeline](./screenshots/simulation-timeline.png) | [Risk findings](./screenshots/simulation-risks.png) | [History](./screenshots/simulation-history.png) | [Mobile report](./screenshots/simulation-mobile.png)

# Phase 7B verification

On 20 December 2026, `npm.cmd test` passed **398 tests in 15 files**: 68 client and 330 server, including 45 new [management tests](../client/tests/management.test.js). Vitest covers shift transitions, partial writes, conflict handling, page bounds, list requests, loading and failure markup, policy limits, ordering, serialization and advisory warnings. Browser interactions below were a separate Playwright run, not part of that count.

**Isolated verification:** Headless Edge used a production client build, Express in test mode and a fresh loopback-only MongoDB process with a temporary data directory and a verified process ID. The unique engineer index was built before writes. No Atlas connection or real environment files were used. The disposable processes and data were removed.

**Reproduce on a disposable database:** With a fresh loopback-only MongoDB instance on port 27017, use two PowerShell terminals at the repository root. Change the MongoDB port to match your disposable instance. These settings bypass dotenv and Vite environment files.

```powershell
# Terminal 1
$env:NODE_ENV = 'test'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/alertlab_phase7b_disposable'
$env:CLIENT_URL = 'http://localhost:5173'
$env:PORT = '5000'
npm.cmd start

# Terminal 2
$env:VITEST = 'true'
$env:VITE_API_BASE_URL = 'http://localhost:5000/api'
npm.cmd run dev:client
```

Open http://localhost:5173. The following flows passed in the isolated browser run:

1. Start a policy with an empty directory. Check required fields and empty picker feedback. In Engineers, add three responders, including 22:00–06:00 IST and 24×7 coverage. Check Tab, Escape, restored focus, duplicate email feedback, discard, role filtering and email search. Set the second responder to On leave.
2. Create a three-level policy with five minutes per level and an eight-minute target. Check that assigned engineers cannot be selected twice. Move the second responder first. Confirm warnings, intercept one policy POST with a 503, check retained fields and retry. Reload and preview to verify the saved order.
3. Cancel a deletion, then attempt to delete the assigned responder. Expect 409. Remove that level in the editor and save. Deactivate and reactivate the policy, delete the released responder and return to the dashboard. Expect two available engineers and one active policy.
4. Use mobile navigation, delete the policy and add levels to a new draft until the tenth disables Add. Discard. With eleven engineers, page the selector and search for a responder outside its initial results. Delete the only engineer on page two of the ten-row directory and check page one. Intercept a directory GET with 503 and retry. Change 24×7 to scheduled coverage and create a responder inside the picker without losing the policy name.

**Responsive checks:** At 1920×1080, 1440×900, 1366×768, 1280×720, 768×1024 and 390×844, document width stayed within the viewport for both directories, add/edit drawers, validation, deletion, picker, three-level workflow, policy editing and ten-level draft. No unexpected JavaScript or console errors were observed. Captures show disposable fixtures: [Engineers](./screenshots/engineers-desktop.png), [mobile drawer](./screenshots/engineer-mobile.png), [policies](./screenshots/policies-mobile.png), [editor and hints](./screenshots/policy-editor-desktop.png), [mobile picker](./screenshots/responder-mobile.png).

**Limits:** This was a single-browser run with CSS viewport emulation, not physical devices, screen-reader testing, restart durability or concurrent writes. Ten levels were exercised as a draft, not ten persisted assignments. Unsaved drafts are in memory and do not survive page reload. The picker can create an engineer immediately; discarding the policy does not undo that separate write.

# Phase 7A verification

Run `npm.cmd test` from the root. The [client suite](../client/tests/dashboard.test.js) checks rendered metric and risk text, legacy handling, duration and IST formatting, status labels, failed responses and bounded history requests. The [dashboard API suite](../server/tests/dashboard.test.js) isolates connection state and aggregation calls to check readiness, empty totals and sanitized errors.

Run `node server/tests/verifyRiskMongo.js` separately with `mongod` on PATH. The existing disposable integration check also verifies the dashboard against real aggregations: empty results, availability and active counts, six historical runs after source deletion, three compliant, one breached and two unacknowledged. Acknowledgements of 8, 0, 8 and 0 minutes average 4, excluding both nulls. The unversioned copy is separate from the analyzed run with no findings.

For browser checks, open the overview at 100% zoom at 1920×1080, 1440×900, 1366×768, 1280×720, 768×1024 and 390×844. Compare the document element's scroll width with its client width, not just the body width. Verify that only the table scrolls horizontally, the drawer contains keyboard focus, Escape restores focus and navigation closes the drawer.

Use an isolated test API or intercepted requests for delayed, empty, populated, unavailable and partial responses. Fail summary and history separately, then retry successfully. Confirm retained data is marked stale and the IST update time does not advance on failure. Check health and readiness independently. Test one, three and ten runs, including immediate acknowledgements and all-unacknowledged history. Only targets should be plotted for the latter, with a × beside each run number. Browser fixtures are not production data.

# Phase 6 verification

On 20 December 2026 the working tree passed 326 tests in 12 files, up from 276 in 11. The [rule suite](../server/tests/riskAnalysis.test.js) exercises exact thresholds, overnight shifts, unused levels, skip reasons, timeout streaks, ordering, deduplication and immutable inputs. The [route suite](../server/tests/simulationRoutes.test.js) now expects PRIMARY_TIMEOUT and its advice for the eight-minute fixture. It also checks strict input rejection, version validation, legacy arrays and compact history.

Run from the repository root in PowerShell with dependencies installed and `mongod` on PATH.

```powershell
npm.cmd test
node server/tests/verifyRiskMongo.js
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
git diff --check
```

The [integration check](../server/tests/verifyRiskMongo.js) uses test mode, a fresh loopback process and a temporary directory in the checkout. It verifies the process ID before inserting synthetic data, then stops that process and removes its directory. Both responders have 24-hour coverage with 5 and 3 minute timeouts. These results passed on local MongoDB 8.0.

| Case | Scenario                                        | Target | Acknowledgement | Overall risk | Findings in order       |
| ---- | ----------------------------------------------- | ------ | --------------- | ------------ | ----------------------- |
| A    | Primary times out, backup responds in 3 minutes | 10     | 8               | medium       | R09                     |
| B    | Immediate primary acknowledgement               | 10     | 0               | none         | none                    |
| C    | Same responses as A                             | 6      | 8               | high         | R02, R05, R09           |
| D    | Both time out                                   | 6      | null            | critical     | R01, R10, R05, R09      |
| E    | Both on leave                                   | 6      | null            | critical     | R01, R03, R05, R06, R07 |

The check compared full detail after a target change and after source deletion. It also verified legacy detail and compact history for all six records, including the distinction between B and an unversioned copy. This check covers local persistence only. See [rule definitions](./risk-analysis.md).

# Phase 5 verification

Node 24.14.0 and npm 11.9.0: `npm.cmd test` passed **276 tests in 11 files** (202 previous, 74 new). Run the [root checks](#phase-3-verification) below. The [Vitest configuration](../server/vitest.config.js) disables Vite environment-file loading; the app also skips dotenv in test mode.

- [Engine](../server/tests/simulationEngine.test.js): zero, exact and late responses, skips, exhaustion, target breaches, shift transitions, midnight and year rollover, tied events, repeatability and input preservation.
- [Shift utilities](../server/tests/shiftUtils.test.js): normal and overnight boundaries, UTC conversion and availability precedence.
- [HTTP](../server/tests/simulationRoutes.test.js): Supertest with mocked connection state and collection operations, real validation and casting. Covers strict requests, scenario coverage, unordered lookup, snapshots, summaries, history, errors and failed writes.

**Separate integration check:** A fresh loopback-only MongoDB 8.0.0 process with a temporary data directory and Supertest passed disconnected history (503), engineer and policy creation, execution, persistence and retrieval. The incident at 23:58 IST produced trigger, notification, timeout, notification, acknowledgement and outcome at minutes 0, 0, 5, 5, 8 and 8. The saved report was identical after changing the backup and policy, and again after deleting the fixture policy and engineers. A second run with the backup on leave was unacknowledged after five minutes. Combined literal search, policy and outcome filters and second-page retrieval passed. The process was stopped. This does not test Atlas, restart durability, failover or concurrent updates.

## Manual simulation checks

Use a fresh disposable local MongoDB instance, not a shared server. In a fresh PowerShell terminal at the repository root, adjust the loopback port if needed. Test mode skips dotenv.

```powershell
$env:NODE_ENV = 'test'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/alertlab_phase5_disposable'
$env:PORT = '5000'
npm.cmd start
```

In a second PowerShell terminal:

```powershell
$api = 'http://localhost:5000/api'
function New-AlertLabFixtureRecord($path, $values) {
  $body = $values | ConvertTo-Json -Depth 8
  (Invoke-RestMethod "$api/$path" -Method Post -ContentType 'application/json' -Body $body).data
}
$ids = foreach ($name in 'Sam','Lee') {
  (New-AlertLabFixtureRecord 'engineers' @{
    name = $name; email = "$name-$([guid]::NewGuid())@example.org"
    role = 'Cloud Engineer'; shiftStart = '22:00'; shiftEnd = '06:00'
  })._id
}
$policy = New-AlertLabFixtureRecord 'policies' @{
  name = 'Payments'; serviceName = 'Gateway'; severity = 'critical'; targetMinutes = 10
  escalationLevels = @($ids | ForEach-Object { @{engineerId = $_; timeoutMinutes = 5; channel = 'sms'} })
}
$report = New-AlertLabFixtureRecord 'simulations/run' @{
  incidentName = 'Payments [API]'; incidentTime = '2026-12-20T23:58:00+05:30'; policyId = $policy._id
  scenario = @(
    @{engineer = $ids[0]; response = 'no_response'}
    @{engineer = $ids[1]; response = 'acknowledge'; delayMinutes = 3}
  )
}
$report.summary
$report.timeline | Format-Table elapsedMinutes,type,engineerName,channel
Invoke-RestMethod "$api/simulations?outcome=compliant&policyId=$($policy._id)" | ConvertTo-Json -Depth 5
Invoke-RestMethod "$api/simulations/$($report._id)" | ConvertTo-Json -Depth 8
```

Expect Lee at minute 8, two minutes remaining. Stop the API and dispose of the temporary instance.

# Phase 4 verification

On Node 24.14.0 and npm 11.9.0, `npm.cmd test` passed **202 tests in eight files** (131 existing and 71 new). Lint, Prettier check, the Vite production build and `git diff --check` passed.

**Mocked suite:** [Policy HTTP tests](../server/tests/policyRoutes.test.js) run through Express and Supertest with Mongoose casting and validation, mocked connection state and mocked database operations. They exercise creation bounds, duplicate and missing references, batched lookups, literal filters, pagination, projected display details, dangling IDs, merged updates, reordering, deletion protection and sanitized failures. No running database or Atlas access is required.

**Separate local integration check:** A one-off Supertest run used a fresh, loopback-only MongoDB 8.0.0 process and real Mongoose writes. It passed disconnected access (503), creation with unavailable and on-leave responders above target, literal name and service searches, filters, paging, display projection, reordering and readback, active and inactive deletion guards, removal of the last reference, missing-engineer rejection and scoped deletion. A simulation inserted through its model compared equal before and after editing and deleting the source policy and deleting both engineers. The process was stopped and its temporary data removed. This was not an Atlas, restart, failover or concurrent-write test.

Run the [root checks](#phase-3-verification) below to reproduce the mocked suite and static checks. The following manual example is separate from the one-off integration run.

## Manual policy checks

Use a fresh PowerShell terminal and a running disposable MongoDB on localhost, not a shared database. Start the API from the repository root:

```powershell
$env:NODE_ENV = 'development'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/alertlab_phase4_disposable'
$env:PORT = '5000'
npm.cmd start
```

In another terminal, create two engineers and an inactive policy. Its eight minutes of timeouts intentionally exceed the two-minute target.

```powershell
$api = 'http://localhost:5000/api'
$json = 'application/json'
Invoke-RestMethod "$api/ready"
$ids = foreach ($status in 'unavailable', 'on_leave') {
  $body = @{
    name = "Responder $status"; email = "$status@example.org"
    role = 'Cloud Engineer'; is24x7 = $true; availability = $status
  } | ConvertTo-Json
  (Invoke-RestMethod "$api/engineers" -Method Post -ContentType $json -Body $body).data._id
}
$levels = @(
  @{ engineerId = $ids[0]; timeoutMinutes = 5; channel = 'slack' }
  @{ engineerId = $ids[1]; timeoutMinutes = 3; channel = 'phone' }
)
$body = @{
  name = 'Payment Response'; serviceName = 'Gateway'; severity = 'critical'
  targetMinutes = 2; isActive = $false; escalationLevels = $levels
} | ConvertTo-Json -Depth 5
$created = Invoke-RestMethod "$api/policies" -Method Post -ContentType $json -Body $body
$item = "$api/policies/$($created.data._id)"
Invoke-RestMethod "$api/policies?search=gate&severity=critical&isActive=false&page=1&limit=10" | ConvertTo-Json -Depth 8
Invoke-RestMethod $item | ConvertTo-Json -Depth 6
```

Expect 409 for the first deletion. Activate and reverse the policy, inspect the returned order, delete the policy, then remove only the two test engineers. The final GET should report 404.

```powershell
try { Invoke-RestMethod "$api/engineers/$($ids[0])" -Method Delete }
catch { if ([int]$_.Exception.Response.StatusCode -ne 409) { throw }; 'Blocked (409)' }
$patch = @{ isActive = $true; escalationLevels = @($levels[1], $levels[0]) } | ConvertTo-Json -Depth 5
Invoke-RestMethod $item -Method Patch -ContentType $json -Body $patch | ConvertTo-Json -Depth 6
Invoke-RestMethod $item -Method Delete
foreach ($id in $ids) { Invoke-RestMethod "$api/engineers/$id" -Method Delete }
Invoke-RestMethod $item
```

Stop the server and dispose of the fixture.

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

Simulation unit tests use explicit virtual times. Keep database integration checks separate from the process-health tests.
