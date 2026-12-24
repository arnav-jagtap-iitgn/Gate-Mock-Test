/* Scorecard and answer review. */
(async function () {
  'use strict';
  const { esc, store, content, hms } = App;
  const S = Scoring;
  const $ = (id) => document.getElementById(id);

  const attempt = store.results().find((r) => r.id === App.params.get('attempt'));
  let paper;
  try {
    if (!attempt) throw new Error('This attempt is not stored in this browser.');
    paper = await App.loadPaper(attempt.paperId);
  } catch (e) { App.fatal(e); return; }

  const { sections, total, items } = S.scorePaper(paper, attempt.responses);
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0) + '%';
  document.title = 'Scorecard: ' + paper.title;

  /* ---------- scorecard ---------- */
  $('r-title').textContent = paper.title;
  $('r-meta').innerHTML = [
    ['Candidate', esc(attempt.name)], ['Paper', esc(paper.subject)],
    ['Submitted', esc(new Date(attempt.submittedAt).toLocaleString())],
    ['Time taken', hms(attempt.timeTaken) + ' of ' + hms(paper.durationMinutes * 60)]
  ].map((m) => '<div><span>' + m[0] + '</span><b>' + m[1] + '</b></div>').join('');

  $('r-tiles').innerHTML = [
    ['Marks obtained', S.fmt(total.score) + ' <small>/ ' + S.fmt(total.max) + '</small>', 'main'],
    ['Correct', total.correct, 'good'], ['Wrong', total.wrong, 'bad'], ['Not attempted', total.skipped, ''],
    ['Negative marks', total.negative ? '&minus;' + S.fmt(total.negative) : '0', 'bad'],
    ['Accuracy', pct(total.correct, total.correct + total.wrong), '']
  ].map((t) => '<div class="tile ' + t[2] + '"><span>' + t[0] + '</span><b>' + t[1] + '</b></div>').join('');

  $('r-table').innerHTML = '<thead><tr><th class="l">Section</th><th>Questions</th><th>Attempted</th><th>Correct</th><th>Wrong</th><th>Positive</th><th>Negative</th><th>Score</th><th>Time</th></tr></thead><tbody>' +
    sections.concat(total).map((t, i) => '<tr class="' + (i === sections.length ? 'sum' : '') + '"><td class="l">' + esc(t.name) + '</td><td>' + t.questions + '</td><td>' + t.attempted + '</td><td>' + t.correct + '</td><td>' + t.wrong + '</td><td>' +
      S.fmt(t.positive) + '</td><td>' + S.fmt(t.negative) + '</td><td><b>' + S.fmt(t.score) + ' / ' + S.fmt(t.max) + '</b></td><td>' + hms(t.time) + '</td></tr>').join('') + '</tbody>';
  if (total.bonus) $('r-note').textContent = total.bonus + ' question(s) carry marks to all; those marks are included in the positive marks.';

  /* ---------- review ---------- */
  const LABEL = { correct: 'Correct', wrong: 'Wrong', skipped: 'Not attempted', bonus: 'Marks to all' };

  function optionRows(it) {
    const q = it.question, key = q.answer === 'MTA' ? [] : [].concat(q.answer), mine = [].concat(it.answer || []);
    return '<div class="options review">' + q.options.map(function (o, i) {
      const l = S.LETTERS[i], right = key.includes(l), chosen = mine.includes(l);
      const cls = right ? 'right' : chosen && q.answer !== 'MTA' ? 'wrong' : '';
      const tag = (chosen ? '<em>Your answer</em>' : '') + (right ? '<em class="k">Correct answer</em>' : '');
      return '<div class="opt ' + cls + '"><span class="opt-l">(' + l + ')</span><div>' + content(o, paper.id) + '</div>' + tag + '</div>';
    }).join('') + '</div>';
  }

  function card(it, idx) {
    const q = it.question;
    const mine = S.isEmpty(it.answer) ? 'Not answered' : [].concat(it.answer).slice().sort().join(', ');
    return '<article class="rv ' + it.result + '" id="rv-' + idx + '"><header><b>Q.' + App.numberOf(paper, it.s, it.q) + '</b><span>' + esc(paper.sections[it.s].name) + '</span><span>' + q.type + ', ' + S.fmt(q.marks) + (q.marks === 1 ? ' mark' : ' marks') + '</span><span>Time: ' + hms(it.time) + '</span>' +
      '<strong class="badge ' + it.result + '">' + LABEL[it.result] + ' (' + (it.marks > 0 ? '+' : '') + S.fmt(it.marks) + ')</strong></header>' +
      '<div class="rv-body">' + App.questionBody(paper, q) + (q.options ? optionRows(it) : '') +
      '<div class="rv-ans"><span>Your answer: <b>' + esc(mine) + '</b></span><span>Correct answer: <b>' + esc(S.answerLabel(q)) + '</b></span></div>' +
      (q.solution ? '<details><summary>Solution</summary><div class="sol">' + content(q.solution, paper.id) + '</div></details>' : '') + '</div></article>';
  }

  $('r-nav').innerHTML = paper.sections.map((sec, s) => '<div><h4>' + esc(sec.name) + '</h4>' +
    items.map((it, i) => it.s === s ? '<a href="#rv-' + i + '" class="dot ' + it.result + '" title="' + LABEL[it.result] + '">' + App.numberOf(paper, it.s, it.q) + '</a>' : '').join('') + '</div>').join('');
  $('r-list').innerHTML = items.map(card).join('');
  App.renderMath($('r-list'));

  const n = (k) => items.filter((i) => i.result === k).length;
  const filters = [['all', 'All', items.length], ['correct', 'Correct', n('correct')], ['wrong', 'Wrong', n('wrong')], ['skipped', 'Not attempted', n('skipped')]];
  $('r-filter').innerHTML = filters.map((f, i) => '<button type="button" class="btn' + (i ? '' : ' btn-primary') + '" data-f="' + f[0] + '">' + f[1] + ' (' + f[2] + ')</button>').join('');
  function filter(f) {
    $('r-filter').querySelectorAll('button').forEach((x) => x.classList.toggle('btn-primary', x.dataset.f === f));
    items.forEach((it, i) => { $('rv-' + i).hidden = f !== 'all' && it.result !== f; });
  }
  $('r-filter').onclick = (e) => { if (e.target.dataset.f) filter(e.target.dataset.f); };
  $('r-nav').onclick = (e) => { if (e.target.matches('a')) filter('all'); };   // a hidden question cannot be scrolled to
  $('r-print').onclick = () => print();
  $('r-again').href = 'instructions.html?paper=' + paper.id;
})();
