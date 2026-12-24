#!/usr/bin/env node
/* Checks the marking rules and the calculator.  Usage: node tools/test.js */
'use strict';
const assert = require('assert');
const S = require('../assets/js/scoring.js');
const { Engine } = require('../assets/js/calculator.js');

const mark = (q, a) => { const r = S.scoreQuestion(q, a); return r.result + ' ' + S.fmt(r.marks); };
const mcq1 = { type: 'MCQ', marks: 1, answer: 'B' }, mcq2 = { type: 'MCQ', marks: 2, answer: ['A', 'C'] };
const msq = { type: 'MSQ', marks: 2, answer: ['A', 'C'] }, nat = { type: 'NAT', marks: 1, answer: { min: 1.6, max: 1.62 } };
const either = { type: 'MSQ', marks: 2, answer: [['A', 'D'], ['A', 'C', 'D']] };
[
  [mcq1, 'B', 'correct 1'], [mcq1, 'A', 'wrong -0.33'], [mcq1, null, 'skipped 0'],
  [mcq2, 'C', 'correct 2'], [mcq2, 'B', 'wrong -0.67'],
  [msq, ['C', 'A'], 'correct 2'], [msq, ['A'], 'wrong 0'], [msq, ['A', 'B', 'C'], 'wrong 0'], [msq, [], 'skipped 0'],
  [either, ['D', 'A'], 'correct 2'], [either, ['A', 'C', 'D'], 'correct 2'], [either, ['A', 'C'], 'wrong 0'], [either, ['A', 'B', 'C', 'D'], 'wrong 0'],
  [nat, '1.6', 'correct 1'], [nat, '1.62', 'correct 1'], [nat, '1.63', 'wrong 0'], [nat, '', 'skipped 0'],
  [{ type: 'NAT', marks: 1, answer: 0 }, '0', 'correct 1'], [{ type: 'NAT', marks: 1, answer: -5 }, '-5.0', 'correct 1'],
  [{ type: 'MCQ', marks: 1, answer: 'MTA' }, null, 'bonus 1']
].forEach(([q, a, want]) => assert.strictEqual(mark(q, a), want));
assert.strictEqual(S.negativeLabel(mcq1), '1/3');
assert.strictEqual(S.negativeLabel(mcq2), '2/3');
assert.strictEqual(S.negativeLabel(msq), '0');
assert.strictEqual(S.answerLabel(msq), 'A, C');
assert.strictEqual(S.answerLabel(either), 'A, D or A, C, D');

[
  ['2 + 3 * 4 =', '14'], ['( 2 + 3 ) * 4 =', '20'], ['1 0 - 4 - 3 =', '3'], ['2 ^ 1 0 =', '1024'],
  ['3 0 sin', '0.5'], ['1 8 0 sin', '0'], ['9 0 tan', 'Invalid Input'], ['rad pi cos', '-1'], ['1 asin', '90'],
  ['5 fact', '120'], ['8 logbase 2 =', '3'], ['2 7 yroot 3 =', '3'], ['5 Exp 3 =', '5000'], ['5 Exp 3 neg =', '0.005'],
  ['1 / 0 =', 'Invalid Input'], ['1 / 0 = C 7 + 1 =', '8'], ['. 1 + . 2 =', '0.3'], ['5 0 percent', '0.5'],
  ['1 7 mod 5 =', '2'], ['5 + * 3 =', '15'], ['2 ( 3 + 4 ) =', '14'], ['( ( 1 + 2 ) * 3', '3'], ['( ( 1 + 2 ) * 3 =', '9'],
  ['9 sqrt + 1 =', '4'], ['- 5 + 2 =', '-3'], ['( - 5 ) sqr', '25'], ['0 neg 5', '-5'], ['1 2 3 back', '12'],
  ['7 MS C 2 * MR =', '14'], ['2 + 3 = 4', '4'], ['2 + 3 = * 4 =', '20'], ['e ln', '1'], ['1 0 0 log', '2']
].forEach(([keys, want]) => {
  const c = new Engine();
  keys.split(' ').forEach((k) => c.press(k));
  assert.strictEqual(c.display, want, keys);
});
console.log('OK: marking rules and calculator');
