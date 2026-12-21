# AI-assisted development of AlertLab

[Back to AlertLab](../README.md) · [Verification history](testing.md)

I used Code0 for planning, application code, tests and technical documentation. These five activities come from approved tasks in Phases 2, 3 and 6. The prompts are **summaries**, not transcripts. The commits identify the implementation, not line-by-line authorship.

I approved the phase tasks and merged the feature branches. I’ve separated checks I ran myself from automated results recorded during AI-assisted development. Codex provided supplementary help with this documentation revision, formatting and link checks.

## 1. MongoDB startup and readiness

**Objective and prompt summary.** Integrate MongoDB without changing process health. Make connection state observable and keep startup and shutdown testable.

**Code0 contribution.** The Phase 2 work covered [database lifecycle](../server/src/config/database.js), [configuration](../server/src/config/env.js), [readiness](../server/src/routes/ready.js) and isolated [startup tests](../server/tests/database.test.js).

**Issue and decision.** A running HTTP process can be disconnected. Development permits an empty URI, while production requires one. A configured connection must succeed before listening. The readiness route reports the Mongoose state independently of the health route.

**My verification.** I requested a fresh Phase 2 plan, approved it and merged PR #1. I ran `npm test` and saw 90 tests pass across six files, including four health regressions, nine database tests and two readiness tests. The connection tests used mocks, so they couldn’t verify Atlas connectivity.

**Outcome.** I investigated the Atlas `querySrv ECONNREFUSED` error and configured the standard non-SRV connection string. I confirmed that MongoDB connected and the API started on port 5000. This checked real startup separately from the automated health and readiness tests.

Implementation `9b811b8` · Merge `2fa5596` · [Readiness tests](../server/tests/ready.test.js)

## 2. Domain schemas and historical consistency

**Objective and prompt summary.** Validate engineer coverage, ordered policy levels and saved simulation outcomes. Preserve the data needed to interpret a report after its source records change.

**Code0 contribution.** Phase 2 included [Engineer](../server/src/models/Engineer.js), [Policy](../server/src/models/Policy.js) and [Simulation](../server/src/models/Simulation.js) validation and model tests.

**Issue and decision.** A valid identifier alone cannot show that a response belongs to the selected policy. The simulation model checks the assignment set against the scenario and responder snapshots. Embedded schemas reuse domain fields. An unacknowledged incident retains a null acknowledgement time.

**My verification.** I approved the model work and merged it in PR #1. My Phase 2 test run included 32 engineer, 20 policy and 23 simulation model tests. All 75 were part of the same 90 passing tests.

**Outcome.** The model tests passed, including checks for mismatched assignments and inconsistent outcomes. Later automated checks against a disposable database confirmed that saved reports stayed unchanged after edits and deletions.

Implementation `9b811b8` · Merge `2fa5596` · [Snapshot tests](../server/tests/simulation.test.js)

## 3. Engineer management API and policy references

**Objective and prompt summary.** Deliver engineer CRUD on the engineer-management branch with strict request validation, filtering, pagination and regression tests.

**Code0 contribution.** Code0 tasks covered [request schemas](../server/src/validators/engineerValidator.js), [service operations](../server/src/services/engineerService.js), [five endpoints](../server/src/routes/engineerRoutes.js), centralized errors and an updated startup mock.

**Issue and decision.** A partial shift update must leave a valid engineer. Switching to 24×7 clears shift times. Duplicate emails and deletion of assigned engineers return 409. Deactivating a policy does not release its references.

**My verification.** I approved Phase 3 and merged PR #2. I used PowerShell’s `Invoke-RestMethod` to retrieve engineer records and inspected the returned data, pagination, availability and working shifts. When a PATCH request failed, I found that my engineer ID variable was empty. I checked the Express route and confirmed that `PATCH /api/engineers/:id` needs the ID in the URL.

**Outcome.** I verified the list response and diagnosed the failed request. These checks don’t establish a successful update or completion of the full Phase 3 walkthrough. The automated suite passed 131 tests, including [HTTP regressions](../server/tests/engineerRoutes.test.js) with mocked writes. Phase 4 separately verified reference protection against disposable MongoDB.

**Manual check still to do.** Use a disposable engineer’s returned ID to PATCH availability, then GET the same ID and confirm the new value.

Implementation `57d458e` · Merge `c195425` · Related policy API `2f25856`

