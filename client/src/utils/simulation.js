import { policyPayload } from '@/utils/policy.js';

const ist = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
export function incidentDraft(report, now = new Date()) {
  const instant = new Date(report?.incidentTime ?? now);
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    ist.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  const seconds = report ? ':' + second : '';
  const fraction =
    report && instant.getUTCMilliseconds() ? instant.toISOString().slice(19, 23) : '';
  return {
    incidentName: report?.incidentName ?? '',
    date: [year, month, day].join('-'),
    time: hour + ':' + minute + seconds + fraction,
  };
}

export const presets = {
  immediate: 'Immediate response',
  primary: 'Primary timeout',
  fail: 'All responders fail',
  custom: 'Custom scenario',
};
export function presetResponses(levels, preset) {
  return Object.fromEntries(
    levels.map(({ engineerId }, i) => [
      engineerId,
      {
        response:
          preset === 'fail' || (preset === 'primary' && i === 0) ? 'no_response' : 'acknowledge',
        delayMinutes: preset === 'primary' ? 1 : 0,
      },
    ]),
  );
}
export function matchResponses(levels, previous) {
  return Object.fromEntries(
    levels.map(({ engineerId }) => [
      engineerId,
      previous[engineerId] ?? { response: '', delayMinutes: '' },
    ]),
  );
}

export function changedPolicy(policy, report) {
  if (!report) return false;
  return (
    policy._id !== report.policyId ||
    JSON.stringify(policyPayload(policy)) !==
      JSON.stringify(policyPayload(report.policySnapshot)) ||
    policy.escalationLevels.some(({ engineerId, engineer }) => {
      const old = report.responderSnapshot.find((r) => r.engineer === engineerId);
      return (
        !old ||
        ['name', 'role', 'availability', 'is24x7', 'shiftStart', 'shiftEnd'].some(
          (key) => old[key] !== engineer?.[key],
        )
      );
    })
  );
}

export function canRun(policy) {
  const levels = policy?.escalationLevels;
  return Boolean(
    policy?.isActive &&
    levels?.length &&
    levels.every((l) => l.engineer) &&
    new Set(levels.map((l) => l.engineerId)).size === levels.length,
  );
}
export function simulationInput({ incidentName, date, time }, policy, responses) {
  const errors = {};
  const name = incidentName.trim();
  if (!name || name.length > 150)
    errors.incidentName = 'Enter an incident name of 1–150 characters.';
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    errors.date = 'Enter a valid date.';
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?$/.test(time))
    errors.time = 'Enter a valid time.';
  if (!canRun(policy)) errors.policy = 'Choose a complete active policy.';
  const scenario = (policy?.escalationLevels ?? []).map(({ engineerId: engineer }) => {
    const { response, delayMinutes } = responses[engineer] ?? {};
    if (response === 'no_response') return { engineer, response };
    if (response !== 'acknowledge') errors[engineer] = 'Choose a response for this engineer.';
    else if (!/^\d+$/.test(delayMinutes) || Number(delayMinutes) > 1440)
      errors[engineer] = 'Enter 0–1440 whole minutes.';
    return { engineer, response, delayMinutes: Number(delayMinutes) };
  });
  return {
    errors,
    payload: Object.keys(errors).length
      ? null
      : {
          incidentName: name,
          incidentTime: date + 'T' + time + (time.length === 5 ? ':00' : '') + '+05:30',
          policyId: policy._id,
          scenario,
        },
  };
}

export function onceWhilePending(submit) {
  let pending = false;
  return async (...args) => {
    if (pending) return;
    pending = true;
    try {
      return await submit(...args);
    } finally {
      pending = false;
    }
  };
}
