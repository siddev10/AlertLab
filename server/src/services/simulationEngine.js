import { skipReason } from '../utils/shiftUtils.js';

const skipDescriptions = {
  unavailable: 'unavailable',
  on_leave: 'on leave',
  off_shift: 'outside working hours',
};

const outcomes = {
  compliant: 'Acknowledged within the target.',
  breached: 'Acknowledged after the target.',
  unacknowledged: 'All levels exhausted without acknowledgement.',
};

// Inputs are validated snapshots with string IDs. Only policy order drives traversal.
export function simulate({ incidentTime, policySnapshot, responderSnapshot, scenario }) {
  const start = Date.parse(incidentTime);
  const engineers = new Map(responderSnapshot.map((entry) => [entry.engineer, entry]));
  const responses = new Map(scenario.map((entry) => [entry.engineer, entry]));
  const timeline = [];
  let elapsedMinutes = 0;
  let acknowledgementMinutes = null;
  let outcome = 'unacknowledged';

  function now() {
    return start + elapsedMinutes * 60_000;
  }

  function record(type, description, engineer) {
    const event = { type, timestamp: new Date(now()).toISOString(), elapsedMinutes, description };
    if (engineer) event.engineer = engineer;
    timeline.push(event);
  }

  record('incident_triggered', 'Incident triggered.');
  for (const { engineerId, timeoutMinutes, channel } of policySnapshot.escalationLevels) {
    const engineer = engineers.get(engineerId);
    const reason = skipReason(engineer, now());
    if (reason) {
      record(
        'skipped_' + reason,
        `Skipped ${engineer.name}: ${skipDescriptions[reason]}.`,
        engineerId,
      );
      continue;
    }

    record('notified', `Notified ${engineer.name} via ${channel}.`, engineerId);
    const { response, delayMinutes } = responses.get(engineerId);
    if (response === 'acknowledge' && delayMinutes <= timeoutMinutes) {
      elapsedMinutes += delayMinutes;
      acknowledgementMinutes = elapsedMinutes;
      record('acknowledged', `${engineer.name} acknowledged the incident.`, engineerId);
      outcome = elapsedMinutes <= policySnapshot.targetMinutes ? 'compliant' : 'breached';
      break;
    }

    elapsedMinutes += timeoutMinutes;
    record(
      'timeout',
      `No acknowledgement from ${engineer.name} within ${timeoutMinutes} min.`,
      engineerId,
    );
  }
  record('outcome', outcomes[outcome]);
  return { timeline, outcome, acknowledgementMinutes, elapsedMinutes };
}
