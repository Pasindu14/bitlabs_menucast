import test from 'node:test';
import assert from 'node:assert/strict';
import { isBusinessOpen } from '../public/player/schedule.js';
const schedule = (overrides = {}) => ({ enabled: true, timezone: 'Asia/Colombo', days: Array.from({ length: 7 }, () => ({ enabled: true, open: '08:00', close: '22:00' })), exceptions: [], ...overrides });
test('opening is inclusive, closing exclusive, using restaurant timezone', () => {
  assert.equal(isBusinessOpen(schedule(), new Date('2026-10-30T02:29:00Z')), false);
  assert.equal(isBusinessOpen(schedule(), new Date('2026-10-30T02:30:00Z')), true);
  assert.equal(isBusinessOpen(schedule(), new Date('2026-10-30T16:30:00Z')), false);
});
test('overnight hours carry into next day even if that day has no opening', () => {
  const value = schedule(); value.days = value.days.map(() => ({ enabled: false, open: '08:00', close: '22:00' })); value.days[5] = { enabled: true, open: '18:00', close: '02:00' };
  assert.equal(isBusinessOpen(value, new Date('2026-10-30T19:30:00Z')), true);
  assert.equal(isBusinessOpen(value, new Date('2026-10-30T20:30:00Z')), false);
  assert.equal(isBusinessOpen(value, new Date('2026-10-31T07:00:00Z')), false);
});
test('holiday closure overrides an overnight carry', () => {
  const value = schedule({ exceptions: [{ date: '2026-10-31', closed: true, open: '08:00', close: '22:00' }] }); value.days[5] = { enabled: true, open: '18:00', close: '02:00' };
  assert.equal(isBusinessOpen(value, new Date('2026-10-30T19:30:00Z')), false);
});
test('disabled scheduling always plays; matching times mean 24 hours', () => {
  assert.equal(isBusinessOpen(schedule({ enabled: false }), new Date('2026-10-30T23:30:00Z')), true);
  const value = schedule(); value.days[5].close = '08:00';
  assert.equal(isBusinessOpen(value, new Date('2026-10-30T00:00:00Z')), true);
});
test('daylight saving transition uses local civil time', () => {
  const value = schedule({ timezone: 'America/New_York' }); value.days[0] = { enabled: true, open: '01:00', close: '03:00' };
  assert.equal(isBusinessOpen(value, new Date('2026-11-01T05:30:00Z')), true);
  assert.equal(isBusinessOpen(value, new Date('2026-11-01T06:30:00Z')), true);
  assert.equal(isBusinessOpen(value, new Date('2026-11-01T08:00:00Z')), false);
});
