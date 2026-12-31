import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function loadEnums() {
  const exports = {};
  const code = ts.transpileModule(
    readFileSync(new URL('../src/constants/enums.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  ).outputText;
  vm.runInNewContext(code, { exports });
  return exports;
}

function loadCalendarMapping() {
  const exports = {};
  const code = ts.transpileModule(
    readFileSync(new URL('../src/api/calendarMapping.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }
  ).outputText;
  const customRequire = (id) => {
    if (id === '../constants/enums') return loadEnums();
    throw new Error(`Unexpected require: ${id}`);
  };
  vm.runInNewContext(code, { exports, require: customRequire, Date, Map, Set, Math, Number, String, Array, Error, Intl, Boolean });
  return exports;
}

test('routineFromDto uses createdAt local date, routine colorTag/categoryId, and normalizes frequencyType', () => {
  const { routineFromDto } = loadCalendarMapping();
  const created = new Date(2026, 11, 10, 14, 49, 28); // 2026-12-10 local
  const item = routineFromDto({
    id: 'r-1',
    title: '30 phút tập trung',
    frequencyType: 'DAILY',
    frequencyConfig: null,
    targetTime: '08:00 AM',
    createdAt: created.toISOString(),
    streakCount: 0,
    maxStreak: 0,
    isActive: true,
    completedToday: false,
  });

  assert.equal(item.year, 2026);
  assert.equal(item.month, 11);
  assert.equal(item.day, 10);
  assert.equal(item.categoryId, 'routine');
  assert.equal(item.colorTag, '#FDD663');
  assert.equal(item.routineFrequencyType, 'DAILY');

  const weekly = routineFromDto({
    id: 'r-2',
    title: 'Weekly review',
    frequencyType: 1,
    frequencyConfig: { daysOfWeek: [1, 3, 5] },
    createdAt: created.toISOString(),
    streakCount: 0,
    maxStreak: 0,
    isActive: true,
  });
  assert.equal(weekly.routineFrequencyType, 'WEEKLY');
  assert.deepEqual(weekly.routineFrequencyConfig, { daysOfWeek: [1, 3, 5] });
});

test('isEventOnDate matches DAILY routines from createdAt onward and excludes earlier dates', () => {
  const { routineFromDto, isEventOnDate } = loadCalendarMapping();
  const created = new Date(2026, 11, 10, 8, 0, 0); // 2026-12-10
  const routine = routineFromDto({
    id: 'r-daily',
    title: 'IELTS',
    frequencyType: 'DAILY',
    createdAt: created.toISOString(),
    streakCount: 0,
    maxStreak: 0,
    isActive: true,
  });

  assert.equal(isEventOnDate(routine, 2026, 11, 9), false);
  assert.equal(isEventOnDate(routine, 2026, 11, 10), true);
  assert.equal(isEventOnDate(routine, 2026, 11, 12), true);
  assert.equal(isEventOnDate(routine, 2026, 11, 13), true);
});

test('isEventOnDate matches WEEKLY and CUSTOM_DAYS routines accurately', () => {
  const { routineFromDto, isEventOnDate } = loadCalendarMapping();
  // 2026-12-10 is Thursday (ISO weekday 4)
  const created = new Date(2026, 11, 10, 8, 0, 0);

  const weeklyWithDays = routineFromDto({
    id: 'r-weekly-days',
    title: 'Gym',
    frequencyType: 'WEEKLY',
    frequencyConfig: { daysOfWeek: [2, 4, 6] }, // Tue, Thu, Sat
    createdAt: created.toISOString(),
    streakCount: 0,
    maxStreak: 0,
    isActive: true,
  });
  assert.equal(isEventOnDate(weeklyWithDays, 2026, 11, 10), true); // Thu
  assert.equal(isEventOnDate(weeklyWithDays, 2026, 11, 11), false); // Fri
  assert.equal(isEventOnDate(weeklyWithDays, 2026, 11, 12), true); // Sat
  assert.equal(isEventOnDate(weeklyWithDays, 2026, 11, 8), false); // Tue before createdAt

  const customInterval = routineFromDto({
    id: 'r-custom',
    title: 'Every 3 days',
    frequencyType: 2,
    frequencyConfig: { intervalDays: 3 },
    createdAt: created.toISOString(),
    streakCount: 0,
    maxStreak: 0,
    isActive: true,
  });
  assert.equal(isEventOnDate(customInterval, 2026, 11, 10), true); // +0
  assert.equal(isEventOnDate(customInterval, 2026, 11, 11), false); // +1
  assert.equal(isEventOnDate(customInterval, 2026, 11, 13), true); // +3
});

test('isEventOnDate matches regular non-routine events only on their exact date', () => {
  const { isEventOnDate } = loadCalendarMapping();
  const ev = {
    id: 1,
    type: 'event',
    title: 'Meeting',
    time: '09:00',
    priority: 'medium',
    year: 2026,
    month: 11,
    day: 13,
  };
  assert.equal(isEventOnDate(ev, 2026, 11, 12), false);
  assert.equal(isEventOnDate(ev, 2026, 11, 13), true);
  assert.equal(isEventOnDate(ev, 2026, 11, 14), false);
});

test('isRecurringEvent identifies recurring events only and excludes routines and one-off events', () => {
  const { isRecurringEvent } = loadCalendarMapping();
  assert.equal(isRecurringEvent({ type: 'event', seriesId: 's-1', frequency: undefined }), true);
  assert.equal(isRecurringEvent({ type: 'event', seriesId: undefined, frequency: 'Hàng ngày' }), true);
  assert.equal(isRecurringEvent({ type: 'event', seriesId: undefined, frequency: 'Hàng tuần' }), true);
  assert.equal(isRecurringEvent({ type: 'event', seriesId: undefined, frequency: 'Một lần' }), false);
  assert.equal(isRecurringEvent({ type: 'event', seriesId: undefined, frequency: undefined }), false);
  assert.equal(isRecurringEvent({ type: 'routine', seriesId: 's-1', frequency: 'Hàng ngày' }), false);
  assert.equal(isRecurringEvent(null), false);
});
