const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});

export function withinShift(timestamp, start, end) {
  // Validated, zero-padded HH:mm strings sort in time order, including 00:00.
  const time = clock.format(timestamp);
  return start < end ? time >= start && time < end : time >= start || time < end;
}

export function skipReason(engineer, timestamp) {
  if (engineer.availability !== 'available') return engineer.availability;
  if (engineer.is24x7 || withinShift(timestamp, engineer.shiftStart, engineer.shiftEnd))
    return null;
  return 'off_shift';
}
