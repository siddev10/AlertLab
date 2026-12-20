export function scanTimeline({ timeline, policySnapshot, acknowledgementMinutes }) {
  const primary = String(policySnapshot.escalationLevels[0].engineerId);
  let engineersNotified = 0;
  let engineersSkipped = 0;
  let timeouts = 0;
  let streak = 0;
  let longestStreak = 0;
  let primarySkip = null;
  let primaryNotified = false;
  let primaryTimeout = false;
  let acknowledgedBy = null;
  for (const { type, engineer } of timeline) {
    const isPrimary = String(engineer) === primary;
    if (type === 'notified') {
      engineersNotified++;
      if (isPrimary) primaryNotified = true;
    } else if (type.startsWith('skipped_')) {
      engineersSkipped++;
      streak = 0;
      if (isPrimary) primarySkip = type;
    } else if (type === 'timeout') {
      timeouts++;
      longestStreak = Math.max(longestStreak, ++streak);
      if (isPrimary && primaryNotified) primaryTimeout = true;
    } else if (type === 'acknowledged') acknowledgedBy = engineer;
  }
  return {
    engineersNotified,
    engineersSkipped,
    timeouts,
    longestStreak,
    primarySkip,
    primaryTimeout,
    acknowledgedBy,
    targetDeltaMinutes: Number.isFinite(acknowledgementMinutes)
      ? policySnapshot.targetMinutes - acknowledgementMinutes
      : null,
  };
}

export function summarizeRisks(risks) {
  const riskBreakdown = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const { severity } of risks) riskBreakdown[severity]++;
  const overallRisk = Object.keys(riskBreakdown).find((key) => riskBreakdown[key] > 0) ?? 'none';
  return { riskBreakdown, overallRisk, riskCount: risks.length };
}

function storedAnalysis(record) {
  if (record.riskAnalysisVersion == null)
    return {
      riskAnalysisAvailable: false,
      overallRisk: null,
      riskCount: null,
      riskBreakdown: null,
    };
  return { riskAnalysisAvailable: true, ...summarizeRisks(record.risks) };
}

export function historyRow(record) {
  const { riskAnalysisAvailable, overallRisk, riskCount } = storedAnalysis(record);
  return { ...reportFields(record), riskAnalysisAvailable, overallRisk, riskCount };
}

function reportFields(record) {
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
export function buildReport(record, metrics = scanTimeline(record)) {
  const { policySnapshot, responderSnapshot } = record;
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

  const { acknowledgedBy, engineersNotified, engineersSkipped, timeouts, targetDeltaMinutes } =
    metrics;
  const summary = {
    ...reportFields(record),
    ...storedAnalysis(record),
    elapsedMinutes: timeline.at(-1)?.elapsedMinutes ?? null,
    acknowledgingEngineer: acknowledgedBy
      ? { engineer: acknowledgedBy, name: names.get(String(acknowledgedBy)) }
      : null,
    engineersNotified,
    engineersSkipped,
    timeouts,
    levelsEvaluated: engineersNotified + engineersSkipped,
    targetDeltaMinutes,
  };
  return { ...record, timeline, summary };
}
