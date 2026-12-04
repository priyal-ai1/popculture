/* =========================================================
   POP CULTURE – social: brag cards, share links, challenges
   ========================================================= */
window.Social = (function () {
  'use strict';
  const D = window.GAME_DATA, C = window.POP_CONFIG || {};
  const $ = s => document.querySelector(s);
  const FALLBACK_URL = 'https://claude.ai/artifact/G9J5LRm2Q98VyFYDzZ8wwF';
  const inArtifact = !!(window.claude && typeof window.claude.use === 'function');
  let current = null, cardBlob = null;

  // The public link to the game: the config value, else this site's own address
  // (GitHub Pages / Vercel), else the claude.ai link.
  function gameUrl() {
    if (C.SHARE_URL) return C.SHARE_URL;
    if (!inArtifact && /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)) return location.origin + location.pathname;
    return FALLBACK_URL;
  }
  const starsTxt = n => n ? '⭐'.repeat(n) : '';

  function messageFor(d) {
    const url = gameUrl();
    if (d.kind === 'rank') {
      return { text: '🏆 I\'m #' + d.rank + ' on the Pop Culture leaderboard with ' + d.score + ' points! 🎈 Think you can knock me off? #PopCulture #WellnessAtWork', url };
    }
    if (d.kind === 'challenge') {
      return { text: '🎯 Challenge accepted? I scored ' + d.score + ' on Level ' + (d.level + 1) + ' (' + D.LEVELS[d.level].name + ') in Pop Culture. Beat it in 60 seconds! 🎈', url };
    }
    const lines = [
      '🎈 I just blasted ' + d.popped + ' stress balloons and scored ' + d.score + ' on Level ' + (d.level + 1) + ' · ' + D.LEVELS[d.level].name + ' in Pop Culture! ' + starsTxt(d.stars),
      d.badges && d.badges.length ? 'Badges unlocked: ' + d.badges.map(b => b.icon + ' ' + b.name).join(', ') : '',
      'Slash the stress, collect the good vibes. Can you beat me? 👇',
      '#PopCulture #WellnessAtWork #OfficeVibes'
    ].filter(Boolean);
    return { text: lines.join('\n'), url };
  }

  function links(m) {
    const t = encodeURIComponent(m.text), u = encodeURIComponent(m.url), tu = encodeURIComponent(m.text + '\n' + m.url);
    return {
      linkedin: 'https://www.linkedin.com/feed/?shareActive=true&text=' + tu,
      x: 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u,
      whatsapp: 'https://wa.me/?text=' + tu,
      teams: 'https://teams.microsoft.com/share?href=' + u + '&msgText=' + t,
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + u
    };
  }

  // ---------- score card image (1200×630, the size social feeds preview) ----------
  function drawCard(d) {
    const W = 1200, H = 630;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const DISP = '"Lilita One","Arial Rounded MT Bold","Trebuchet MS",sans-serif';
    const BODY = 'Nunito, system-ui, sans-serif';
    const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1a2744'); g.addColorStop(1, '#2b3f66');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // dusk window glow
    g = c.createRadialGradient(W * 0.78, H * 0.3, 20, W * 0.78, H * 0.3, 420);
    g.addColorStop(0, 'rgba(255,158,107,0.35)'); g.addColorStop(1, 'rgba(255,158,107,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // floating balloons
    const balloons = [['#ff5a36', '😫', 930, 170, 58], ['#9b5de5', '😰', 1060, 300, 46], ['#ffd60a', '😄', 880, 360, 50], ['#3a7bd5', '😢', 1040, 470, 40], ['#22c55e', '🙏', 960, 520, 34]];
    balloons.forEach(([col, face, x, y, r]) => {
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y + r * 1.1); c.quadraticCurveTo(x + 10, y + r * 1.8, x - 4, y + r * 2.5); c.stroke();
      const bg = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, col); bg.addColorStop(1, col);
      c.fillStyle = bg; c.beginPath(); c.ellipse(x, y, r * 0.92, r * 1.08, 0, 0, Math.PI * 2); c.fill();
      c.font = Math.round(r * 0.9) + 'px ' + EMO; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(face, x, y + 2);
    });
    // confetti
    for (let i = 0; i < 40; i++) {
      c.fillStyle = ['#ff4d6d', '#ffd60a', '#4cc9f0', '#2ec27e', '#ffffff'][i % 5];
      c.save(); c.translate(((i * 137) % 760) + 20, ((i * 89) % 600) + 15); c.rotate(i); c.fillRect(-5, -3, 10, 6); c.restore();
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const stroke = (txt, x, y, size, col) => {
      c.font = size + 'px ' + DISP; c.lineWidth = size * 0.14; c.strokeStyle = '#14213d';
      c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y);
    };
    stroke('POP', 70, 120, 80, '#ff4d6d');
    stroke('CULTURE', 70 + c.measureText('POP ').width, 120, 80, '#ffd60a');
    c.font = '800 26px ' + BODY; c.fillStyle = '#bde0fe'; c.fillText('Slash the stress. Collect the good vibes.', 72, 162);

    const name = (d.name || 'A player') + (d.team ? ' · ' + d.team : '');
    c.font = '900 34px ' + BODY; c.fillStyle = '#ffffff'; c.fillText(name.slice(0, 40), 72, 238);
    c.font = '800 24px ' + BODY; c.fillStyle = 'rgba(255,255,255,0.75)';
    const sub = d.kind === 'rank' ? 'Leaderboard rank #' + d.rank : 'Level ' + (d.level + 1) + ' · ' + D.LEVELS[d.level].name;
    c.fillText(sub, 72, 276);
    stroke(String(d.score), 66, 420, 150, '#ffffff');
    c.font = '800 26px ' + BODY; c.fillStyle = 'rgba(255,255,255,0.7)'; c.textAlign = 'left';
    c.fillText(d.kind === 'rank' ? 'total points' : 'points' + (d.stars ? '' : ' · goal ' + D.LEVELS[d.level].goal), 72, 458);
    c.font = '150px ' + DISP;
    const sx = 66 + c.measureText(String(d.score)).width + 36;
    if (d.kind !== 'rank') {
      c.font = '56px ' + EMO;
      for (let i = 0; i < 3; i++) { c.globalAlpha = i < d.stars ? 1 : 0.2; c.fillText('⭐', Math.min(sx, 640) + i * 66, 400); }
      c.globalAlpha = 1;
    }
    // badges
    const badges = (d.badges || []).slice(0, 3);
    let bx = 72;
    badges.forEach(b => {
      c.font = '900 22px ' + BODY;
      const w = c.measureText(b.name).width + 64;
      c.fillStyle = 'rgba(255,214,10,0.18)'; c.strokeStyle = 'rgba(255,214,10,0.7)'; c.lineWidth = 2;
      c.beginPath(); c.roundRect ? c.roundRect(bx, 488, w, 46, 23) : c.rect(bx, 488, w, 46); c.fill(); c.stroke();
      c.font = '24px ' + EMO; c.fillText(b.icon, bx + 14, 520);
      c.font = '900 22px ' + BODY; c.fillStyle = '#ffe58a'; c.fillText(b.name, bx + 48, 519);
      bx += w + 12;
    });
    // footer
    c.fillStyle = '#ff4d6d'; c.fillRect(0, H - 56, W, 56);
    c.font = '900 24px ' + BODY; c.fillStyle = '#ffffff';
    c.fillText('Can you beat me? Play free:', 72, H - 20);
    c.font = '800 22px ' + BODY;
    c.fillText(gameUrl().replace(/^https?:\/\//, '').slice(0, 52), 430, H - 20);
    return cv;
  }

  // ---------- modal ----------
  function open(d) {
    current = d;
    const m = messageFor(d), L = links(m);
    $('#brag-title').textContent = d.kind === 'rank' ? 'Share your rank 🏆' : d.kind === 'challenge' ? 'Challenge a colleague 🎯' : 'Brag about it! 📣';
    $('#brag-text').value = m.text + '\n' + m.url;
    Object.keys(L).forEach(k => { const a = $('#share-' + k); if (a) a.href = L[k]; });
    const cv = drawCard(d);
    $('#brag-img').src = cv.toDataURL('image/png');
    cardBlob = null;
    if (cv.toBlob) cv.toBlob(b => { cardBlob = b; refreshNative(); }, 'image/png');
    $('#brag-download').classList.toggle('hidden', inArtifact); // downloads are blocked inside claude.ai
    $('#brag-save-hint').textContent = inArtifact ? 'Tip: right-click (or long-press on a phone) the card to save the image.' : '';
    refreshNative();
    $('#brag-modal').classList.remove('hidden');
    Sound.click();
  }
  function refreshNative() {
    const can = !!navigator.share && !inArtifact;
    $('#brag-native').classList.toggle('hidden', !can);
  }
  function close() { $('#brag-modal').classList.add('hidden'); }

  $('#brag-close').addEventListener('click', close);
  $('#brag-modal').addEventListener('click', e => { if (e.target.id === 'brag-modal') close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#brag-modal').classList.contains('hidden')) close(); });

  $('#brag-copy').addEventListener('click', async () => {
    const btn = $('#brag-copy');
    try { await navigator.clipboard.writeText($('#brag-text').value); btn.textContent = '✓ Copied!'; }
    catch (e) { $('#brag-text').select(); btn.textContent = 'Press Ctrl/Cmd + C'; }
    setTimeout(() => { btn.textContent = '📋 Copy message'; }, 2200);
  });
  $('#brag-download').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = $('#brag-img').src; a.download = 'pop-culture-score.png';
    document.body.appendChild(a); a.click(); a.remove();
  });
  $('#brag-native').addEventListener('click', async () => {
    const m = messageFor(current);
    const data = { title: 'Pop Culture', text: m.text, url: m.url };
    try {
      if (cardBlob && window.File) {
        const file = new File([cardBlob], 'pop-culture-score.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) data.files = [file];
      }
      await navigator.share(data);
    } catch (e) { /* the player cancelled */ }
  });
  document.querySelectorAll('.share-grid a').forEach(a => a.addEventListener('click', () => Sound.click()));

  return { open, gameUrl };
})();
