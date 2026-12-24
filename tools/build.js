#!/usr/bin/env node
/* Checks every papers/<id>/paper.json and rebuilds papers/index.json.  Usage: node tools/build.js */
'use strict';
const fs = require('fs');
const path = require('path');
const katex = require('../assets/vendor/katex/katex.min.js');
const { LETTERS, natRanges, msqKeys, fmt } = require('../assets/js/scoring.js');

const ROOT = path.join(__dirname, '..', 'papers');
const errors = [], warnings = [], index = [];

function checkHtml(html, where, dir) {
  if (typeof html !== 'string' || !html.trim()) { errors.push(where + ': missing text'); return; }
  // "\frac" written with one backslash is valid JSON but silently becomes a form feed + "rac".
  if (/[\u0000-\u001f]/.test(html)) errors.push(where + ': control character. Double every LaTeX backslash ("\\\\frac") and use <br> for line breaks');
  const rest = html.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$]+?)\$/g, (m, a, b, c, d) => {
    const entities = { '&lt;': '<', '&gt;': '>', '&amp;': '&' };
    const tex = (a || b || c || d).replace(/&(lt|gt|amp);/g, (x) => entities[x]);
    try { katex.renderToString(tex, { displayMode: Boolean(a || b), throwOnError: true, strict: 'ignore' }); }
    catch (e) { errors.push(where + ': ' + e.message); }
    if (/<[a-z/]/i.test(a || b || c || d)) errors.push(where + ': "<" next to a letter inside math is read as an HTML tag; write \\\\lt or add a space');
    return '';
  });
  if (rest.includes('$')) errors.push(where + ': unmatched $. For currency, write USD or Rs. instead');
  for (const m of html.matchAll(/<img\b[^>]*?\bsrc=["']([^"']+)["']/g)) {
    if (!/^(https?:|data:)/.test(m[1]) && !fs.existsSync(path.join(dir, m[1]))) errors.push(where + ': image not found: ' + m[1]);
  }
  // Without these the page jumps when a figure loads, and a click can land on the wrong option.
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\swidth=["']\d+["']/.test(tag) || !/\sheight=["']\d+["']/.test(tag)) errors.push(where + ': image needs width and height (its size in pixels): ' + tag);
  }
}

function checkQuestion(q, where, dir, paper) {
  if (!['MCQ', 'MSQ', 'NAT'].includes(q.type)) { errors.push(where + ': type must be MCQ, MSQ or NAT'); return; }
  if (!(q.marks > 0)) errors.push(where + ': marks must be a positive number');
  checkHtml(q.question, where, dir);
  if (q.solution !== undefined) checkHtml(q.solution, where + ' solution', dir);
  if (q.passage && !(paper.passages || {})[q.passage]) errors.push(where + ': unknown passage "' + q.passage + '"');

  if (q.type !== 'NAT') {
    if (!Array.isArray(q.options) || q.options.length < 2) { errors.push(where + ': needs options'); return; }
    if (q.options.length !== 4) warnings.push(where + ': has ' + q.options.length + ' options, GATE uses 4');
    q.options.forEach((o, i) => checkHtml(o, where + ' option ' + LETTERS[i], dir));
  }
  if (q.answer === 'MTA') return;
  if (q.type === 'NAT') {
    const ok = q.answer !== undefined && q.answer !== null && natRanges(q.answer).length &&
      natRanges(q.answer).every((r) => r && typeof r.min === 'number' && typeof r.max === 'number' && r.min <= r.max);
    if (!ok) errors.push(where + ': NAT answer must be a number or {"min": 1, "max": 2}');
  } else {
    if (q.type === 'MSQ' && !Array.isArray(q.answer)) errors.push(where + ': MSQ answer must be a list, e.g. ["A", "C"]');
    const valid = LETTERS.slice(0, q.options.length);
    const key = q.answer === undefined ? [] : [].concat(q.answer).flat();
    if (q.type === 'MSQ' && Array.isArray(q.answer) && !msqKeys(q.answer).every((k) => Array.isArray(k) && k.length)) errors.push(where + ': alternative MSQ answers must each be a list, e.g. [["A", "D"], ["A", "C", "D"]]');
    if (!key.length || !key.every((l) => typeof l === 'string' && l.length === 1 && valid.includes(l))) errors.push(where + ': answer must use letters ' + valid[0] + ' to ' + valid.slice(-1));
  }
}

for (const id of fs.readdirSync(ROOT).sort()) {
  const dir = path.join(ROOT, id), file = path.join(dir, 'paper.json');
  if (!fs.statSync(dir).isDirectory()) continue;
  if (!fs.existsSync(file)) { warnings.push(id + ': no paper.json, skipped'); continue; }
  let paper;
  try { paper = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(id + ': ' + e.message); continue; }
  if (paper.id !== id || !/^[\w-]+$/.test(id)) errors.push(id + ': "id" must equal the folder name (letters, digits, - and _)');
  for (const k of ['title', 'subject']) if (!paper[k]) errors.push(id + ': missing ' + k);
  if (!(paper.durationMinutes > 0)) errors.push(id + ': missing durationMinutes');
  Object.entries(paper.passages || {}).forEach(([k, v]) => checkHtml(v, id + ' passage ' + k, dir));
  if (paper.instructions) checkHtml(paper.instructions, id + ' instructions', dir);
  if (!Array.isArray(paper.sections) || !paper.sections.length) { errors.push(id + ': no sections'); continue; }
  if (!(/^[A-Z]{2}\d?$/.test(paper.code) && Number.isInteger(paper.year))) errors.push(id + ': needs "code" (e.g. "EC") and "year" (e.g. 2026)');
  let questions = 0, marks = 0;
  paper.sections.forEach((s) => {
    if (!s.name || !Array.isArray(s.questions) || !s.questions.length) { errors.push(id + ': every section needs a name and questions'); return; }
    s.questions.forEach((q, i) => { checkQuestion(q, id + ' / ' + s.name + ' / Q' + (i + 1), dir, paper); questions++; marks += q.marks; });
  });
  if (questions !== 65 || marks !== 100) warnings.push(id + ': ' + questions + ' questions, ' + fmt(marks) + ' marks (a full GATE paper has 65 and 100)');
  index.push({ id, label: paper.code + '-' + paper.year, year: paper.year, title: paper.title, subject: paper.subject, durationMinutes: paper.durationMinutes, questions, marks });
}

warnings.forEach((w) => console.log('warning: ' + w));
if (errors.length) {
  errors.forEach((e) => console.error('ERROR: ' + e));
  console.error(errors.length + ' error(s). papers/index.json was not changed.');
  process.exit(1);
}
// Order of the "Select paper" list: by subject code, newest year first.
index.sort((a, b) => a.label.slice(0, -5).localeCompare(b.label.slice(0, -5)) || b.year - a.year);
fs.writeFileSync(path.join(ROOT, 'index.json'), JSON.stringify(index, null, 2) + '\n');
console.log('OK: ' + index.length + ' paper(s) listed in papers/index.json');
