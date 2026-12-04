/**
 * POP CULTURE – free live leaderboard (Google Sheets + Apps Script)
 *
 * Setup (5 minutes, no server needed):
 * 1. Create a new Google Sheet, then open Extensions → Apps Script.
 * 2. Delete the sample code, paste this whole file in, and click Save.
 * 3. Click Deploy → New deployment → type "Web app".
 *      Execute as: Me      Who has access: Anyone (or "Anyone in <your company>")
 * 4. Copy the Web-App URL into js/config.js → LEADERBOARD_URL.
 * When you change this script later, use Deploy → Manage deployments → Edit → New version.
 */

const SHEET_NAME = 'Scores';
const LEVELS = 10;
const MAX_SCORE_PER_LEVEL = 20000; // sanity cap to reject obviously faked scores

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['id', 'name', 'team', 'level', 'score', 'updated']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function clean_(s) {
  return String(s || '').replace(/[\u0000-\u001f<>"`=+@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Save a score. Keeps only each player's BEST score per level. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const name = clean_(d.name), team = clean_(d.team);
    const level = parseInt(d.level, 10);
    const score = Math.floor(Number(d.score));
    if (!name || !(level >= 1 && level <= LEVELS) || !(score >= 0 && score <= MAX_SCORE_PER_LEVEL)) {
      return json_({ ok: false, error: 'invalid' });
    }
    const id = (name + '|' + team).toLowerCase();
    const sh = sheet_();
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === id && Number(rows[i][3]) === level) {
        if (score > Number(rows[i][4])) sh.getRange(i + 1, 2, 1, 5).setValues([[name, team, level, score, new Date()]]);
        return json_({ ok: true });
      }
    }
    sh.appendRow([id, name, team, level, score, new Date()]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/** Read the board. ?level=0 → overall totals; ?level=N → best scores for level N. */
function doGet(e) {
  const level = parseInt(((e && e.parameter) || {}).level || '0', 10) || 0;
  const rows = sheet_().getDataRange().getValues().slice(1);
  const map = {};
  rows.forEach(r => {
    if (level && Number(r[3]) !== level) return;
    const id = r[0];
    if (!map[id]) map[id] = { name: r[1], team: r[2], score: 0, levels: 0 };
    map[id].score += Number(r[4]) || 0;
    map[id].levels += 1;
  });
  const list = Object.keys(map).map(k => map[k]).sort((a, b) => b.score - a.score).slice(0, 50);
  return json_({ ok: true, list: list });
}
