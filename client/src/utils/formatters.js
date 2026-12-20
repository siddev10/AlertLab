const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export function formatDate(value) {
  return dateTime.format(new Date(value));
}
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
export function formatTime(value) {
  return clock.format(value) + ' IST';
}
export function number(value) {
  return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
}
export function duration(minutes) {
  if (minutes === null) return 'Unacknowledged';
  const value = number(minutes);
  if (minutes > 0 && value === '0') return '<0.1 minutes';
  return value + (value === '1' ? ' minute' : ' minutes');
}
export function percentage(count, total) {
  if (!total) return '—';
  const value = (count / total) * 100;
  if (value > 0 && value < 0.05) return '<0.1%';
  if (count < total && value >= 99.95) return '>99.9%';
  return number(value) + '%';
}
