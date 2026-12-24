/* Shared by every page: paper loading, storage, rendering of question content, dialogs. */
(function (root) {
  'use strict';

  const params = new URLSearchParams(location.search);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- papers ---------- */

  async function getJSON(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(url + ' (' + res.status + ')');
    return res.json();
  }
  const loadIndex = () => getJSON('papers/index.json');
  async function loadPaper(id) {
    if (!/^[\w-]+$/.test(id || '')) throw new Error('No such paper');
    return getJSON('papers/' + id + '/paper.json');
  }

  /* ---------- storage ---------- */

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  const store = {
    name: () => read('gate:name', ''),
    setName: (n) => write('gate:name', n),
    active: (id) => read('gate:active:' + id, null),
    setActive: (id, a) => write('gate:active:' + id, a),
    clearActive: (id) => localStorage.removeItem('gate:active:' + id),
    results: () => read('gate:results', []),
    setResults: (r) => write('gate:results', r)
  };

  /* ---------- question content ---------- */

  function renderMath(el) {
    root.renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }, { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }

  /** Paper HTML uses image paths relative to the paper's own folder. */
  function content(html, paperId) {
    return String(html || '').replace(/(<img\b[^>]*?\bsrc=["'])(?!https?:|data:|\/)/g, '$1papers/' + paperId + '/');
  }

  function questionBody(paper, q) {
    const passage = q.passage ? '<div class="passage">' + content(paper.passages[q.passage], paper.id) + '</div>' : '';
    return passage + '<div class="q-text">' + content(q.question, paper.id) + '</div>';
  }

  /** Question number as printed in the paper; a section may start at, say, 11. */
  const numberOf = (paper, s, i) => (paper.sections[s].firstNumber || 1) + i;

  /* ---------- palette ---------- */

  const STATUS = {
    nv: 'Not Visited', na: 'Not Answered', a: 'Answered', m: 'Marked for Review', am: 'Answered & Marked for Review'
  };
  function statusOf(r) {
    if (!r || !r.visited) return 'nv';
    const has = !root.Scoring.isEmpty(r.answer);
    return r.marked ? (has ? 'am' : 'm') : (has ? 'a' : 'na');
  }
  function countStatus(paper, s, responses) {
    const c = { nv: 0, na: 0, a: 0, m: 0, am: 0 };
    paper.sections[s].questions.forEach((q, i) => c[statusOf(responses[s + '-' + i])]++);
    return c;
  }

  /* ---------- dialog ---------- */

  /** Shows a modal; resolves with the chosen button's value (null if closed). */
  function dialog(title, html, buttons, wide) {
    return new Promise(function (resolve) {
      const d = document.createElement('dialog');
      d.className = 'dlg' + (wide ? ' dlg-wide' : '');
      d.innerHTML = '<div class="dlg-head">' + esc(title) + '</div><div class="dlg-body">' + html + '</div><div class="dlg-foot">' +
        buttons.map((b) => '<button type="button" class="btn ' + (b.primary ? 'btn-primary' : '') + '" value="' + b.value + '">' + esc(b.label) + '</button>').join('') + '</div>';
      d.addEventListener('click', (e) => { if (e.target.matches('.dlg-foot button')) d.close(e.target.value); });
      d.addEventListener('close', () => { d.remove(); resolve(d.returnValue || null); });
      document.body.appendChild(d);
      renderMath(d.querySelector('.dlg-body'));
      d.showModal();
    });
  }

  function hms(sec) {
    sec = Math.max(0, Math.round(sec));
    const p = (n) => String(n).padStart(2, '0');
    return p(Math.floor(sec / 3600)) + ':' + p(Math.floor(sec / 60) % 60) + ':' + p(sec % 60);
  }

  function fatal(err) {
    console.error(err);
    const offline = location.protocol === 'file:';
    document.body.innerHTML = '<div class="fatal"><h1>Could not open this page</h1><p>' +
      (offline ? 'This site has to be served over HTTP. In the project folder run <code>python -m http.server</code>, then open <code>http://localhost:8000</code>.' : esc(err.message)) +
      '</p><p><a href="index.html">Back to test list</a></p></div>';
  }

  /* ---------- instructions (used on the instructions page and inside the exam) ---------- */

  function chip(status, text) { return '<span class="chip ' + status + '">' + (text === undefined ? '' : text) + '</span>'; }

  function instructions(paper) {
    const n = paper.sections.reduce((t, s) => t + s.questions.length, 0);
    const legend = [
      ['nv', 'You have not visited the question yet.'],
      ['na', 'You have not answered the question.'],
      ['a', 'You have answered the question.'],
      ['m', 'You have NOT answered the question, but have marked the question for review.'],
      ['am', 'The question(s) &ldquo;Answered and Marked for Review&rdquo; will be considered for evaluation.']
    ];
    return '<h3 class="center">Please read the instructions carefully</h3>' +
      '<h4>General Instructions:</h4><ol>' +
      '<li>Total duration of this test is <b>' + paper.durationMinutes + ' minutes</b>. It has <b>' + n + ' questions</b>.</li>' +
      '<li>The countdown timer in the top right corner of the screen displays the remaining time available for you to complete the examination. When the timer reaches zero, the examination will end by itself. You will not be required to end or submit your examination.</li>' +
      '<li>The Question Palette displayed on the right side of the screen will show the status of each question using one of the following symbols:<ul class="legend-list">' +
      legend.map((l, i) => '<li>' + chip(l[0], i + 1) + '<span>' + l[1] + '</span></li>').join('') + '</ul></li>' +
      '<li>You can click on the &ldquo;&gt;&rdquo; arrow to the left of the Question Palette to collapse it and maximise the question window. Click &ldquo;&lt;&rdquo; to bring it back.</li></ol>' +
      '<h4>Navigating to a Question:</h4><ol start="5"><li>To answer a question, do the following:<ol type="a">' +
      '<li>Click on the question number in the Question Palette to go to that question directly. Note that using this option does <b>NOT</b> save your answer to the current question.</li>' +
      '<li>Click on <b>Save &amp; Next</b> to save your answer for the current question and then go to the next question.</li>' +
      '<li>Click on <b>Mark for Review &amp; Next</b> to save your answer for the current question, mark it for review, and then go to the next question.</li></ol></li></ol>' +
      '<h4>Answering a Question:</h4><ol start="6"><li>Procedure for answering a multiple choice question (MCQ):<ol type="a">' +
      '<li>Choose one answer from the options by clicking on the button before it.</li>' +
      '<li>To deselect your chosen answer, click on the same button again or click on <b>Clear Response</b>.</li>' +
      '<li>To change your chosen answer, click on the button of another option.</li></ol></li>' +
      '<li>Procedure for answering a multiple select question (MSQ): choose one or more options by clicking on the check boxes. Click a checked box to deselect it.</li>' +
      '<li>Procedure for answering a numerical answer type (NAT) question: enter a number using the virtual numeric keypad shown below the question. The computer keyboard is disabled.</li>' +
      '<li>You <b>MUST</b> click on <b>Save &amp; Next</b> or <b>Mark for Review &amp; Next</b> to save your answer.</li></ol>' +
      '<h4>Navigating through sections:</h4><ol start="10">' +
      '<li>Sections are displayed on the top bar. Click on a section name to view its questions. The section you are currently viewing is highlighted.</li>' +
      '<li>After clicking <b>Save &amp; Next</b> on the last question of a section, you will automatically be taken to the first question of the next section.</li>' +
      '<li>You can move between sections and questions at any time during the examination.</li></ol>';
  }

  function paperInstructions(paper) {
    const rows = paper.sections.map(function (s) {
      const by = (t) => s.questions.filter((q) => q.type === t).length;
      return '<tr><td class="l">' + esc(s.name) + '</td><td>' + s.questions.length + '</td><td>' + by('MCQ') + '</td><td>' + by('MSQ') + '</td><td>' + by('NAT') + '</td><td>' +
        root.Scoring.fmt(s.questions.reduce((t, q) => t + q.marks, 0)) + '</td></tr>';
    }).join('');
    return '<h3 class="center">Paper specific instructions</h3><table class="grid"><thead><tr><th class="l">Section</th><th>Questions</th><th>MCQ</th><th>MSQ</th><th>NAT</th><th>Marks</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h4>Marking scheme</h4><ul>' +
      '<li><b>MCQ:</b> one correct option. A wrong answer costs 1/3 mark for a 1-mark question and 2/3 mark for a 2-mark question.</li>' +
      '<li><b>MSQ:</b> one or more correct options. Marks are given only if all the correct options, and no wrong option, are chosen. No negative marking and no partial marks.</li>' +
      '<li><b>NAT:</b> a numerical answer. No negative marking.</li>' +
      '<li>Questions not attempted carry zero marks.</li></ul>' +
      '<p>An on-screen scientific calculator is available throughout the test. Use a pen and paper for rough work.</p>' +
      (paper.instructions ? '<h4>For this paper</h4>' + content(paper.instructions, paper.id) : '');
  }

  root.App = { params, esc, loadIndex, loadPaper, store, renderMath, content, questionBody, numberOf, STATUS, statusOf, countStatus, dialog, hms, fatal, chip, instructions, paperInstructions };
})(globalThis);
