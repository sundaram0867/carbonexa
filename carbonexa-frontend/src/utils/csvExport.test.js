import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteCsvCell, serializeCsvRows } from './csvExport.js';

test('quotes and neutralizes spreadsheet formulas, including whitespace-prefixed values', () => {
  assert.equal(quoteCsvCell('=1+1'), '"\'=1+1"');
  assert.equal(quoteCsvCell(' \t@SUM(A1:A2)'), '"\' \t@SUM(A1:A2)"');
  assert.equal(quoteCsvCell('=HYPERLINK("https://example.test")'), '"\'=HYPERLINK(""https://example.test"")"');
});

test('preserves numeric cells and valid negative numeric text', () => {
  assert.equal(quoteCsvCell(-12.5), '"-12.5"');
  assert.equal(quoteCsvCell('-12.5'), '"-12.5"');
  assert.equal(quoteCsvCell('-1.2e3'), '"-1.2e3"');
  assert.equal(quoteCsvCell('-cmd|/C calc'), '"\'-cmd|/C calc"');
});

test('serializes rows with the requested line ending', () => {
  assert.equal(
    serializeCsvRows([['name', 'value'], ['ore, north', '=1+1']], '\r\n'),
    `"name","value"\r\n"ore, north","'=1+1"`,
  );
});
