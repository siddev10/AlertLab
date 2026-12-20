# Simulation risk analysis

Version 1 explains a single simulation. A compliant outcome answers whether someone acknowledged in time. Findings explain where the policy could still fail. They are heuristics, with no probability estimate, numeric score or automatic policy changes.

## Rules

| ID  | Code                    | Severity | Evidence                                                                        | Suggested action                    |
| --- | ----------------------- | -------- | ------------------------------------------------------------------------------- | ----------------------------------- |
| R01 | UNACKNOWLEDGED          | critical | Escalation exhausted all levels                                                 | Add a backup                        |
| R02 | TARGET_BREACH           | high     | Finite acknowledgement strictly after target                                    | Move a faster responder earlier     |
| R03 | ALL_LEVELS_SKIPPED      | critical | Every level skipped and nobody notified                                         | Ensure incident window coverage     |
| R04 | SINGLE_LEVEL            | high     | One configured level                                                            | Add a backup                        |
| R05 | TIMEOUT_BUDGET_EXCEEDED | medium   | Sum of all configured timeouts exceeds target                                   | Shorten timeouts                    |
| R06 | PRIMARY_SKIPPED         | medium   | First assigned engineer unavailable, on leave or off shift at notification time | Adjust primary coverage             |
| R07 | MULTIPLE_SKIPS          | medium   | At least two recorded skips                                                     | Review shifts and leave             |
| R08 | NEAR_TARGET             | low      | Compliant acknowledgement at 90–100% of target, inclusive                       | Escalate earlier                    |
| R09 | PRIMARY_TIMEOUT         | medium   | First assigned engineer notified and timed out                                  | Review primary coverage and timeout |
| R10 | CONSECUTIVE_TIMEOUTS    | high     | Longest timeout streak at least two                                             | Check delivery channels             |

The [analyzer](../server/src/services/riskAnalysisService.js) checks rules in ID order. It emits each code once, grouped by critical, high, medium and low, preserving rule order within each group. Advice follows that order with repeated text removed. R01 and R04 share one recommendation. Use codes to identify findings rather than indexing into advice.

## Interpreting the evidence

- With 5 and 3 minute timeouts and a 10 minute target, a primary timeout followed by a 3 minute response is compliant at minute 8. R09 still reports medium risk. With a 6 minute target the same timeline triggers R02, R05 and R09.
- R05 includes skipped and unvisited levels. It describes a possible delay even if the first responder acknowledges immediately. R07 and R10 only count observed events. Notifications between timeouts preserve a streak and a skip ends it.
- R08 compares ten times the acknowledgement minutes with nine times the target without rounding. At exactly the target the outcome stays compliant. Exhaustion has a null acknowledgement even if the elapsed duration exceeds the target.
- The primary is the first policy assignment, including when skipped. Scenario order and the first person actually notified cannot change that identity.

## Storage and cost

The [service](../server/src/services/simulationService.js) stores version 1, findings and advice with the original snapshots. Reads summarize those findings without running the rules again. Unversioned reports keep their arrays with unknown risk totals. A versioned empty result has overall risk `none`. See the [API contract](./api-documentation.md#simulations) and [verification results](./testing.md#phase-6-verification).

For n configured levels and timeline events combined and r rules, scanning, applying rules and collecting ordered unique results take expected O(n + r) time. Analysis uses O(r) additional space including output. Enriching the full report also takes O(n) space.
