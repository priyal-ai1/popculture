/* =========================================================
   POP CULTURE – saved progress + leaderboard
   - Store: progress for each player on this device (works on a shared event kiosk)
   - Leaderboard: optional live board using Google Apps Script, with an offline queue
   ========================================================= */
(function () {
  'use strict';
  const LEVEL_COUNT = 10;
  const KEY = 'popculture.v1';

  function blank() {
    return { settings: { muted: false }, player: { name: '', team: '' }, players: {}, pending: [] };
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && typeof d === 'object') return Object.assign(blank(), d);
    } catch (e) { /* corrupted or blocked storage */ }
    return blank();
  }
  let data = load();
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } }

  function clean(s) {
    return String(s || '').replace(/[\u0000-\u001f<>"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  }
  function idOf(n, t) { return (clean(n) + '|' + clean(t)).toLowerCase(); }

  function rec() {
    const p = data.player, id = idOf(p.name, p.team);
    if (!data.players[id]) {
      data.players[id] = {
        name: clean(p.name), team: clean(p.team),
        best: Array(LEVEL_COUNT).fill(0), stars: Array(LEVEL_COUNT).fill(0), unlocked: 1
      };
    }
    return data.players[id];
  }
  const sum = a => a.reduce((x, y) => x + y, 0);

  window.Store = {
    clean,
    get player() { return data.player; },
    setPlayer(n, t) { data.player = { name: clean(n), team: clean(t) }; persist(); },
    progress: rec,
    record(levelIdx, score, stars, passed) {
      const r = rec();
      const improved = score > r.best[levelIdx];
      if (improved) r.best[levelIdx] = score;
      r.stars[levelIdx] = Math.max(r.stars[levelIdx], stars);
      if (passed) r.unlocked = Math.max(r.unlocked, Math.min(LEVEL_COUNT, levelIdx + 2));
      persist();
      return improved;
    },
    total(r) { return sum((r || rec()).best); },
    allPlayers() { return Object.values(data.players); },
    localBoard(level) {
      return Object.values(data.players)
        .map(r => ({ name: r.name, team: r.team, score: level ? r.best[level - 1] : sum(r.best), levels: r.best.filter(x => x > 0).length }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 50);
    },
    get muted() { return !!data.settings.muted; },
    get musicOn() { return data.settings.music !== false; },
    setMusic(on) { data.settings.music = !!on; persist(); },
    setMuted(m) { data.settings.muted = !!m; persist(); },
    queue(item) { data.pending.push(item); data.pending = data.pending.slice(-50); persist(); },
    takeQueue() { const q = data.pending; data.pending = []; persist(); return q; }
  };

  // ---------------- Live leaderboard ----------------
  function url() { return ((window.POP_CONFIG || {}).LEADERBOARD_URL || '').trim(); }

  async function withTimeout(promise, ms) {
    let t;
    const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); });
    try { return await Promise.race([promise, timeout]); } finally { clearTimeout(t); }
  }

  async function post(item) {
    const res = await withTimeout(fetch(url(), {
      method: 'POST',
      // text/plain avoids a CORS pre-flight, which Apps Script can't answer
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(item)
    }), 8000);
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || 'rejected');
    return j;
  }

  // ---------------- Claude artifact database (player tracking) ----------------
  // Used automatically when the game runs as a Claude artifact. Each signed-in
  // player has one document, players/<their id>, which everyone can read and
  // only that player (or the owner) can write.
  let cloudP = null;
  function cloud() {
    if (cloudP) return cloudP;
    cloudP = (async () => {
      if (!window.claude || typeof window.claude.use !== 'function') return null;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return null;
      const id = await user.id();
      if (!id) return null;
      let owner = false;
      try { owner = !!(await user.isOwner()); } catch (e) { /* not told */ }
      return { db, id, owner, canWrite: true };
    })().catch(() => null);
    return cloudP;
  }
  let writeChain = Promise.resolve();

  async function cloudSubmit(item) {
    const c = await cloud();
    if (!c || !c.canWrite) return { ok: false };
    const job = writeChain.then(async () => {
      const ref = c.db.doc('players/' + c.id);
      const snap = await ref.get();
      const prev = (snap.exists && snap.data()) || {};
      const r = Store.progress();
      const pb = Array.isArray(prev.best) ? prev.best : [], ps = Array.isArray(prev.stars) ? prev.stars : [];
      const best = r.best.map((v, i) => Math.max(v, +pb[i] || 0));
      const stars = r.stars.map((v, i) => Math.max(v, +ps[i] || 0));
      const now = Date.now();
      await ref.set({
        name: item.name, team: item.team || '',
        best, stars,
        total: best.reduce((a, b) => a + b, 0),
        cleared: stars.filter(s => s > 0).length,
        plays: (+prev.plays || 0) + 1,
        // last 40 games, used by the owner's dashboard (activity per day, recent plays)
        history: (Array.isArray(prev.history) ? prev.history : []).concat([{ l: item.level, s: item.score, t: now }]).slice(-40),
        lastLevel: item.level, lastScore: item.score,
        lastPlayed: now, firstPlayed: +prev.firstPlayed || now
      });
    });
    writeChain = job.catch(() => {});
    try { await job; return { ok: true }; }
    catch (e) {
      if (e && e.code === 'invalid_argument') c.canWrite = false; // this viewer may only view
      return { ok: false };
    }
  }

  async function cloudTop(level) {
    const c = await cloud();
    if (!c) throw new Error('no cloud');
    const snap = await withTimeout(c.db.collection('players').orderBy('total', 'desc').limit(500).get(), 10000);
    const rows = snap.docs.map(d => d.data() || {}).map(p => ({
      name: String(p.name || 'Player'), team: String(p.team || ''),
      score: level ? (+(p.best || [])[level - 1] || 0) : (+p.total || 0),
      levels: +p.cleared || 0, plays: +p.plays || 0, lastPlayed: +p.lastPlayed || 0
    })).filter(r => r.score > 0);
    rows.sort((a, b) => b.score - a.score);
    return rows;
  }

  window.Leaderboard = {
    // 'cloud' = Claude artifact database, 'sheet' = Google Sheets, 'local' = this device
    async mode() {
      if (await cloud()) return 'cloud';
      return url() ? 'sheet' : 'local';
    },
    async isOwner() { const c = await cloud(); return !!(c && c.owner); },
    cloud,
    enabled() { return !!url(); },
    async submit(item) {
      const m = await this.mode();
      if (m === 'cloud') return cloudSubmit(item);
      if (m !== 'sheet') return { ok: false, skipped: true };
      try { await post(item); return { ok: true }; }
      catch (e) { Store.queue(item); return { ok: false, queued: true }; }
    },
    async flush() {
      if (!this.enabled()) return;
      const q = Store.takeQueue();
      for (const item of q) {
        try { await post(item); } catch (e) { Store.queue(item); }
      }
    },
    // Full player list for the owner dashboard (Google Sheets mode; needs the dashboard password)
    async dashboard(key) {
      const res = await withTimeout(fetch(url() + '?action=dashboard&key=' + encodeURIComponent(key)), 15000);
      const j = await res.json();
      if (!j.ok) throw new Error(j.error || 'failed');
      return j.players || [];
    },
    async top(level) {
      if ((await this.mode()) === 'cloud') return cloudTop(level);
      if (!this.enabled()) throw new Error('disabled');
      const res = await withTimeout(fetch(url() + '?level=' + (level || 0)), 8000);
      const j = await res.json();
      if (!j.ok || !Array.isArray(j.list)) throw new Error('bad response');
      return j.list;
    }
  };
})();
