export const outcomes = {
  compliant: { label: 'Compliant', color: 'var(--color-success)' },
  breached: { label: 'Breached', color: 'var(--color-warning)' },
  unacknowledged: { label: 'Unacknowledged', color: 'var(--color-danger)' },
};

export const risks = {
  critical: { label: 'Critical', color: 'var(--color-danger)' },
  high: { label: 'High', color: '#ff9966' },
  medium: { label: 'Medium', color: 'var(--color-warning)' },
  low: { label: 'Low', color: 'var(--color-accent)' },
  none: { label: 'None', color: 'var(--color-success)' },
};

export function reportRisk(row) {
  return row.riskAnalysisAvailable
    ? risks[row.overallRisk]
    : { label: 'Not analyzed', color: 'var(--color-muted)' };
}
