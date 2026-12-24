/* Two instruction pages, then the start of the timed attempt. */
(async function () {
  'use strict';
  const { esc, store } = App;
  const $ = (id) => document.getElementById(id);

  let paper;
  try { paper = await App.loadPaper(App.params.get('paper')); } catch (e) { App.fatal(e); return; }
  const name = store.name() || 'Candidate';
  document.title = 'Instructions: ' + paper.title;
  $('i-title').textContent = paper.title;
  $('i-name').textContent = name;

  function first() {
    $('i-body').innerHTML = App.instructions(paper);
    $('i-foot').innerHTML = '<a class="btn" href="index.html">Back to tests</a><button type="button" class="btn" id="next">Next &gt;</button>';
    $('next').onclick = second;
    $('i-body').scrollTop = 0;
  }

  function second() {
    $('i-body').innerHTML = App.paperInstructions(paper);
    App.renderMath($('i-body'));
    $('i-foot').innerHTML = '<label class="declare"><input type="checkbox" id="agree"><span>I have read and understood the instructions. I will not use any unfair means or prohibited material during this test.</span></label>' +
      '<button type="button" class="btn" id="prev">&lt; Previous</button><button type="button" class="btn btn-primary" id="begin" disabled>I am ready to begin</button>';
    $('agree').onchange = (e) => { $('begin').disabled = !e.target.checked; };
    $('prev').onclick = first;
    $('begin').onclick = begin;
    $('i-body').scrollTop = 0;
  }

  async function begin() {
    if (store.active(paper.id)) {
      const v = await App.dialog('Test in progress', '<p>You already have an unfinished attempt at this test, and its timer is still running.</p>',
        [{ label: 'Resume it', value: 'resume', primary: true }, { label: 'Discard it and start again', value: 'new' }]);
      if (!v) return;
      if (v === 'resume') { location.replace('exam.html?paper=' + paper.id); return; }
    }
    const now = Date.now();
    const ok = store.setActive(paper.id, { name: name, startedAt: now, deadline: now + paper.durationMinutes * 60000, s: 0, q: 0, responses: {} });
    if (!ok) {
      App.dialog('Cannot start', '<p>This browser is blocking local storage, which the test needs to keep your answers. Allow site data, or leave private browsing, and try again.</p>', [{ label: 'OK', value: 'ok', primary: true }]);
      return;
    }
    location.replace('exam.html?paper=' + paper.id);
  }

  first();
})();
