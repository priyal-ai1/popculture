/* =========================================================
   POP CULTURE – owner dashboard
   Who played, how much, how far they got and when. Live when the game
   runs as a Claude artifact; elsewhere it shows players on this device.
   ========================================================= */
(function () {
  'use strict';
  const D = window.GAME_DATA;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAY = 864e5;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let unsub = null, loadTimer = null, rows = [], live = false;
  let sortKey = 'total', sortDir = -1, query = '';

  const arr10 = a => Array.from({ length: 10 }, (_, i) => +((Array.isArray(a) ? a : [])[i]) || 0);
  function norm(p) {
    const best = arr10(p.best), stars = arr10(p.stars);
    return {
      name: String(p.name || 'Player'), team: String(p.team || ''),
      best, stars,
      total: +p.total || best.reduce((a, b) => a + b, 0),
      cleared: +p.cleared || stars.filter(s => s > 0).length,
      plays: +p.plays || 0,
      first: +p.firstPlayed || 0, last: +p.lastPlayed || 0,
      history: Array.isArray(p.history) ? p.history.filter(h => h && +h.t) : []
    };
  }
  function dayKey(t) { const d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function dateLabel(t) { const d = new Date(t); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function ago(ms) {
    if (!ms) return '–';
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    const d = Math.round(h / 24);
    return d < 30 ? d + ' d ago' : dateLabel(ms);
  }
  function status(t) { $('#dash-status').textContent = t; $('#dash-status').classList.toggle('hidden', !t); }

  // ---------- open / close ----------
  const KEY_STORE = 'popculture.dashkey';
  let refreshTimer = null;
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch (e) { /* private mode */ } }
  function showLogin(msg) {
    $('#dash-login').classList.remove('hidden');
    $('#dash-body').classList.add('hidden');
    $('#dash-login-msg').textContent = msg || '';
    status('');
    setTimeout(() => { try { $('#dash-key').focus(); } catch (e) { /* ignore */ } }, 50);
  }
  function showBody() { $('#dash-login').classList.add('hidden'); $('#dash-body').classList.remove('hidden'); }

  async function loadSheet(first) {
    const key = getKey();
    if (!key) return showLogin('');
    if (first) status('Loading players from your Google Sheet…');
    try {
      const players = await Leaderboard.dashboard(key);
      live = true; rows = players.map(norm); status(''); showBody(); render();
    } catch (e) {
      if (String(e && e.message) === 'unauthorized') { setKey(''); return showLogin('That password didn\'t match. Use the DASHBOARD_KEY you set in the Apps Script.'); }
      status("Couldn't reach the Google Sheet right now. Retrying automatically…");
    }
  }

  async function open() {
    close();
    status('Loading players…');
    const mode = await Leaderboard.mode();
    if (mode === 'cloud') {
      showBody();
      const c = await Leaderboard.cloud();
      live = true;
      loadTimer = setTimeout(() => status("Can't reach the live data yet. It will appear here as soon as it loads."), 10000);
      unsub = c.db.collection('players').orderBy('total', 'desc').limit(1000).onSnapshot(snap => {
        if (!snap.metadata.fromCache) { clearTimeout(loadTimer); status(''); }
        rows = snap.docs.map(d => norm(d.data() || {}));
        render();
      }, err => {
        clearTimeout(loadTimer);
        status('Live data is unavailable right now (' + (err && err.code) + '). Showing players from this device.');
        live = false; rows = Store.allPlayers().map(norm); render();
      });
    } else if (mode === 'sheet') {
      await loadSheet(true);
      refreshTimer = setInterval(() => { if (!document.hidden && getKey()) loadSheet(false); }, 60000); // auto-refresh every minute
    } else {
      showBody();
      live = false;
      rows = Store.allPlayers().map(norm).filter(r => r.total > 0 || r.cleared > 0);
      status('Showing players from this device only. Connect the Google Sheet (README → "Live leaderboard") to see everyone who plays.');
      render();
    }
  }
  function close() { if (unsub) { unsub(); unsub = null; } clearTimeout(loadTimer); clearInterval(refreshTimer); refreshTimer = null; }

  $('#dash-login').addEventListener('submit', e => {
    e.preventDefault();
    const k = $('#dash-key').value.trim();
    if (!k) return;
    setKey(k); $('#dash-key').value = '';
    loadSheet(true);
  });
  $('#dash-logout').addEventListener('click', () => { setKey(''); rows = []; showLogin('Signed out of the dashboard on this device.'); });

  // ---------- render ----------
  function render() {
    const badge = $('#dash-source');
    badge.textContent = live ? '● LIVE' : 'This device only';
    $('#dash-logout').classList.toggle('hidden', !getKey());
    badge.className = 'badge ' + (live ? 'live' : '');
    $('#dash-updated').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const now = Date.now();
    const plays = rows.reduce((a, r) => a + r.plays, 0);
    const today = rows.filter(r => r.last && dayKey(r.last) === dayKey(now)).length;
    const week = rows.filter(r => r.last && now - r.last < 7 * DAY).length;
    const finished = rows.filter(r => r.cleared >= 10).length;
    const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.total, 0) / rows.length) : 0;
    const kpis = [
      ['Players', rows.length, 'people who finished at least one level'],
      ['Games played', live ? plays : '–', live ? 'levels played in total' : 'tracked on the live link only'],
      ['Active today', today, 'played since midnight'],
      ['Active this week', week, 'played in the last 7 days'],
      ['Finished all 10', finished, 'cleared every level'],
      ['Average total', avg, 'campaign score per player']
    ];
    $('#dash-kpis').innerHTML = kpis.map(k => '<div class="kpi"><span>' + k[0] + '</span><b>' + esc(k[1]) + '</b><small>' + k[2] + '</small></div>').join('');

    renderDays(now);
    renderFunnel();
    renderTeams();
    renderTable();
    renderFeed();
    $('#dash-empty').classList.toggle('hidden', rows.length > 0);
  }

  function renderDays(now) {
    const days = [];
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    for (let i = 13; i >= 0; i--) {
      const t = start.getTime() - i * DAY + DAY / 2;
      days.push({ key: dayKey(t), label: dateLabel(t), n: 0, people: new Set() });
    }
    const idx = Object.fromEntries(days.map((d, i) => [d.key, i]));
    rows.forEach(r => {
      const events = r.history.length ? r.history.map(h => +h.t) : (r.last ? [r.last] : []);
      events.forEach(t => { const i = idx[dayKey(t)]; if (i != null) { days[i].n++; days[i].people.add(r.name + '|' + r.team); } });
    });
    const max = Math.max(1, ...days.map(d => d.n));
    $('#dash-days').innerHTML = days.map((d, i) => {
      const h = d.n ? Math.max(4, Math.round(100 * d.n / max)) : 0;
      const tip = d.label + ': ' + d.n + ' game' + (d.n === 1 ? '' : 's') + ' by ' + d.people.size + ' player' + (d.people.size === 1 ? '' : 's');
      return '<div class="day" data-tip="' + esc(tip) + '"><div class="col"><i style="height:' + h + '%"></i></div>' +
        '<span class="' + (i % 2 && i !== 13 ? 'alt' : '') + (i === 12 ? ' nt' : '') + '">' + (i === 13 ? 'Today' : esc(d.label)) + '</span></div>';
    }).join('');
    $('#dash-days-max').textContent = max;
  }

  function renderFunnel() {
    const n = Math.max(1, rows.length);
    $('#dash-funnel').innerHTML = D.LEVELS.map((L, i) => {
      const cleared = rows.filter(r => r.stars[i] > 0).length;
      const tried = rows.filter(r => r.best[i] > 0).length;
      const best = rows.reduce((m, r) => Math.max(m, r.best[i]), 0);
      const tip = 'Level ' + (i + 1) + ' · ' + L.name + ': ' + cleared + ' cleared, ' + tried + ' attempted · top score ' + best;
      return '<div class="frow" data-tip="' + esc(tip) + '"><span class="fl">' + (i + 1) + ' · ' + esc(L.name) + '</span>' +
        '<div class="ftrack"><i style="width:' + (100 * cleared / n) + '%"></i></div><b>' + cleared + '</b></div>';
    }).join('');
  }

  function renderTeams() {
    const map = {};
    rows.forEach(r => {
      const k = r.team || 'No team';
      const t = map[k] || (map[k] = { team: k, players: 0, plays: 0, total: 0, top: null });
      t.players++; t.plays += r.plays; t.total += r.total;
      if (!t.top || r.total > t.top.total) t.top = r;
    });
    const list = Object.values(map).sort((a, b) => b.players - a.players || b.total - a.total);
    $('#dash-teams').innerHTML = list.length ? list.map(t =>
      '<tr><td>' + esc(t.team) + '</td><td class="n">' + t.players + '</td>' + (live ? '<td class="n">' + t.plays + '</td>' : '') +
      '<td class="n">' + Math.round(t.total / t.players) + '</td><td>' + esc(t.top ? t.top.name : '–') + '</td></tr>').join('')
      : '<tr><td colspan="5" class="muted">No teams yet.</td></tr>';
    document.querySelectorAll('.live-col').forEach(el => el.classList.toggle('hidden', !live));
  }

  function renderTable() {
    const q = query.trim().toLowerCase();
    const list = rows.filter(r => !q || (r.name + ' ' + r.team).toLowerCase().includes(q))
      .sort((a, b) => {
        const x = a[sortKey], y = b[sortKey];
        return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sortDir;
      });
    document.querySelectorAll('#dash-players th[data-k]').forEach(th => {
      th.classList.toggle('sorted', th.dataset.k === sortKey);
      th.setAttribute('aria-sort', th.dataset.k === sortKey ? (sortDir > 0 ? 'ascending' : 'descending') : 'none');
    });
    $('#dash-count').textContent = list.length + ' of ' + rows.length;
    $('#dash-rows').innerHTML = list.length ? list.map(r =>
      '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.team || '–') + '</td><td class="n">' + r.total + '</td>' +
      '<td class="n">' + r.cleared + '/10</td>' + (live ? '<td class="n">' + r.plays + '</td>' : '') +
      '<td class="n nowrap">' + (r.first ? esc(dateLabel(r.first)) : '–') + '</td><td class="n nowrap">' + esc(ago(r.last)) + '</td></tr>').join('')
      : '<tr><td colspan="7" class="muted">' + (rows.length ? 'No player matches "' + esc(query) + '".' : 'No players yet.') + '</td></tr>';
  }

  function renderFeed() {
    const events = [];
    rows.forEach(r => r.history.forEach(h => events.push({ name: r.name, team: r.team, l: +h.l, s: +h.s, t: +h.t })));
    events.sort((a, b) => b.t - a.t);
    $('#dash-feed').innerHTML = events.length ? events.slice(0, 20).map(e => {
      const L = D.LEVELS[e.l - 1], pass = L && e.s >= L.goal;
      return '<li><span class="dotk ' + (pass ? 'ok' : '') + '" aria-hidden="true">' + (pass ? '✓' : '·') + '</span><div><b>' + esc(e.name) + '</b>' +
        (e.team ? ' <small>' + esc(e.team) + '</small>' : '') + '<br>scored <b>' + e.s + '</b> on Level ' + e.l + (L ? ' · ' + esc(L.name) : '') +
        (pass ? ' <em>cleared</em>' : '') + '</div><time>' + esc(ago(e.t)) + '</time></li>';
    }).join('') : '<li class="muted">' + (live ? 'Recent games will appear here as people play.' : 'Recent games appear on the live claude.ai link.') + '</li>';
  }

  // ---------- controls ----------
  $('#dash-search').addEventListener('input', e => { query = e.target.value; renderTable(); });
  document.querySelectorAll('#dash-players th[data-k]').forEach(th => th.addEventListener('click', () => {
    const k = th.dataset.k;
    if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = (k === 'name' || k === 'team') ? 1 : -1; }
    renderTable();
  }));
  $('#dash-refresh').addEventListener('click', () => { if (window.Sound) Sound.click(); open(); });
  $('#dash-copy').addEventListener('click', async () => {
    if (window.Sound) Sound.click();
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const head = ['Name', 'Team', 'Total score', 'Levels cleared', 'Games played', 'First played', 'Last played']
      .concat(D.LEVELS.map((_, i) => 'Level ' + (i + 1) + ' best'));
    const lines = [head].concat(rows.map(r => [r.name, r.team, r.total, r.cleared, r.plays,
      r.first ? new Date(r.first).toLocaleString() : '', r.last ? new Date(r.last).toLocaleString() : ''].concat(r.best)));
    const btn = $('#dash-copy');
    try { await navigator.clipboard.writeText(lines.map(l => l.map(q).join(',')).join('\n')); btn.textContent = '✓ Copied: paste into Excel or Sheets'; }
    catch (e) { btn.textContent = 'Copy was blocked by the browser'; }
    setTimeout(() => { btn.textContent = '📋 Copy as CSV'; }, 2600);
  });

  // hover / tap tooltip for chart marks
  const tip = $('#dash-tip');
  function showTip(el, x, y) {
    tip.textContent = el.dataset.tip; tip.classList.remove('hidden');
    const w = tip.offsetWidth;
    tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2)) + 'px';
    tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + 'px';
  }
  const dash = $('#screen-dash');
  dash.addEventListener('pointermove', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.classList.add('hidden'); });
  dash.addEventListener('pointerleave', () => tip.classList.add('hidden'));
  dash.addEventListener('scroll', () => tip.classList.add('hidden'), true);

  window.Dashboard = { open, close };
  if (document.body.classList.contains('standalone')) open();
})();