## 4. Explainable risk analysis

**Objective and prompt summary.** Evaluate ten deterministic risk rules on a completed simulation and return specific recommendations.

**Code0 contribution.** The Phase 6 tasks added [shared report metrics](../server/src/utils/simulationReport.js), the [risk analyzer](../server/src/services/riskAnalysisService.js) and [rule tests](../server/tests/riskAnalysis.test.js).

**Issue and decision.** Meeting the target can obscure a failed primary response. The eight-minute API fixture now expects a primary timeout and advice even though the run is compliant. Rules retain stable ordering within severity groups and shared advice appears once.

**Automated verification.** I approved the rules and merged PR #5. The suite grew from 276 to 326 passing tests, covering exact thresholds, skip reasons, ordering, deduplication and unchanged inputs.

**Outcome.** The eight-minute case met its ten-minute target but still reported medium risk and recommended reviewing primary coverage and timeout.

**Manual check still to do.** Set a ten-minute target and two available 24×7 responders with five- and three-minute timeouts. Choose no response for the primary and a three-minute delay for the backup. Confirm the report shows compliance at minute eight, a primary timeout and the recommendation.

Implementation `966bea5` · Merge `a33319f` · [Rule definitions](risk-analysis.md)

## 5. Persisted risk reports and regression verification

**Objective and prompt summary.** Save versioned risk results with the original simulation, keep older reports readable and verify historical isolation using five disposable database scenarios.

**Code0 contribution.** Phase 6 extended the [simulation service](../server/src/services/simulationService.js), report and history responses, [route tests](../server/tests/simulationRoutes.test.js) and [MongoDB verification script](../server/tests/verifyRiskMongo.js).

**Issue and decision.** Empty findings could mean either no detected risk or no analysis in an older record. The analysis version distinguishes those cases. Report retrieval uses saved evidence so current policy changes cannot alter earlier results.

**Automated verification.** I approved the persistence and integration tasks and merged PR #5. The separate local MongoDB 8.0 script passed scenarios A–E, checked legacy history and compared report details after a target edit and source deletion. This was not part of Vitest.

**Outcome.** The saved report retained its original target and findings. History distinguished an older report without analysis from a versioned report with no findings.

**Manual check still to do.** Change the test policy’s target from ten to six minutes. Reopen the eight-minute report from **History** without rerunning it. Confirm it still shows the ten-minute target, compliant outcome and original risk finding.

Implementation `966bea5` · Merge `a33319f` · [Recorded scenarios](testing.md#phase-6-verification)

## Review and lessons learned

- **Decomposition and efficiency.** Splitting database lifecycle, schema constraints, HTTP behaviour and rule evaluation into testable tasks gave Code0 concrete cases to implement. Reusing the same incident across API and database checks made it easier to compare results. No time savings were measured.
- **Schema review.** Compare API validators, stored fields and tests before treating a difference as a defect. For example, the [run validator](../server/src/validators/simulationValidator.js) constrains delay to integer minutes from 0 to 1440. The stored scenario validates a finite nonnegative acknowledgement delay. Those boundaries differ. The evidence does not establish a historical correction.
- **My development checks.** I ran `npm run lint`, `npm run format:check` and `npm run build` successfully during development. I also inspected the rendered dashboard, engineer management and escalation policy screens. My visual review was separate from the automated browser checks for retries, focus, narrow layouts and reruns.
- **Verification constraints.** Phase 1 recorded two moderate dependency findings and a Nodemon pin to 3.1.11. The subsequent zero-finding audit applies to that run only. Passing tests with installed dependencies cannot certify a clean install.
- **Attribution limits.** The policy API (`2f25856`) and deterministic engine and report persistence (`4e83e6c`) are visible in Git. Available task records do not establish the precise Code0 contribution to those phases. The five entries above use independently identifiable tasks instead.

## Phase 9A documentation audit

Code0 compared the working tree, manifests, example configuration, routes, models, tests, screenshots and Git history against the submission requirements. The workspace suite passed 449 tests in 16 files. This pass used installed dependencies and existing database evidence. It did not install packages, connect to Atlas or repeat the write-based integration harness.

ESLint and the production build passed. Prettier initially flagged only the README. Code0 formatted that file alone with the installed Prettier executable and reran the workspace check successfully. These were Code0’s audit checks, separate from the commands I ran during development.
