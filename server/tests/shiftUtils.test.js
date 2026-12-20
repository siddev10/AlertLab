import { expect, it } from 'vitest';
import { skipReason, withinShift } from '../src/utils/shiftUtils.js';

it.each([
  ['08:59', false],
  ['09:00', true],
  ['17:59', true],
  ['18:00', false],
])('checks normal coverage at %s IST', (time, expected) => {
  expect(withinShift(Date.parse(`2026-12-20T${time}:59+05:30`), '09:00', '18:00')).toBe(expected);
});

it.each([
  ['21:59', false],
  ['22:00', true],
  ['23:59', true],
  ['00:00', true],
  ['05:59', true],
  ['06:00', false],
])('checks overnight coverage at %s IST', (time, expected) => {
  expect(withinShift(Date.parse(`2026-12-20T${time}:00+05:30`), '22:00', '06:00')).toBe(expected);
});

it('formats UTC as hour 00 in Kolkata', () => {
  expect(withinShift(Date.parse('2026-12-19T18:30:00Z'), '00:00', '01:00')).toBe(true);
});

it.each(['unavailable', 'on_leave'])(
  'does not override %s with continuous coverage',
  (availability) => {
    expect(skipReason({ availability, is24x7: true }, 0)).toBe(availability);
  },
);
