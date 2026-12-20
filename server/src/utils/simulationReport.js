export function historyRow(record) {
  const {
    _id,
    createdAt,
    incidentName,
    incidentTime,
    policyId,
    policySnapshot,
    outcome,
    acknowledgementMinutes,
  } = record;
  const { name: policyName, serviceName, severity, targetMinutes } = policySnapshot;
  return {
    _id,
    createdAt,
    incidentName,
    incidentTime,
    policyId,
    policyName,
    serviceName,
    severity,
    targetMinutes,
    outcome,
    acknowledgementMinutes,
  };
}

// Enrich only the response: each engineer occurs at exactly one snapshot level.
export function buildReport(record) {
  const { policySnapshot, responderSnapshot, acknowledgementMinutes } = record;
  const names = new Map(responderSnapshot.map((entry) => [String(entry.engineer), entry.name]));
  const levels = new Map(
    policySnapshot.escalationLevels.map(({ engineerId, channel }, index) => [
      String(engineerId),
      { level: index + 1, channel },
    ]),
  );
  const timeline = record.timeline.map((event) => {
    if (!event.engineer) return event;
    const id = String(event.engineer);
    return { ...event, engineerName: names.get(id), ...levels.get(id) };
  });

  const ack = timeline.find((event) => event.type === 'acknowledged');
  const engineersNotified = timeline.filter((event) => event.type === 'notified').length;
  const engineersSkipped = timeline.filter((event) => event.type.startsWith('skipped_')).length;
  const summary = {
    ...historyRow(record),
    elapsedMinutes: timeline.at(-1)?.elapsedMinutes ?? null,
    acknowledgingEngineer: ack ? { engineer: ack.engineer, name: ack.engineerName } : null,
    engineersNotified,
    engineersSkipped,
    timeouts: timeline.filter((event) => event.type === 'timeout').length,
    levelsEvaluated: engineersNotified + engineersSkipped,
    targetDeltaMinutes:
      acknowledgementMinutes === null
        ? null
        : policySnapshot.targetMinutes - acknowledgementMinutes,
  };
  return { ...record, timeline, summary };
}
