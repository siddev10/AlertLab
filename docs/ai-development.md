# AI-assisted development of AlertLab

[Back to AlertLab](../README.md) · [Verification history](testing.md)

Code0 contributed to planning, application code, tests and technical documentation. The five activities below come from completed tasks in approved Phase 2, 3 and 6 work records. Each prompt is a **summary**, since the original conversations are unavailable. The commits identify the corresponding implementation. They cannot establish line-by-line authorship or who ran each check.

The project used feature branches. Git attributes the merge commits below to Siddhant Devsale. Approval and integration are documented developer actions. Independent manual verification and developer-authored corrections are left unclaimed unless supported by separate evidence.

## 1. MongoDB startup and readiness

**Objective and prompt summary.** Integrate MongoDB without changing process health. Make connection state observable and keep startup and shutdown testable.

**Code0 contribution.** The Phase 2 work covered [database lifecycle](../server/src/config/database.js), [configuration](../server/src/config/env.js), [readiness](../server/src/routes/ready.js) and isolated [startup tests](../server/tests/database.test.js).

**Issue and decision.** A running HTTP process can be disconnected. Development permits an empty URI, while production requires one. A configured connection must succeed before listening. The readiness route reports the Mongoose state independently of the health route.

**Developer and verification evidence.** The developer requested a fresh Phase 2 plan, approved it and merged PR #1. Four health regressions, nine database tests and two readiness tests passed as part of the 90-test phase suite. Mocked connections do not verify Atlas connectivity.

Implementation `9b811b8` · Merge `2fa5596` · [Readiness tests](../server/tests/ready.test.js)

## 2. Domain schemas and historical consistency

**Objective and prompt summary.** Validate engineer coverage, ordered policy levels and saved simulation outcomes. Preserve the data needed to interpret a report after its source records change.

**Code0 contribution.** Phase 2 included [Engineer](../server/src/models/Engineer.js), [Policy](../server/src/models/Policy.js) and [Simulation](../server/src/models/Simulation.js) validation and model tests.

**Issue and decision.** A valid identifier alone cannot show that a response belongs to the selected policy. The simulation model checks the assignment set against the scenario and responder snapshots. Embedded schemas reuse domain fields. An unacknowledged incident retains a null acknowledgement time.

**Developer and verification evidence.** The developer approved the model work and merged it in PR #1. Phase 2 recorded 32 engineer, 20 policy and 23 simulation model tests. Later disposable database checks compared saved reports after edits and deletions. No dated before-and-after schema audit was available to attribute a particular discrepancy or manual fix.

Implementation `9b811b8` · Merge `2fa5596` · [Snapshot tests](../server/tests/simulation.test.js)

## 3. Engineer management API and policy references

**Objective and prompt summary.** Deliver engineer CRUD on the engineer-management branch with strict request validation, filtering, pagination and regression tests.

**Code0 contribution.** Code0 tasks covered [request schemas](../server/src/validators/engineerValidator.js), [service operations](../server/src/services/engineerService.js), [five endpoints](../server/src/routes/engineerRoutes.js), centralized errors and an updated startup mock.

**Issue and decision.** A partial shift update must leave a valid engineer. Switching to 24×7 clears shift times. Duplicate emails and deletion of assigned engineers return 409. Deactivating a policy does not release its references.

**Developer and verification evidence.** The developer approved Phase 3 and merged PR #2. The phase recorded 131 passing tests, including [HTTP regressions](../server/tests/engineerRoutes.test.js) with mocked writes. The Phase 3 manual walkthrough was marked unrun. Phase 4 separately verified reference protection against disposable MongoDB.

Implementation `57d458e` · Merge `c195425` · Related policy API `2f25856`

## 4. Explainable risk analysis

**Objective and prompt summary.** Evaluate ten deterministic risk rules on a completed simulation and return specific recommendations.

**Code0 contribution.** The Phase 6 tasks added [shared report metrics](../server/src/utils/simulationReport.js), the [risk analyzer](../server/src/services/riskAnalysisService.js) and [rule tests](../server/tests/riskAnalysis.test.js).

**Issue and decision.** Meeting the target can obscure a failed primary response. The eight-minute API fixture now expects a primary timeout and advice even though the run is compliant. Rules retain stable ordering within severity groups and shared advice appears once.

**Developer and verification evidence.** The developer approved the rule work and merged PR #5. The suite grew from 276 to 326 tests. The recorded checks included exact thresholds, skip reasons, ordering, deduplication and unchanged inputs.

Implementation `966bea5` · Merge `a33319f` · [Rule definitions](risk-analysis.md)

## 5. Persisted risk reports and regression verification

**Objective and prompt summary.** Save versioned risk results with the original simulation, keep older reports readable and verify historical isolation using five disposable database scenarios.

**Code0 contribution.** Phase 6 extended the [simulation service](../server/src/services/simulationService.js), report and history responses, [route tests](../server/tests/simulationRoutes.test.js) and [MongoDB verification script](../server/tests/verifyRiskMongo.js).

**Issue and decision.** Empty findings could mean either no detected risk or no analysis in an older record. The analysis version distinguishes those cases. Report retrieval uses saved evidence so current policy changes cannot alter earlier results.

**Developer and verification evidence.** The developer approved the persistence and integration tasks and merged PR #5. The recorded local MongoDB 8.0 run passed scenarios A–E, checked legacy history and compared report detail after a target edit and source deletion. This was separate from Vitest.

Implementation `966bea5` · Merge `a33319f` · [Recorded scenarios](testing.md#phase-6-verification)

## Review and lessons learned

- **Decomposition and efficiency.** Splitting database lifecycle, schema constraints, HTTP behaviour and rule evaluation into testable tasks gave Code0 concrete cases to implement. Reusing the same incident across API and database checks made it easier to compare results. No time savings were measured.
- **Schema review.** Compare API validators, stored fields and tests before treating a difference as a defect. For example, the [run validator](../server/src/validators/simulationValidator.js) constrains delay to integer minutes from 0 to 1440. The stored scenario validates a finite nonnegative acknowledgement delay. Those boundaries differ. The evidence does not establish a historical correction.
- **Human review.** Tests can demonstrate a timing boundary without showing that a user can recover a draft after a failed request. The later browser records cover retries, focus, narrow layouts and reruns. They describe automated browser work and do not establish personal sign-off.
- **Verification constraints.** Phase 1 records two moderate dependency findings and a Nodemon pin to 3.1.11. Its subsequent zero-finding audit applies to that run only. No separate final-audit incident log establishes which dependency failed, whether sandbox restrictions contributed or how it was restored. Passing tests with installed dependencies cannot certify a clean install. Earlier formatting failures and their authors are also unverified.
- **Attribution limits.** The policy API (`2f25856`) and deterministic engine and report persistence (`4e83e6c`) are visible in Git. Available task records do not establish the precise Code0 contribution to those phases. The five entries above use independently identifiable tasks instead.

## Phase 9A documentation audit

Code0 compared the working tree, manifests, example configuration, routes, models, tests, screenshots and Git history against the submission requirements. The workspace suite passed 449 tests in 16 files. This pass used installed dependencies and existing database evidence. It did not install packages, connect to Atlas or repeat the write-based integration harness.

ESLint and the production build passed. Prettier initially flagged only the README. Code0 formatted that file alone with the installed Prettier executable and reran the workspace check successfully. This correction belongs to the documentation pass. It provides no evidence about earlier formatting incidents.
