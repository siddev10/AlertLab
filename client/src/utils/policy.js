import { risks } from '@/constants/status.js';
export const severities = Object.fromEntries(
  ['critical', 'high', 'medium', 'low'].map((key) => [key, risks[key].label]),
);
export const channels = { email: 'Email', slack: 'Slack', phone: 'Phone', sms: 'SMS' };
export const activeLabels = { true: 'Active', false: 'Inactive' };
export const maxLevels = 10;
export function newLevel(key) {
  return { key, engineerId: '', engineer: null, channel: 'slack', timeoutMinutes: '5' };
}
export function policyDraft(policy) {
  if (!policy)
    return {
      name: '',
      serviceName: '',
      severity: 'high',
      isActive: true,
      targetMinutes: '15',
      escalationLevels: [newLevel(0)],
    };
  return {
    ...policy,
    escalationLevels: policy.escalationLevels.map((level, key) => ({ ...level, key })),
  };
}
export function changeOrder(levels, index, destination) {
  if (
    (destination === null && levels.length === 1) ||
    destination < 0 ||
    destination >= levels.length
  )
    return levels;
  const next = [...levels];
  const [level] = next.splice(index, 1);
  if (destination !== null) next.splice(destination, 0, level);
  return next;
}
function minutes(value, max) {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max;
}
export function policyErrors(form) {
  const errors = {};
  if (form.name.trim().length < 3 || form.name.trim().length > 100)
    errors.name = 'Enter 3–100 characters.';
  if (!form.serviceName.trim() || form.serviceName.trim().length > 100)
    errors.serviceName = 'Enter 1–100 characters.';
  if (!Object.hasOwn(severities, form.severity)) errors.severity = 'Choose a severity.';
  if (!minutes(form.targetMinutes, 1440)) errors.targetMinutes = 'Enter 1–1440 whole minutes.';
  const levels = form.escalationLevels;
  if (!levels.length || levels.length > maxLevels) errors.levels = 'Use 1–10 escalation levels.';
  const used = new Set();
  for (const { key, engineerId, engineer, channel, timeoutMinutes } of levels) {
    const id = engineerId.toLowerCase();
    if (!/^[a-f\d]{24}$/.test(id) || !engineer)
      errors['engineer' + key] = 'Select an existing engineer.';
    else if (used.has(id)) errors['engineer' + key] = 'Choose a different engineer.';
    used.add(id);
    if (!minutes(timeoutMinutes, 120)) errors['timeout' + key] = 'Enter 1–120 whole minutes.';
    if (!Object.hasOwn(channels, channel)) errors['channel' + key] = 'Choose a channel.';
  }
  return errors;
}
export function policyPayload({
  name,
  serviceName,
  isActive,
  severity,
  targetMinutes,
  escalationLevels,
}) {
  return {
    name: name.trim(),
    serviceName: serviceName.trim(),
    isActive,
    severity,
    targetMinutes: Number(targetMinutes),
    escalationLevels: escalationLevels.map(({ engineerId, channel, timeoutMinutes }) => ({
      engineerId,
      channel,
      timeoutMinutes: Number(timeoutMinutes),
    })),
  };
}
export function summarize({ escalationLevels: levels, targetMinutes }) {
  const selected = levels.map((l) => l.engineer).filter(Boolean);
  const available = selected.filter((e) => e.availability === 'available').length;
  const unavailable = selected.length - available;
  const total = levels.every((l) => minutes(l.timeoutMinutes, 120))
    ? levels.reduce((n, l) => n + Number(l.timeoutMinutes), 0)
    : null;
  const target = minutes(targetMinutes, 1440) ? Number(targetMinutes) : null;
  const warnings = [];
  if (levels.length === 1) warnings.push('Only one level. There is no backup responder.');
  if (target && total > target)
    warnings.push('Configured waiting time exceeds the acknowledgement target.');
  if (levels[0]?.engineer && levels[0].engineer.availability !== 'available')
    warnings.push('The primary responder is unavailable or on leave.');
  if (selected.length && !available) warnings.push('No selected responder is marked available.');
  if (unavailable >= 2) warnings.push('Multiple responders are unavailable or on leave.');
  return {
    total,
    target,
    available,
    unavailable,
    selected: selected.length,
    warnings,
    used: [...new Set(levels.map((l) => channels[l.channel]))],
  };
}
