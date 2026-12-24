/* GATE marking rules. Pure functions, shared by the browser and tools/. */
(function (root) {
  'use strict';

  const LETTERS = 'ABCDEFGHIJ';
  const EPS = 1e-9;

  /** Marks deducted for a wrong answer: 1/3 of the marks for MCQ, 0 for MSQ and NAT. */
  function negativeMarks(q) {
    if (typeof q.negative === 'number') return q.negative;
    return q.type === 'MCQ' ? q.marks / 3 : 0;
  }

  function isEmpty(a) {
    return a === null || a === undefined || a === '' || (Array.isArray(a) && a.length === 0);
  }

  /** NAT keys may be a number, {min,max}, or a list of either. */
  function natRanges(answer) {
    return (Array.isArray(answer) ? answer : [answer]).map(function (r) {
      return typeof r === 'number' ? { min: r, max: r } : r;
    });
  }

  /** MSQ keys are a list of letters, or a list of such lists when the key accepts more than one answer. */
  function msqKeys(answer) {
    return Array.isArray(answer[0]) ? answer : [answer];
  }

  function isCorrect(q, a) {
    if (q.type === 'MCQ') return [].concat(q.answer).includes(a);
    if (q.type === 'MSQ') {
      const mine = a.slice().sort().join();
      return msqKeys(q.answer).some(function (k) { return k.slice().sort().join() === mine; });
    }
    const v = Number(a);
    return natRanges(q.answer).some(function (r) { return v >= r.min - EPS && v <= r.max + EPS; });
  }

  /** -> { result: 'correct' | 'wrong' | 'skipped' | 'bonus', marks } */
  function scoreQuestion(q, a) {
    if (q.answer === 'MTA') return { result: 'bonus', marks: q.marks };
    if (isEmpty(a)) return { result: 'skipped', marks: 0 };
    if (isCorrect(q, a)) return { result: 'correct', marks: q.marks };
    return { result: 'wrong', marks: -negativeMarks(q) };
  }

  function blank(name) {
    return { name: name, questions: 0, attempted: 0, correct: 0, wrong: 0, skipped: 0, bonus: 0,
      positive: 0, negative: 0, score: 0, max: 0, time: 0 };
  }

  /** responses: { "s-q": { answer, time } }, keyed by section and question index. */
  function scorePaper(paper, responses) {
    const total = blank('Total');
    const items = [];
    const sections = paper.sections.map(function (sec, s) {
      const t = blank(sec.name);
      sec.questions.forEach(function (q, i) {
        const r = responses[s + '-' + i] || {};
        const res = scoreQuestion(q, r.answer);
        items.push({ s: s, q: i, question: q, answer: r.answer, time: r.time || 0, result: res.result, marks: res.marks });
        [t, total].forEach(function (x) {
          x.questions++;
          x.max += q.marks;
          x.time += r.time || 0;
          x[res.result]++;
          if (!isEmpty(r.answer)) x.attempted++;
          if (res.marks >= 0) x.positive += res.marks; else x.negative -= res.marks;
          x.score = x.positive - x.negative;
        });
      });
      return t;
    });
    return { sections: sections, total: total, items: items };
  }

  /** 0.333… -> "0.33", 5 -> "5" */
  function fmt(n) {
    const r = Math.round(n * 100) / 100;
    return String(r === 0 ? 0 : r);
  }

  function negativeLabel(q) {
    const n = negativeMarks(q);
    if (!n) return '0';
    const thirds = Math.round(n * 3);
    return Math.abs(thirds - n * 3) < EPS && thirds % 3 ? thirds + '/3' : fmt(n);
  }

  function answerLabel(q) {
    if (q.answer === 'MTA') return 'Marks to all';
    if (q.type === 'MCQ') return [].concat(q.answer).join(' or ');
    if (q.type === 'MSQ') return msqKeys(q.answer).map(function (k) { return k.slice().sort().join(', '); }).join(' or ');
    return natRanges(q.answer).map(function (r) {
      return r.min === r.max ? String(r.min) : r.min + ' to ' + r.max;
    }).join(' or ');
  }

  const api = { LETTERS, negativeMarks, negativeLabel, isEmpty, scoreQuestion, scorePaper, fmt, answerLabel, natRanges, msqKeys };
  root.Scoring = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
