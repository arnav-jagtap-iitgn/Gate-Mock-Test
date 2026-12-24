/* Test list and attempt history. */
(async function () {
  'use strict';
  const { esc, store } = App;
  const $ = (id) => document.getElementById(id);

  $('name').value = store.name();
  $('name').addEventListener('input', (e) => store.setName(e.target.value.trim()));

  function drawHistory() {
    const rs = store.results();
    $('history').innerHTML = rs.length ? '<div class="card scroll-x"><table class="grid"><thead><tr><th class="l">Test</th><th>Submitted</th><th>Score</th><th></th></tr></thead><tbody>' +
      rs.map((r) => '<tr><td class="l">' + esc(r.title) + '</td><td>' + esc(new Date(r.submittedAt).toLocaleString()) + '</td><td><b>' + Scoring.fmt(r.score) + ' / ' + Scoring.fmt(r.max) + '</b></td><td><a class="btn" href="result.html?attempt=' + r.id + '">Review</a> <button type="button" class="btn" data-del="' + r.id + '">Delete</button></td></tr>').join('') + '</tbody></table></div>'
      : '<p class="muted">Finished tests appear here. They are stored in this browser only, unless you publish them.</p>';
  }
  $('history').onclick = async (e) => {
    const id = e.target.dataset.del;
    if (!id) return;
    const v = await App.dialog('Delete attempt', '<p>Delete this attempt permanently?</p>', [{ label: 'Delete', value: 'yes', primary: true }, { label: 'Cancel', value: 'no' }]);
    if (v === 'yes') { store.setResults(store.results().filter((r) => r.id !== id)); drawHistory(); }
  };
  drawHistory();

  try {
    const papers = await App.loadIndex();
    papers.forEach((p) => $('paper').add(new Option(p.label, p.id)));
    const draw = function () {
      const p = papers.find((x) => x.id === $('paper').value);
      if (!p) { $('details').innerHTML = '<button type="button" class="btn btn-primary" disabled>Proceed</button>'; return; }
      $('details').innerHTML = '<p><b>' + esc(p.subject) + '</b><br><span class="muted">' + p.questions + ' questions, ' + p.marks + ' marks, ' + p.durationMinutes + ' minutes</span></p>' +
        (store.active(p.id) ? '<a class="btn btn-primary" href="exam.html?paper=' + p.id + '">Resume test</a>' : '<a class="btn btn-primary" href="instructions.html?paper=' + p.id + '">Proceed</a>');
    };
    $('paper').onchange = draw;
    draw();      // the browser may restore an earlier choice
  } catch (e) { App.fatal(e); }
})();
