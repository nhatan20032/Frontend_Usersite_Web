import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function loadAppointmentTime() {
  const exports = {};
  const code = ts.transpileModule(
    readFileSync(new URL('../src/utils/appointmentTime.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }
  ).outputText;
  vm.runInNewContext(code, { exports, Math, Number, String, Array, RegExp, NaN });
  return exports;
}

test('parseFlexibleTime supports 24h, 12h, h-separator, dot-separator, compact 4-digit, and rejects invalid', () => {
  const { parseFlexibleTime, format24h, format12h } = loadAppointmentTime();

  assert.equal(parseFlexibleTime('12h14'), 12 * 60 + 14);
  assert.equal(parseFlexibleTime('12:14'), 12 * 60 + 14);
  assert.equal(parseFlexibleTime('12.14'), 12 * 60 + 14);
  assert.equal(parseFlexibleTime('1214'), 12 * 60 + 14);
  assert.equal(parseFlexibleTime('12:14 PM'), 12 * 60 + 14);
  assert.equal(parseFlexibleTime('12:14 AM'), 14);
  assert.equal(parseFlexibleTime('12h14 pm'), 12 * 60 + 14);
  assert.equal(parseFlexibleTime('9h'), 9 * 60);
  assert.equal(parseFlexibleTime('9 pm'), 21 * 60);
  assert.equal(parseFlexibleTime('00:00'), 0);
  assert.equal(parseFlexibleTime('23:59'), 23 * 60 + 59);

  assert.ok(Number.isNaN(parseFlexibleTime('25:00')));
  assert.ok(Number.isNaN(parseFlexibleTime('12:99')));
  assert.ok(Number.isNaN(parseFlexibleTime('13:00 PM')));
  assert.ok(Number.isNaN(parseFlexibleTime('abc')));
  assert.ok(Number.isNaN(parseFlexibleTime('')));

  assert.equal(format24h(12 * 60 + 14), '12:14');
  assert.equal(format12h(12 * 60 + 14), '12:14 PM');
  assert.equal(format12h(0), '12:00 AM');
});
