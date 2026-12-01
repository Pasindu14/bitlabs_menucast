import test from 'node:test';
import assert from 'node:assert/strict';
import { restartWindowKey } from '../public/player/schedule.js';
import { restartClashes } from '../src/lib/restart.ts';

const schedule = (overrides = {}) => ({ enabled: true, timezone: 'Europe/Rome', days: Array.from({ length: 7 }, () => ({ enabled: true, open: '08:00', close: '22:00' })), exceptions: [], restart: { enabled: true, time: '04:00' }, ...overrides });

test('restart window opens at the restart time in the restaurant timezone and lasts 30 minutes', () => {
  // 2026-11-05 is winter time in Rome (UTC+1), so 04:00 Rome = 03:00 UTC.
  assert.equal(restartWindowKey(schedule(), new Date('2026-11-05T02:59:00Z')), null);
  assert.equal(restartWindowKey(schedule(), new Date('2026-11-05T03:00:00Z')), '2026-11-05');
  assert.equal(restartWindowKey(schedule(), new Date('2026-11-05T03:29:00Z')), '2026-11-05');
  assert.equal(restartWindowKey(schedule(), new Date('2026-11-05T03:30:00Z')), null);
});
test('a window crossing midnight keeps the date it started on', () => {
  const value = schedule({ restart: { enabled: true, time: '23:50' } });
  assert.equal(restartWindowKey(value, new Date('2026-11-05T22:55:00Z')), '2026-11-05'); // 23:55 Rome
  assert.equal(restartWindowKey(value, new Date('2026-11-05T23:10:00Z')), '2026-11-05'); // 00:10 Rome, next day
});
test('disabled restart never opens a window; missing settings default to 04:00', () => {
  assert.equal(restartWindowKey(schedule({ restart: { enabled: false, time: '04:00' } }), new Date('2026-11-05T03:05:00Z')), null);
  const legacy = schedule(); delete legacy.restart;
  assert.equal(restartWindowKey(legacy, new Date('2026-11-05T03:05:00Z')), '2026-11-05');
});
test('restart time must fall outside business hours, including overnight hours and holidays', () => {
  assert.deepEqual(restartClashes(schedule()), []);
  assert.deepEqual(restartClashes(schedule({ restart: { enabled: true, time: '12:00' } })).length, 7);
  const overnight = schedule(); overnight.days[5] = { enabled: true, open: '18:00', close: '05:00' };
  assert.deepEqual(restartClashes(overnight), ['Saturday']); // Friday night runs into Saturday 04:00
  assert.deepEqual(restartClashes(schedule({ exceptions: [{ date: '2026-12-31', closed: false, open: '00:00', close: '00:00' }] })), ['2026-12-31']);
  assert.deepEqual(restartClashes(schedule({ enabled: false, restart: { enabled: true, time: '12:00' } })), []);
});
