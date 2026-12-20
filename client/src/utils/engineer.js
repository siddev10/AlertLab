export const roles = Object.fromEntries(
  [
    'DevOps Engineer',
    'Site Reliability Engineer',
    'Cloud Engineer',
    'Backend Engineer',
    'Engineering Manager',
  ].map((role) => [role, role]),
);
export const availability = {
  available: 'Available',
  unavailable: 'Unavailable',
  on_leave: 'On leave',
};
export const tones = {
  available: 'text-success',
  unavailable: 'text-danger',
  on_leave: 'text-warning',
};
export const blankEngineer = {
  name: '',
  email: '',
  role: '',
  availability: 'available',
  is24x7: false,
  shiftStart: '',
  shiftEnd: '',
};
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const email =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;
export function shift({ is24x7, shiftStart: start, shiftEnd: end }) {
  if (is24x7) return '24×7';
  if (!start || !end) return 'Shift unknown';
  return start + '–' + end + (start > end ? ' · Overnight' : '');
}
export function engineerPayload(form, original) {
  const { name, role, availability, is24x7, shiftStart, shiftEnd } = form;
  const data = {
    name: name.trim(),
    email: form.email.trim().toLowerCase(),
    role,
    availability,
    is24x7,
    ...(!is24x7 && { shiftStart, shiftEnd }),
  };
  return Object.fromEntries(
    Object.entries(data).filter(([key, value]) => value !== original?.[key]),
  );
}
export function engineerErrors(form) {
  const data = engineerPayload(form);
  const errors = {};
  if (data.name.length < 2 || data.name.length > 80) errors.name = 'Enter 2–80 characters.';
  if (!email.test(data.email)) errors.email = 'Enter a valid email address.';
  if (!Object.hasOwn(roles, data.role)) errors.role = 'Choose a role.';
  if (!Object.hasOwn(availability, data.availability)) errors.availability = 'Choose availability.';
  if (!data.is24x7) {
    if (!time.test(data.shiftStart)) errors.shiftStart = 'Enter the shift start.';
    if (!time.test(data.shiftEnd)) errors.shiftEnd = 'Enter the shift end.';
    else if (data.shiftStart === data.shiftEnd) errors.shiftEnd = 'Start and end must differ.';
  }
  return errors;
}
