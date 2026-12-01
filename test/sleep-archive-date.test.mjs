import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveSleepArchiveDate } from '../src/adapters/telegram/sync-dates.adapter.mjs';

const message = { dateUnix: Math.floor(Date.UTC(2026, 10, 30, 23, 30) / 1000) };

test('sleep archive prefers explicit bedtimeDate over detectedDate', () => {
  const sleep = { bedtime: '22:26', wakeTime: '06:36', bedtimeDate: '2026-11-30', wakeDate: '2026-12-01' };
  const date = resolveSleepArchiveDate(sleep, '2026-11-30', message, { dateEvidence: 'image header: 12月1日' });
  assert.equal(date, '2026-11-30');
});

test('sleep archive uses wakeDate minus one day when bedtimeDate missing', () => {
  const sleep = { bedtime: '22:26', wakeTime: '06:36', bedtimeDate: null, wakeDate: '2026-12-01' };
  const date = resolveSleepArchiveDate(sleep, null, message, { dateEvidence: 'image header: 12月1日' });
  assert.equal(date, '2026-11-30');
});

test('sleep archive extracts bedtime date text when explicit fields missing', () => {
  const sleep = { bedtime: '6/3 23:26', wakeTime: '06:19', bedtimeDate: null, wakeDate: null };
  const msg = { dateUnix: Math.floor(Date.UTC(2026, 5, 4, 8, 0) / 1000) };
  const date = resolveSleepArchiveDate(sleep, null, msg, { dateEvidence: 'image shows 6/3 入睡' });
  assert.equal(date, '2026-06-03');
});

test('sleep archive falls back to wakeTime minus one day', () => {
  const sleep = { bedtime: null, wakeTime: '6/4 06:19', bedtimeDate: null, wakeDate: null };
  const msg = { dateUnix: Math.floor(Date.UTC(2026, 5, 4, 8, 0) / 1000) };
  const date = resolveSleepArchiveDate(sleep, null, msg, { dateEvidence: 'image shows 6/4 醒来' });
  assert.equal(date, '2026-06-03');
});

test('sleep archive returns null when no date evidence available', () => {
  const sleep = { bedtime: '22:26', wakeTime: '06:36', bedtimeDate: null, wakeDate: null };
  const date = resolveSleepArchiveDate(sleep, null, message, { dateEvidence: 'no reliable image date' });
  assert.equal(date, null);
});
