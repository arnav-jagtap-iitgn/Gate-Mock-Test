/* The test screen. */
(async function () {
  'use strict';
  const { esc, store, content, questionBody, numberOf, statusOf, countStatus, dialog, chip, STATUS } = App;
  const S = Scoring;
  const $ = (id) => document.getElementById(id);

  let paper;
  try { paper = await App.loadPaper(App.params.get('paper')); } catch (e) { App.fatal(e); return; }

  const attempt = store.active(paper.id);
  if (!attempt) { location.replace('instructions.html?paper=' + paper.id); return; }

  // The paper may have been edited since this attempt began.
  if (!paper.sections[attempt.s] || !paper.sections[attempt.s].questions[attempt.q]) attempt.s = attempt.q = 0;

  let working = null;       // the on-screen answer, not yet saved
  let finished = false;
  let lastTick = Date.now();

  const cur = () => paper.sections[attempt.s].questions[attempt.q];
  const resp = (s = attempt.s, q = attempt.q) => (attempt.responses[s + '-' + q] ||= { visited: false, marked: false, answer: null, time: 0 });
  const save = () => { if (!finished) store.setActive(paper.id, attempt); };

  /* ---------- static parts ---------- */
  document.title = paper.title;
  $('exam-title').textContent = paper.title;
  $('paper-name').textContent = paper.subject;
  $('cand-name').textContent = attempt.name;

  // Fetch every figure now, so none arrives late while a question is being answered.
  for (const m of App.content(JSON.stringify(paper).replace(/\\"/g, '"'), paper.id).matchAll(/<img\b[^>]*?\bsrc=["']([^"']+)/g)) new Image().src = m[1];

  /* ---------- drawing ---------- */
  function drawSections() {
    $('sections').innerHTML = paper.sections.map(function (sec, s) {
      const c = countStatus(paper, s, attempt.responses);
      return '<div class="tab-wrap"><button type="button" class="tab ' + (s === attempt.s ? 'on' : '') + '" data-s="' + s + '">' + esc(sec.name) + ' <i>i</i></button>' +
        '<div class="tab-tip"><b>' + esc(sec.name) + '</b>' + ['a', 'na', 'nv', 'm', 'am'].map((k) => '<div>' + chip(k, c[k]) + STATUS[k].replace('&', '&amp;') + '</div>').join('') + '</div></div>';
    }).join('');
  }

  function drawPalette() {
    const c = countStatus(paper, attempt.s, attempt.responses);
    $('legend').innerHTML = ['a', 'na', 'nv', 'm', 'am'].map((k) =>
      '<div class="lg-' + k + '">' + chip(k, c[k]) + '<span>' + STATUS[k].replace('&', '&amp;') + (k === 'am' ? ' (will be considered for evaluation)' : '') + '</span></div>').join('');
    $('pal-section').textContent = paper.sections[attempt.s].name;
    $('palette').innerHTML = paper.sections[attempt.s].questions.map(function (q, i) {
      const st = statusOf(attempt.responses[attempt.s + '-' + i]);
      return '<button type="button" class="chip ' + st + (i === attempt.q ? ' cur' : '') + '" data-q="' + i + '" aria-label="Question ' + numberOf(paper, attempt.s, i) + ', ' + esc(STATUS[st]) + '">' + numberOf(paper, attempt.s, i) + '</button>';
    }).join('');
  }

  const TYPE = { MCQ: 'Multiple Choice Question (MCQ)', MSQ: 'Multiple Select Question (MSQ)', NAT: 'Numerical Answer Type (NAT)' };

  function drawQuestion() {
    const q = cur();
    $('q-type').textContent = 'Question Type: ' + TYPE[q.type];
    $('q-marks').innerHTML = 'Marks for correct answer: <b class="pos">' + S.fmt(q.marks) + '</b> | Negative Marks: <b class="neg">' + S.negativeLabel(q) + '</b>';
    $('q-no').textContent = 'Question No. ' + numberOf(paper, attempt.s, attempt.q);
    let html = questionBody(paper, q);
    if (q.type === 'NAT') {
      const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-'];
      html += '<div class="nat"><input id="nat" readonly autocomplete="off" aria-label="Your answer">' +
        '<div class="pad"><button type="button" class="wide" data-n="back">Backspace</button>' +
        keys.map((k) => '<button type="button" data-n="' + k + '">' + k + '</button>').join('') +
        '<div class="pad-arrows"><button type="button" data-n="left" aria-label="Move left">&larr;</button><button type="button" data-n="right" aria-label="Move right">&rarr;</button></div>' +
        '<button type="button" class="wide" data-n="clear">Clear All</button></div></div>';
    } else {
      html += '<div class="options">' + q.options.map((o, i) =>
        '<label class="opt"><input type="' + (q.type === 'MCQ' ? 'radio' : 'checkbox') + '" name="opt" value="' + S.LETTERS[i] + '"><span class="opt-l">(' + S.LETTERS[i] + ')</span><div>' + content(o, paper.id) + '</div></label>').join('') + '</div>';
    }
    $('question').innerHTML = html;
    App.renderMath($('question'));
    showAnswer();
  }

  function showAnswer() {
    if (cur().type === 'NAT') { $('nat').value = working || ''; return; }
    document.querySelectorAll('.opt input').forEach((i) => { i.checked = [].concat(working || []).includes(i.value); });
  }

  /* ---------- moving about ---------- */
  function go(s, q) {
    attempt.s = s; attempt.q = q;
    const r = resp();
    r.visited = true;
    working = Array.isArray(r.answer) ? r.answer.slice() : r.answer;
    save();
    drawSections(); drawPalette(); drawQuestion();
    $('scroll').scrollTop = 0;
  }

  async function next() {
    if (attempt.q + 1 < paper.sections[attempt.s].questions.length) return go(attempt.s, attempt.q + 1);
    if (attempt.s + 1 < paper.sections.length) return go(attempt.s + 1, 0);
    go(attempt.s, attempt.q);
    const v = await dialog('Last question', '<p>You have reached the last question of the test. Do you want to go to the first question again?</p>',
      [{ label: 'Yes', value: 'yes', primary: true }, { label: 'No', value: 'no' }]);
    if (v === 'yes' && !finished) go(0, 0);
  }

  async function commit(marked) {
    if (cur().type === 'NAT' && working && !/^-?(\d+\.?\d*|\.\d+)$/.test(working)) {
      await dialog('Invalid answer', '<p>Please enter a valid number.</p>', [{ label: 'OK', value: 'ok', primary: true }]);
      return;
    }
    const r = resp();
    r.answer = S.isEmpty(working) ? null : working;
    r.marked = marked;
    next();
  }

  $('save-next').onclick = () => commit(false);
  $('mark-next').onclick = () => commit(true);
  $('clear').onclick = function () {
    working = null;
    Object.assign(resp(), { answer: null, marked: false });
    save(); showAnswer(); drawSections(); drawPalette();
  };
  $('sections').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) go(+b.dataset.s, 0); };
  $('palette').onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) go(attempt.s, +b.dataset.q); };
  $('collapse').onclick = function () {
    const c = document.body.classList.toggle('no-side');
    this.textContent = c ? '<' : '>';
  };

  if (innerWidth <= 760) $('collapse').click();      // on phones the palette would cover the question

  /* ---------- answering ---------- */
  $('question').addEventListener('click', function (e) {
    if (e.target.matches('input[type=radio]')) {
      working = working === e.target.value ? null : e.target.value;      // second click deselects
      showAnswer();
    } else if (e.target.matches('input[type=checkbox]')) {
      working = Array.from(document.querySelectorAll('.opt input:checked'), (i) => i.value);
    } else if (e.target.dataset.n) natKey(e.target.dataset.n);
  });
  $('question').addEventListener('mousedown', (e) => { if (e.target.dataset.n) e.preventDefault(); });

  function natKey(k) {
    const box = $('nat'), v = box.value;
    let p = document.activeElement === box ? box.selectionStart : v.length;
    let out = v;
    if (k === 'left') p = Math.max(0, p - 1);
    else if (k === 'right') p = Math.min(v.length, p + 1);
    else if (k === 'clear') { out = ''; p = 0; }
    else if (k === 'back') { if (p) { out = v.slice(0, p - 1) + v.slice(p); p--; } }
    else {
      const t = v.slice(0, p) + k + v.slice(p);
      if (t.length <= 20 && /^-?\d*\.?\d*$/.test(t)) { out = t; p++; }
    }
    working = box.value = out;
    box.focus();
    box.setSelectionRange(p, p);
  }

  /* ---------- top bar ---------- */
  const calc = Calculator.mount(document.body);
  $('calc-btn').onclick = calc.toggle;
  $('show-inst').onclick = () => dialog('Instructions', App.instructions(paper) + App.paperInstructions(paper), [{ label: 'Close', value: 'x', primary: true }], true);
  $('show-paper').onclick = () => dialog('Question Paper', paper.sections.map((sec, s) =>
    '<h3>' + esc(sec.name) + '</h3>' + sec.questions.map((q, i) =>
      '<div class="qp"><div class="qp-h">Q.' + numberOf(paper, s, i) + ' &nbsp; ' + q.type + ' &nbsp; Marks: ' + S.fmt(q.marks) + ' &nbsp; Negative: ' + S.negativeLabel(q) + '</div>' + questionBody(paper, q) +
      (q.options ? '<ol type="A">' + q.options.map((o) => '<li>' + content(o, paper.id) + '</li>').join('') + '</ol>' : '') + '</div>').join('')).join(''),
    [{ label: 'Close', value: 'x', primary: true }], true);

  /* ---------- finishing ---------- */
  function summary() {
    return '<table class="grid"><thead><tr><th class="l">Section Name</th><th>No. of Questions</th><th>Answered</th><th>Not Answered</th><th>Marked for Review</th><th>Answered &amp; Marked for Review</th><th>Not Visited</th></tr></thead><tbody>' +
      paper.sections.map(function (sec, s) {
        const c = countStatus(paper, s, attempt.responses);
        return '<tr><td class="l">' + esc(sec.name) + '</td><td>' + sec.questions.length + '</td><td>' + c.a + '</td><td>' + c.na + '</td><td>' + c.m + '</td><td>' + c.am + '</td><td>' + c.nv + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  $('submit').onclick = async function () {
    const v = await dialog('Exam Summary', summary() + '<p class="center">Are you sure you want to submit for final marking?<br>No changes will be allowed after submission.</p>',
      [{ label: 'Yes', value: 'yes', primary: true }, { label: 'No', value: 'no' }], true);
    if (v === 'yes') finish();
  };

  function finish() {
    if (finished) return;
    tickTime();
    const now = Math.min(Date.now(), attempt.deadline);
    const t = S.scorePaper(paper, attempt.responses).total;
    const result = {
      id: String(attempt.startedAt), paperId: paper.id, title: paper.title, subject: paper.subject, name: attempt.name,
      submittedAt: now, timeTaken: Math.round((now - attempt.startedAt) / 1000),
      score: t.score, max: t.max, responses: attempt.responses
    };
    const others = store.results().filter((r) => r.id !== result.id);
    if (!store.setResults([result].concat(others))) {
      dialog('Could not save', '<p>The browser refused to store your result, probably because its storage is full or blocked. Your attempt is still open. Delete old attempts from the test list in another tab, then submit again.</p>', [{ label: 'OK', value: 'ok', primary: true }]);
      return;
    }
    finished = true;
    store.clearActive(paper.id);
    location.replace('result.html?attempt=' + result.id);
  }

  /* ---------- clock ---------- */
  function tickTime() {
    const now = Math.min(Date.now(), attempt.deadline);
    resp().time += Math.max(0, now - lastTick) / 1000;
    lastTick = now;
  }
  let expired = false;
  function tick() {
    if (finished) return;
    const left = Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1000));
    $('timer').textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
    $('timer').classList.toggle('low', left <= 300);
    if (left === 0) { if (!expired) { expired = true; finish(); } return; }
    tickTime();
    if (left % 5 === 0) save();
  }
  addEventListener('pagehide', save);

  go(attempt.s, attempt.q);
  tick();
  setInterval(tick, 1000);
})();
