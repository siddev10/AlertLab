# Incident acknowledgement simulation

A policy can list multiple responders yet leave an incident unacknowledged. Given an incident instant, an ordered policy and one hypothetical response per engineer, determine **who acknowledges, when, and whether the target is met**. This is not a prediction of resolution time.

## Execution

The [service](../server/src/services/simulationService.js) validates the selected active policy, fetches all assigned engineers together and checks the scenario against the complete assignment set. It converts IDs to strings and supplies detached snapshots to the [pure engine](../server/src/services/simulationEngine.js). The engine indexes responders and responses by ID and traverses only the policy array. Neither database order nor scenario order decides priority.

```text
elapsed = 0; acknowledgement = null; outcome = unacknowledged
record incident_triggered
for level in policy order:
    engineer = responders[level.engineerId]
    reason = check availability and shift at incident + elapsed minutes
    if reason:
        record skipped_<reason>
        continue
    record notified
    response = scenarioById[level.engineerId]
    if response is acknowledge and delay <= level.timeout:
        elapsed += delay
        acknowledgement = elapsed
        record acknowledged
        outcome = compliant if elapsed <= target else breached
        break
    elapsed += level.timeout
    record timeout
record outcome
return timeline, elapsed, acknowledgement, outcome
```

```mermaid
flowchart TD
  A[Trigger at minute zero] --> B{Another level?}
  B -->|No| C[Unacknowledged]
  B -->|Yes| D{Available and covered now?}
  D -->|No| E[Record skip without waiting] --> B
  D -->|Yes| F[Notify] --> G{Acknowledges by timeout?}
  G -->|No| H[Advance by timeout and record it] --> B
  G -->|Yes| I[Advance by delay and record acknowledgement]
  I --> J{Elapsed at or below target?}
  J -->|Yes| K[Compliant]
  J -->|No| L[Breached]
  C --> M[Record final outcome]
  K --> M
  L --> M
  M --> N[Service saves snapshots and timeline]
```

## Virtual time and coverage

Each timestamp is `incidentEpochMs + elapsedMinutes * 60000`. Minutes are relative to each notification for delays and timeouts, but relative to the incident for the target. No actual clocks or timers drive the loop. UTC instants handle date and year changes. Events are appended, not sorted: a timeout may share its timestamp with several skips and a notification.

[Shift checks](../server/src/utils/shiftUtils.js) convert each notification instant with `Intl.DateTimeFormat`, Asia/Kolkata and the h23 cycle (midnight is 00:00, not 24:00). Zero-padded HH:mm strings allow ordered comparisons. Availability must be `available` even for 24×7 coverage. Otherwise record `skipped_unavailable` or `skipped_on_leave`. For scheduled engineers:

- Day: start ≤ time < end. 09:00 is included and 18:00 excluded for 09:00–18:00.
- Overnight: time ≥ start **or** time < end. 22:00–06:00 covers midnight but not 06:00.
- A miss records `skipped_off_shift`. Never wait for a future shift. Once notified, a responder may acknowledge within the full timeout even after leaving shift.

A late acknowledgement never re-enters the simulation. Reaching the target does not stop escalation. The first accepted acknowledgement ends it, including at minute zero. Exhaustion always means null acknowledgement, even if all levels were skipped.

## Worked examples

1. **Overnight handoff.** At 23:58 IST, Sam does not respond within five minutes. Lee is notified at 00:03 and acknowledges three minutes later at 00:06. Elapsed 8, target 10, compliant with 2 minutes remaining. See the [actual request and full response](./api-documentation.md#post-simulationsrun).
2. **Shift opens.** At 08:58 IST, the primary times out after five minutes. A backup starting at 09:00 is eligible at 09:03 and acknowledges at 09:04. With a six-minute target this is exactly compliant.
3. **Late primary.** A seven-minute delay against a five-minute timeout is ignored. The backup takes two minutes. Only the backup acknowledges, at minute 7; a six-minute target is breached by one.
4. **No coverage.** An unavailable 24×7 engineer and an off-shift backup are skipped. Elapsed is 0 and acknowledgement is null, not an immediate success.

## Storage, cost and limits

The service saves one simulation document after calculation. The existing event type is free text; the final `outcome` event describes the result and the document's outcome field is authoritative. Unique assignments allow [report formatting](../server/src/utils/simulationReport.js) to derive names, levels and channels from the snapshots without a migration or live joins. After escalation ends, the service scans events in insertion order and applies [ten risk rules](./risk-analysis.md). The analysis reuses the same counters and margin as the summary. It writes version 1, findings and advice in the same insert without changing event timing or outcome. No rerun is required to read history. IDs and creation metadata are generated at persistence time, not by the algorithm.

For n levels, building maps, traversal, and formatting take **O(n) expected time and O(n) space**, including at most 2n + 2 events. A successful run uses one policy read, one batched engineer read and one insert. History search and sorting are separate database costs; literal substring scans may become expensive on large histories.

The engine supports 1–10 distinct, sequential assignments, fixed availability, one daily shift or 24×7 coverage, one timezone and deterministic whole-minute decisions. It does not model delivery latency, parallel paging, rota changes, real notifications or resolution. Policy and engineer reads are separate, not a transaction: concurrent edits can affect which versions are captured. The saved document preserves what was used. Reports are read-only through the API, not protected against direct database writes.
