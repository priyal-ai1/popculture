/* =========================================================
   POP CULTURE – screens & UI wiring
   ========================================================= */
(function () {
  'use strict';
  const D = window.GAME_DATA, C = window.POP_CONFIG || {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NOTE_COLORS = ['#ffd166', '#ff8fab', '#8ecae6', '#b9fbc0', '#cdb4db'];
  let currentScreen = 'home';

  // ---------- screens ----------
  function show(name) {
    currentScreen = name;
    document.querySelectorAll('.screen').forEach(el => el.classList.toggle('active', el.id === 'screen-' + name));
    $('#hud').classList.toggle('hidden', !(name === 'play' || name === 'pause'));
    if (name === 'home') { refreshHome(); renderHomeBoard(); }
    if (name === 'levels') renderLevels();
    if (name === 'leaderboard') renderLeaderboard();
    if (name === 'dash') Dashboard.open(); else Dashboard.close();
    if (name !== 'play' && name !== 'pause' && Game.mode !== 'attract') Game.toMenu();
  }

  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (!go) return;
    Sound.unlock(); Sound.click();
    const dest = go.dataset.go;
    if (dest === 'levels' && !syncPlayer(true)) return;
    show(dest);
  });

  // ---------- player ----------
  function syncPlayer(require) {
    const name = Store.clean($('#in-name').value), team = Store.clean($('#in-team').value);
    if (require && !name) {
      if (currentScreen !== 'home') show('home');
      const f = $('#in-name');
      f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); f.focus();
      return false;
    }
    Store.setPlayer(name, team);
    return true;
  }
  ['#in-name', '#in-team'].forEach(s => $(s).addEventListener('input', () => { syncPlayer(false); refreshPlayBtn(); }));
  $('#player-form').addEventListener('submit', e => { e.preventDefault(); $('#btn-play').click(); });

  function refreshPlayBtn() {
    const p = Store.player;
    const lvl = p.name ? Store.progress().unlocked : 1;
    $('#btn-play').innerHTML = '▶ PLAY <small>LEVEL ' + lvl + '</small>';
  }
  function refreshHome() {
    $('#in-name').value = Store.player.name || '';
    $('#in-team').value = Store.player.team || '';
    refreshPlayBtn();
  }

  // ---------- play ----------
  function startLevel(i) {
    Sound.unlock();
    show('play');
    Game.start(i);
  }
  $('#btn-play').addEventListener('click', () => {
    Sound.unlock(); Sound.click();
    if (!syncPlayer(true)) return;
    startLevel(Store.progress().unlocked - 1);
  });

  // HUD: write to the DOM only when values change
  const hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; document.getElementById(id).textContent = v; } }
  Game.onHud = s => {
    setText('hud-score', String(s.score));
    setText('hud-goal', String(s.goal));
    setText('hud-time', String(Math.ceil(s.time)));
    setText('hud-level', 'LEVEL ' + (s.level + 1) + ' · ' + s.name.toUpperCase());
    $('#hud-time-box').classList.toggle('danger', s.time <= 10);
    const pct = Math.min(100, Math.round(100 * s.score / s.goal)) + '%';
    if (hudCache.bar !== pct) { hudCache.bar = pct; $('#hud-goalbar').style.width = pct; $('#hud-goalwrap').classList.toggle('reached', s.score >= s.goal); }
    const fxHtml = s.fx.map(f => '<span class="chip" style="--c:' + f.color + '">' + f.label + ' ' + Math.ceil(f.t) + 's</span>').join('');
    if (hudCache.fx !== fxHtml) { hudCache.fx = fxHtml; $('#hud-effects').innerHTML = fxHtml; }
  };

  // ---------- pause ----------
  function pause() { if (Game.pause()) show('pause'); }
  Game.onAutoPause = () => show('pause');
  $('#btn-pause').addEventListener('click', () => { Sound.click(); pause(); });
  $('#btn-resume').addEventListener('click', () => { Sound.click(); show('play'); Game.resume(); });
  $('#btn-restart').addEventListener('click', () => { Sound.click(); startLevel(Game.level); });
  $('#btn-quit').addEventListener('click', () => { Sound.click(); show('home'); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (currentScreen === 'play') pause();
      else if (currentScreen === 'pause') { show('play'); Game.resume(); }
    }
  });

  // ---------- sound toggle ----------
  function applyMute() {
    Sound.setMuted(Store.muted);
    Sound.setMusic(Store.musicOn);
    document.querySelectorAll('.mute-btn').forEach(b => { b.textContent = Store.muted ? '🔇' : '🔊'; b.setAttribute('aria-label', Store.muted ? 'Unmute' : 'Mute'); });
    document.querySelectorAll('.music-btn').forEach(b => { b.classList.toggle('off', !Store.musicOn); b.setAttribute('aria-label', Store.musicOn ? 'Music off' : 'Music on'); b.title = Store.musicOn ? 'Music on' : 'Music off'; });
  }
  document.querySelectorAll('.music-btn').forEach(b => b.addEventListener('click', () => { Store.setMusic(!Store.musicOn); applyMute(); Sound.unlock(); Sound.click(); }));
  document.querySelectorAll('.mute-btn').forEach(b => b.addEventListener('click', () => { Store.setMuted(!Store.muted); applyMute(); Sound.unlock(); Sound.click(); }));

  // ---------- results ----------
  let lastRes = null;
  Game.onEnd = async res => {
    lastRes = res;
    const improved = Store.record(res.level, res.score, res.stars, res.passed);
    res.passed ? Sound.win() : Sound.lose();
    const last = res.level === D.LEVELS.length - 1;
    $('#res-title').textContent = res.passed ? (last ? 'Week conquered! 🏆' : pick(D.PASS_TITLES)) : pick(D.FAIL_TITLES);
    $('#res-level').textContent = 'Level ' + (res.level + 1) + ' · ' + D.LEVELS[res.level].name;
    $('#res-stars').innerHTML = [1, 2, 3].map(n => '<span class="star ' + (res.stars >= n ? 'on' : '') + '" style="animation-delay:' + (n * 0.18) + 's">★</span>').join('');
    $('#res-score').textContent = res.score;
    $('#res-goal').textContent = res.goal;
    $('#res-best').textContent = improved && res.score > 0 ? '🎉 New personal best!' : 'Your best: ' + Store.progress().best[res.level];
    $('#res-popped').textContent = res.popped;
    $('#res-acc').textContent = res.accuracy + '%';
    $('#res-combo').textContent = res.bestCombo;
    $('#res-power').textContent = res.powerups;
    $('#res-tip').textContent = '💡 ' + pick(D.TIPS);
    $('#btn-next').classList.toggle('hidden', !(res.passed && !last));
    $('#btn-retry').textContent = res.passed ? '↻ Replay' : '↻ Try again';
    $('#res-total').textContent = Store.total();
    $('#res-badges').innerHTML = (res.badges || []).map((b, i) => '<span class="badge-chip" style="animation-delay:' + (0.5 + i * 0.15) + 's">' + b.icon + ' <b>' + esc(b.name) + '</b> <small>' + esc(b.desc) + '</small></span>').join('');
    if (res.badges && res.badges.length) Sound.badge();
    $('#btn-brag').classList.toggle('pulse', res.score > 0);
    show('result');

    const st = $('#res-submit');
    if (res.score <= 0) { st.textContent = ''; return; }
    const mode = await Leaderboard.mode();
    if (mode === 'local') { st.textContent = 'Score saved on this device.'; return; }
    st.textContent = 'Posting to the live leaderboard…';
    const p = Store.player;
    const r = await Leaderboard.submit({ name: p.name, team: p.team, level: res.level + 1, score: res.score, stars: res.stars, popped: res.popped, accuracy: res.accuracy, badges: (res.badges || []).map(b => b.name) });
    st.textContent = r.ok ? '✓ Posted to the live leaderboard'
      : mode === 'cloud' ? 'Saved on this device. (Only invited colleagues can post to the live board.)'
      : 'Saved offline and will post automatically when you reconnect.';
  };
  function bragData(kind) {
    const p = Store.player;
    return Object.assign({ kind, name: p.name, team: p.team }, lastRes || {});
  }
  $('#btn-brag').addEventListener('click', () => { if (lastRes) Social.open(bragData('score')); });
  $('#btn-challenge').addEventListener('click', () => { if (lastRes) Social.open(bragData('challenge')); });
  let myRank = null;
  $('#lb-share').addEventListener('click', () => {
    if (!myRank) return;
    const p = Store.player;
    Social.open({ kind: 'rank', name: p.name, team: p.team, rank: myRank.rank, score: myRank.score, badges: [] });
  });
  $('#btn-next').addEventListener('click', () => { Sound.click(); startLevel(Game.level + 1); });
  $('#btn-retry').addEventListener('click', () => { Sound.click(); startLevel(Game.level); });

  // ---------- levels ----------
  function renderLevels() {
    const r = Store.progress();
    $('#levels-total').textContent = Store.total(r);
    $('#level-grid').innerHTML = D.LEVELS.map((L, i) => {
      const locked = i + 1 > r.unlocked;
      const stars = [1, 2, 3].map(n => '<i class="' + (r.stars[i] >= n ? 'on' : '') + '">★</i>').join('');
      const tilt = ((i * 37) % 7 - 3) * 0.8;
      return '<button class="level-card' + (locked ? ' locked' : '') + '" data-level="' + i + '"' + (locked ? ' disabled aria-disabled="true"' : '') +
        ' style="--note:' + NOTE_COLORS[i % NOTE_COLORS.length] + ';--tilt:' + tilt + 'deg">' +
        '<span class="lv-num">' + (i + 1) + '</span><span class="lv-name">' + esc(L.name) + '</span>' +
        '<span class="lv-stars">' + stars + '</span>' +
        '<span class="lv-best">' + (r.best[i] ? 'Best ' + r.best[i] : 'Goal ' + L.goal) + '</span>' +
        (locked ? '<span class="lock">🔒</span>' : '') + '</button>';
    }).join('');
  }
  $('#level-grid').addEventListener('click', e => {
    const b = e.target.closest('.level-card');
    if (!b || b.disabled) return;
    Sound.click(); startLevel(+b.dataset.level);
  });

  // ---------- leaderboard ----------
  $('#lb-level').innerHTML = '<option value="0">Overall (all levels)</option>' +
    D.LEVELS.map((L, i) => '<option value="' + (i + 1) + '">Level ' + (i + 1) + ' · ' + esc(L.name) + '</option>').join('');
  $('#lb-level').addEventListener('change', renderLeaderboard);
  $('#lb-refresh').addEventListener('click', () => { Sound.click(); renderLeaderboard(); });

  let lbReq = 0;
  function ago(ms) {
    if (!ms) return '–';
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    return Math.round(h / 24) + ' d ago';
  }
  async function renderLeaderboard() {
    const level = +$('#lb-level').value, req = ++lbReq;
    const body = $('#lb-body'), badge = $('#lb-source'), tracker = $('#lb-tracker');
    body.innerHTML = '<tr><td colspan="7" class="muted">Loading scores…</td></tr>';
    const mode = await Leaderboard.mode();
    let list, live = false;
    if (mode !== 'local') {
      try { if (mode === 'sheet') await Leaderboard.flush(); list = await Leaderboard.top(level); live = true; }
      catch (e) { list = Store.localBoard(level); }
    } else list = Store.localBoard(level);
    const owner = live && mode === 'cloud' && await Leaderboard.isOwner();
    if (req !== lbReq) return; // a newer request has started
    badge.textContent = live ? '● LIVE' : mode !== 'local' ? 'Offline: this device' : 'This device';
    badge.className = 'badge ' + (live ? 'live' : '');
    $('#lb-col-levels').classList.toggle('hidden', level !== 0);
    document.querySelectorAll('.owner-col').forEach(el => el.classList.toggle('hidden', !owner));
    tracker.classList.toggle('hidden', !owner);
    if (owner) {
      const plays = list.reduce((a, r) => a + (r.plays || 0), 0);
      const today = list.filter(r => Date.now() - r.lastPlayed < 864e5).length;
      $('#trk-players').textContent = list.length;
      $('#trk-plays').textContent = plays;
      $('#trk-today').textContent = today;
      lastList = list;
    }
    const me = (Store.player.name + '|' + Store.player.team).toLowerCase();
    const mi = list.findIndex(r => (String(r.name) + '|' + String(r.team || '')).toLowerCase() === me);
    myRank = mi >= 0 && level === 0 ? { rank: mi + 1, score: list[mi].score } : null;
    $('#lb-share').classList.toggle('hidden', !myRank);
    body.innerHTML = list.length ? list.map((r, i) => {
      const mine = (String(r.name) + '|' + String(r.team || '')).toLowerCase() === me;
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1);
      return '<tr class="' + (mine ? 'me' : '') + '"><td>' + medal + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.team || '–') + '</td>' +
        (level === 0 ? '<td>' + (+r.levels || 0) + '/10</td>' : '') +
        (owner ? '<td class="num-s">' + (+r.plays || 0) + '</td><td class="num-s">' + esc(ago(r.lastPlayed)) + '</td>' : '') +
        '<td class="num">' + (+r.score || 0) + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="muted">No scores yet. Be the first! 🎈</td></tr>';
  }
  let lastList = [];


  // ---------- home-screen top players (visible to everyone) ----------
  let hbReq = 0;
  async function renderHomeBoard() {
    const req = ++hbReq;
    const mode = await Leaderboard.mode();
    let list, live = false;
    if (mode !== 'local') { try { list = await Leaderboard.top(0); live = true; } catch (e) { list = Store.localBoard(0); } }
    else list = Store.localBoard(0);
    if (req !== hbReq) return;
    $('#hb-source').textContent = live ? '● LIVE' : 'This device';
    $('#hb-source').className = 'badge ' + (live ? 'live' : '');
    const me = (Store.player.name + '|' + Store.player.team).toLowerCase();
    $('#hb-list').innerHTML = list.length ? list.slice(0, 5).map((r, i) => {
      const mine = (String(r.name) + '|' + String(r.team || '')).toLowerCase() === me;
      return '<li class="' + (mine ? 'me' : '') + '"><span class="hb-rank">' + (['🥇', '🥈', '🥉'][i] || (i + 1)) + '</span><span class="hb-name">' + esc(r.name) +
        (r.team ? ' <small>' + esc(r.team) + '</small>' : '') + '</span><b>' + (+r.score || 0) + '</b></li>';
    }).join('') : '<li class="muted">No scores yet. Be the first on the board! 🎈</li>';
  }
  setInterval(() => { if (currentScreen === 'home' && !document.hidden) renderHomeBoard(); }, 30000);

  // ---------- how-to legend ----------
  function legend(sel, items, descFn, cls) {
    $(sel).innerHTML = items.map(d => '<div class="legend-item ' + cls + '"><span class="dot" style="--c:' + (d.color || '#222') + '">' + d.face + '</span><div><b>' + esc(d.label) + '</b><small>' + esc(descFn(d)) + '</small></div></div>').join('');
  }
  legend('#legend-neg', D.NEGATIVE, d => '+' + d.pts + ' points', 'neg');
  legend('#legend-pos', D.POSITIVE, d => d.desc, 'pos');
  legend('#legend-haz', D.HAZARDS, d => d.desc, 'haz');

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ---------- boot ----------
  if (C.EVENT_NAME) $('#event-name').textContent = C.EVENT_NAME;
  applyMute();
  refreshHome();
  renderHomeBoard();
  Leaderboard.flush();
  // Owner dashboard button: on claude.ai only the owner sees it; on the website (Vercel)
  // it shows for everyone but the dashboard itself asks for the owner's password.
  Leaderboard.mode().then(async m => {
    const show = m === 'cloud' ? await Leaderboard.isOwner() : true;
    $('#btn-dash').classList.toggle('hidden', !show);
    if (show && location.hash === '#dashboard') show && document.querySelector('#btn-dash').click();
  }).catch(() => {});
})();
