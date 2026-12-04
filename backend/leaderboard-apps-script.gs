/**
 * POP CULTURE – free live leaderboard + player dashboard (Google Sheets + Apps Script)
 *
 * Setup (about 3 minutes, no server needed):
 * 1. Create a new Google Sheet, then open Extensions → Apps Script.
 * 2. Delete the sample code, paste this whole file in.
 * 3. Change DASHBOARD_KEY below to your own secret password, then click Save.
 *    (Keep it out of GitHub: it lives only here, in your Google account.)
 * 4. Click Deploy → New deployment → type "Web app".
 *      Execute as: Me      Who has access: Anyone
 * 5. Copy the Web-App URL into js/config.js → LEADERBOARD_URL.
 * When you change this script later, use Deploy → Manage deployments → Edit → New version.
 *
 * Sheets created automatically:
 *   Scores – each player's best score per level (powers the leaderboard)
 *   Plays  – one row for every game played (powers the dashboard)
 */

const DASHBOARD_KEY = 'change-me-to-a-secret'; // ← your dashboard password
const LEVELS = 10;
const MAX_SCORE_PER_LEVEL = 20000; // sanity cap to reject obviously faked scores

function sheet_(name, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(header);
    sh.setFrozenRows(1);
  }
  return sh;
}
function scores_() { return sheet_('Scores', ['id', 'name', 'team', 'level', 'score', 'updated']); }
function plays_() { return sheet_('Plays', ['time', 'id', 'name', 'team', 'level', 'score', 'stars', 'popped', 'accuracy', 'badges']); }

function clean_(s) {
  return String(s || '').replace(/[\u0000-\u001f<>"`=+@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Save a game: log it in Plays, and keep each player's BEST score per level in Scores. */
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
    const stars = Math.max(0, Math.min(3, parseInt(d.stars, 10) || 0));
    const popped = Math.max(0, parseInt(d.popped, 10) || 0);
    const accuracy = Math.max(0, Math.min(100, parseInt(d.accuracy, 10) || 0));
    const badges = String(Array.isArray(d.badges) ? d.badges.join(', ') : '').replace(/[\u0000-\u001f<>"`=+@]/g, '').slice(0, 120);
    plays_().appendRow([new Date(), id, name, team, level, score, stars, popped, accuracy, badges]);

    const sh = scores_();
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

/**
 * ?level=0        → overall leaderboard (public)
 * ?level=N        → best scores on level N (public)
 * ?action=dashboard&key=YOUR_KEY → every player with full stats (password-protected)
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'dashboard') {
    if (!DASHBOARD_KEY || DASHBOARD_KEY === 'change-me-to-a-secret' || p.key !== DASHBOARD_KEY) {
      return json_({ ok: false, error: 'unauthorized' });
    }
    return json_({ ok: true, players: dashboard_() });
  }
  const level = parseInt(p.level || '0', 10) || 0;
  const rows = scores_().getDataRange().getValues().slice(1);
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

/** Builds one record per player from the Plays log. */
function dashboard_() {
  const rows = plays_().getDataRange().getValues().slice(1);
  const map = {};
  rows.forEach(r => {
    const t = new Date(r[0]).getTime(), id = r[1], level = Number(r[4]), score = Number(r[5]) || 0, stars = Number(r[6]) || 0;
    if (!id || !(level >= 1 && level <= LEVELS)) return;
    const p = map[id] || (map[id] = {
      name: r[2], team: r[3], best: new Array(LEVELS).fill(0), stars: new Array(LEVELS).fill(0),
      plays: 0, firstPlayed: t, lastPlayed: t, history: []
    });
    p.name = r[2]; p.team = r[3];
    p.best[level - 1] = Math.max(p.best[level - 1], score);
    p.stars[level - 1] = Math.max(p.stars[level - 1], stars);
    p.plays++;
    p.firstPlayed = Math.min(p.firstPlayed, t);
    p.lastPlayed = Math.max(p.lastPlayed, t);
    p.history.push({ l: level, s: score, t: t });
  });
  return Object.keys(map).map(k => {
    const p = map[k];
    p.total = p.best.reduce((a, b) => a + b, 0);
    p.cleared = p.stars.filter(s => s > 0).length;
    p.history = p.history.slice(-40);
    return p;
  }).sort((a, b) => b.total - a.total);
}
