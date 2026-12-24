/**
 * @OnlyCurrentDoc
 *
 * Receives results sent with the "Publish result" button and adds one row per attempt to this sheet.
 *
 * Setup:
 *  1. In the Google Sheet: Extensions > Apps Script. Replace the code there with this file and save.
 *  2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Deploy and allow access.
 *  3. Copy the web app URL (it ends in /exec) into PUBLISH_URL in assets/js/result.js.
 * After changing this code: Deploy > Manage deployments > Edit > Version: New version.
 */
var TAB = 'Attempts';
var HEADERS = ['Published at', 'Name', 'Paper', 'Score', 'Out of', 'Correct', 'Wrong', 'Not attempted', 'Negative marks',
  'Aptitude score', 'Subject score', 'Time taken', 'Test submitted at', 'Wrong questions', 'All answers', 'Attempt ID'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);      // two people may publish at the same moment
    var d = JSON.parse(e.postData.contents);
    if (!/^[\w-]{1,60}$/.test(d.id) || !/^[\w-]{1,40}$/.test(d.paper)) throw new Error('Invalid result');

    var book = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = book.getSheetByName(TAB) || book.insertSheet(TAB);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }
    var rows = sheet.getLastRow() - 1;
    var ids = rows ? sheet.getRange(2, HEADERS.length, rows, 1).getValues() : [];
    if (ids.some(function (r) { return String(r[0]).replace(/^'/, '') === d.id; })) return reply({ ok: true, duplicate: true });

    sheet.appendRow([new Date(), text(d.name, 40), text(d.paper, 40), num(d.score), num(d.max), num(d.correct), num(d.wrong), num(d.skipped),
      num(d.negative), num(d.aptitude), num(d.subject), text(d.time, 10), new Date(num(d.submittedAt)), text(d.wrongQuestions, 500), text(d.answers, 3000), text(d.id, 60)]);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

/** The leading apostrophe makes Sheets keep the value as plain text, so nobody can send a formula. */
function text(v, max) { return "'" + String(v === undefined || v === null ? '' : v).slice(0, max); }

function num(v) {
  if (typeof v !== 'number' || !isFinite(v)) throw new Error('Invalid result');
  return Math.round(v * 100) / 100;
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
