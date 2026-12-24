/* Scorecard and answer review. */
(async function () {
  'use strict';
  const { esc, store, content, hms } = App;
  // Web app URL from tools/google-sheet.gs. The Publish box is hidden if this is empty.
  const PUBLISH_URL = 'https://script.google.com/macros/s/AKfycbyAYXjTUh6T8RCvO92KXNmn3c_tAe3kELgdh32qb4aqAoAbwNoxHjjCBMV2CiGQBZ2p/exec';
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
    const q = it.question, key = q.answer === 'MTA' ? [] : [].concat(q.answer).flat(), mine = [].concat(it.answer || []);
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
  /* ---------- publish, only when the candidate asks ---------- */
  const publishBtn = $('r-publish');
  function drawPublish() {
    $('r-save').hidden = !PUBLISH_URL;
    publishBtn.disabled = Boolean(attempt.published);
    publishBtn.textContent = attempt.published ? 'Published' : 'Publish result';
  }
  function publishData() {
    const no = (it) => App.numberOf(paper, it.s, it.q);
    return {
      id: String(attempt.id), name: attempt.name, paper: paper.code + '-' + paper.year,
      score: total.score, max: total.max, correct: total.correct, wrong: total.wrong, skipped: total.skipped, negative: total.negative,
      aptitude: sections[0].score, subject: total.score - sections[0].score,
      time: hms(attempt.timeTaken), submittedAt: new Date(attempt.submittedAt).getTime(),
      wrongQuestions: items.filter((it) => it.result === 'wrong').map(no).join(', '),
      answers: items.filter((it) => !S.isEmpty(it.answer)).map((it) => no(it) + ':' + [].concat(it.answer).slice().sort().join('')).join(', ')
    };
  }
  publishBtn.onclick = async () => {
    const go = await App.dialog('Publish result', '<p>Your score and analysis will be saved with the site owner.</p>' +
      '<p><b>What is saved:</b> your name (' + esc(attempt.name) + '), paper, score, time taken, date and your answer to each question.</p>', [{ label: 'Publish', value: 'yes', primary: true }, { label: 'Cancel', value: 'no' }]);
    if (go !== 'yes') return;
    publishBtn.disabled = true;
    publishBtn.textContent = 'Publishing...';
    try {
      // A plain-text body, because Apps Script cannot answer the CORS preflight that a JSON content type triggers.
      const res = await fetch(PUBLISH_URL, { method: 'POST', body: JSON.stringify(publishData()), signal: AbortSignal.timeout(30000) });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error);
      attempt.published = true;
      store.setResults(store.results().map((r) => (r.id === attempt.id ? Object.assign(r, { published: true }) : r)));
      drawPublish();
    } catch (e) {
      console.warn(e);
      drawPublish();
      App.dialog('Not published', '<p>The result could not be sent. Check your internet connection and try again. It is still saved in this browser.</p>', [{ label: 'OK', value: 'ok', primary: true }]);
    }
  };
  drawPublish();

  $('r-print').onclick = () => print();
  $('r-again').href = 'instructions.html?paper=' + paper.id;
})();
