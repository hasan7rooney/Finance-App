'use strict';
/* Minesweeper — tap to open, long-press (or Flag mode) to flag. First tap is always safe.
   No-guess boards (on by default): every board can be solved by logic alone.
   Levels: Easy, Medium, Hard, Expert, Custom. Pinch or ± to zoom. Stats per level. Optional "?" marks. */
const MINES_LV = { easy: { c: 8, r: 10, m: 10, n: 'Easy' }, medium: { c: 10, r: 14, m: 24, n: 'Medium' }, hard: { c: 12, r: 18, m: 42, n: 'Hard' }, expert: { c: 16, r: 30, m: 99, n: 'Expert' } };
GAMES.push({
  id: 'mines', name: 'Minesweeper', emoji: '💣', grad: 'linear-gradient(135deg,#868e96,#343a40)', tagline: 'No-guess boards',
  stat: d => {
    const lv = d.lv || {}; const p = ['easy', 'medium', 'hard', 'expert'].filter(k => lv[k]?.best).map(k => `${MINES_LV[k].n.slice(0, 3)} ${fmtTime(lv[k].best)}`);
    if (p.length) return 'Best ' + p.slice(0, 3).join(' · ');
    const b = d.bestTime || {}; const q = ['easy', 'medium', 'hard'].filter(k => b[k]).map(k => `${MINES_LV[k].n.slice(0, 3)} ${fmtTime(b[k])}`);
    return q.length ? 'Best ' + q.join(' · ') : (d.played ? `${d.wins}/${d.played} won` : '');
  },
  open(ctx) {
    const d = ctx.d; d.lv = d.lv || {};
    // carry over v2.2 best times
    if (d.bestTime && !d.migrated) { Object.entries(d.bestTime).forEach(([k, v]) => { d.lv[k] = d.lv[k] || {}; d.lv[k].best = v; }); d.migrated = true; }
    if (d.noGuess === undefined) d.noGuess = true;
    let S_, timer, flagMode = false, cs = 30, fit = 30;
    ctx.el.innerHTML = `<div class="ms-top"><span id="ms-left">💣 0</span><button class="ms-face" id="ms-face">🙂</button><span id="ms-time">⏱ 0:00</span></div>
      <div class="ms-sub" id="ms-sub"></div>
      <div class="ms-wrap" id="ms-wrap"><div class="ms-grid" id="ms-grid"></div></div>
      <div class="ms-bottom"><div class="seg ms-mode" id="ms-mode"><button data-mm="dig" class="on">⛏️ Dig</button><button data-mm="flag">🚩 Flag</button></div>
        <div class="ms-zoom"><button data-z="-1" aria-label="Zoom out">−</button><button data-z="1" aria-label="Zoom in">＋</button></div></div>`;
    const grid = $('#ms-grid'), wrap = $('#ms-wrap');
    const persist = () => { d.save = S_; ctx.save(); };
    const lvName = () => S_.level === 'custom' ? `Custom ${S_.c}×${S_.r}` : MINES_LV[S_.level].n;
    function start(level, custom) {
      const L = level === 'custom' ? custom : MINES_LV[level];
      S_ = { level, c: L.c, r: L.r, m: L.m, mines: null, open: Array(L.c * L.r).fill(0), flag: Array(L.c * L.r).fill(0), time: 0, over: false, started: false, ng: null };
      d.lastLevel = level; if (custom) d.custom = custom;
      $('#g-over').hidden = true; build(); draw(); persist(); clearInterval(timer);
    }
    const nbOf = (i, c, r) => { const x = i % c, y = Math.floor(i / c), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < c && ny >= 0 && ny < r) out.push(ny * c + nx); } return out; };
    const nb = i => nbOf(i, S_.c, S_.r);
    const count = i => nb(i).filter(j => S_.mines[j]).length;

    /* ---------- no-guess generation ---------- */
    function randomMines(c, r, m, safe) {
      const n = c * r; const avoid = new Set([safe, ...nbOf(safe, c, r)]);
      const pool = [...Array(n).keys()].filter(i => !avoid.has(i));
      const spots = shuffle(pool).slice(0, Math.min(m, pool.length)); const mines = new Uint8Array(n); spots.forEach(i => mines[i] = 1); return mines;
    }
    function solvable(c, r, mines, safe) { // simulate a perfect logical player (single + subset rules)
      const n = c * r; const NB = Array.from({ length: n }, (_, i) => nbOf(i, c, r));
      const num = new Int8Array(n); for (let i = 0; i < n; i++) num[i] = NB[i].reduce((s, j) => s + mines[j], 0);
      const open = new Uint8Array(n), flag = new Uint8Array(n); let safeLeft = n - mines.reduce((a, b) => a + b, 0);
      const reveal = s => { const st = [s]; while (st.length) { const k = st.pop(); if (open[k]) continue; open[k] = 1; safeLeft--; if (!num[k]) NB[k].forEach(j => { if (!open[j]) st.push(j); }); } };
      reveal(safe);
      let progress = true;
      while (progress && safeLeft > 0) {
        progress = false; const cons = [];
        for (let i = 0; i < n; i++) {
          if (!open[i] || !num[i]) continue;
          const U = []; let F = 0; for (const j of NB[i]) { if (flag[j]) F++; else if (!open[j]) U.push(j); }
          if (!U.length) continue;
          const need = num[i] - F;
          if (need === 0) { U.forEach(j => { if (!open[j]) reveal(j); }); progress = true; }
          else if (need === U.length) { U.forEach(j => flag[j] = 1); progress = true; }
          else cons.push({ U, need, set: new Set(U) });
        }
        if (progress) continue;
        // subset rule
        outer: for (let a = 0; a < cons.length; a++) for (let b = 0; b < cons.length; b++) {
          if (a === b) continue; const A = cons[a], B = cons[b];
          if (A.U.length >= B.U.length || !A.U.every(x => B.set.has(x))) continue;
          const diff = B.U.filter(x => !A.set.has(x)), k = B.need - A.need;
          if (k === 0) { diff.forEach(j => { if (!open[j]) reveal(j); }); progress = true; break outer; }
          if (k === diff.length) { diff.forEach(j => flag[j] = 1); progress = true; break outer; }
        }
      }
      return safeLeft === 0;
    }
    function plant(safe) {
      const { c, r, m } = S_; let mines, ok = false, tries = 0; const t0 = performance.now();
      if (d.noGuess && m < c * r - 9) {
        while (!ok && performance.now() - t0 < 900 && tries < 3000) { tries++; mines = randomMines(c, r, m, safe); ok = solvable(c, r, mines, safe); }
      } else mines = randomMines(c, r, m, safe);
      S_.mines = Array.from(mines); S_.ng = d.noGuess ? ok : null;
      if (d.noGuess && !ok) toast('This board may need a guess — couldn’t find a no-guess one in time');
      S_.started = true; d.played++; lvStat().played = (lvStat().played || 0) + 1; startTimer();
    }
    const lvStat = () => (d.lv[S_.level === 'custom' ? 'custom' : S_.level] = d.lv[S_.level === 'custom' ? 'custom' : S_.level] || {});

    /* ---------- board ---------- */
    function fitSize() { fit = Math.max(14, Math.min(46, Math.floor((wrap.clientWidth - 12 - (S_.c - 1) * 2) / S_.c))); }
    function setCs(v) { cs = Math.max(fit, Math.min(48, v)); grid.style.setProperty('--cs', cs + 'px'); }
    function build() {
      grid.style.gridTemplateColumns = `repeat(${S_.c},var(--cs))`;
      grid.innerHTML = Array.from({ length: S_.c * S_.r }, (_, i) => `<button class="ms-cell" data-i="${i}"></button>`).join('');
      requestAnimationFrame(() => { fitSize(); setCs(fit); });
      $('#ms-sub').innerHTML = `${lvName()} · ${S_.m} mines${d.noGuess ? ' · <span class="ng">✓ no-guess</span>' : ''}`;
    }
    function startTimer() { clearInterval(timer); timer = setInterval(() => { if (document.hidden || S_.over) return; S_.time++; $('#ms-time').textContent = '⏱ ' + fmtTime(S_.time); if (S_.time % 5 === 0) persist(); }, 1000); }
    function draw() {
      const els = grid.children;
      for (let i = 0; i < els.length; i++) {
        const el = els[i]; let cls = 'ms-cell', txt = '';
        if (S_.open[i]) {
          cls += ' open';
          if (S_.mines && S_.mines[i]) { cls += ' boom'; txt = '💣'; }
          else { const n = count(i); if (n) { txt = n; cls += ' n' + n; } }
        } else if (S_.flag[i] === 1) { cls += ' flag'; txt = '🚩'; if (S_.over && S_.mines && !S_.mines[i]) txt = '❌'; }
        else if (S_.flag[i] === 2) { cls += ' qm'; txt = '?'; }
        else if (S_.over && S_.mines && S_.mines[i]) { cls += ' mine'; txt = '💣'; }
        el.className = cls; el.textContent = txt;
      }
      $('#ms-left').textContent = '💣 ' + (S_.m - S_.flag.filter(v => v === 1).length);
      $('#ms-time').textContent = '⏱ ' + fmtTime(S_.time);
      $('#ms-face').textContent = S_.over ? (S_.won ? '😎' : '😵') : '🙂';
    }
    function reveal(i) {
      if (S_.over || S_.flag[i] === 1) return;
      if (!S_.mines) plant(i);
      if (S_.open[i]) { // chord: open neighbours if flags match
        const n = count(i); if (n && nb(i).filter(j => S_.flag[j] === 1).length === n) nb(i).forEach(j => { if (!S_.open[j] && S_.flag[j] !== 1) openCell(j); });
      } else openCell(i);
      draw(); persist(); check();
    }
    function openCell(i) {
      const stack = [i];
      while (stack.length) {
        const k = stack.pop(); if (S_.open[k] || S_.flag[k] === 1) continue;
        S_.open[k] = 1; S_.flag[k] = 0;
        if (S_.mines[k]) { S_.over = true; S_.won = false; return; }
        if (!count(k)) nb(k).forEach(j => { if (!S_.open[j]) stack.push(j); });
      }
    }
    function cycleFlag(i) { if (S_.over || S_.open[i]) return; S_.flag[i] = d.qmarks ? (S_.flag[i] + 1) % 3 : (S_.flag[i] ? 0 : 1); draw(); persist(); }
    function check() {
      const L = lvStat();
      if (S_.over && !S_.won) {
        clearInterval(timer); L.streak = 0; persist(); ctx.save();
        setTimeout(() => ctx.over({ emoji: '💥', title: 'Boom!', lines: [`${lvName()} · ${fmtTime(S_.time)}`, `Won ${L.wins || 0} of ${L.played || 0} · streak reset`], again: () => start(S_.level, d.custom), label: 'Try again' }), 700); return;
      }
      const safe = S_.open.filter((v, i) => v && !S_.mines[i]).length;
      if (safe === S_.c * S_.r - S_.m) {
        S_.over = true; S_.won = true; clearInterval(timer); d.wins++;
        L.wins = (L.wins || 0) + 1; L.streak = (L.streak || 0) + 1; L.bestStreak = Math.max(L.bestStreak || 0, L.streak);
        const rec = !L.best || S_.time < L.best; if (rec) L.best = S_.time;
        S_.mines.forEach((m, i) => { if (m) S_.flag[i] = 1; });
        draw(); persist();
        setTimeout(() => ctx.over({ emoji: '😎', title: 'Cleared!', lines: [`${lvName()} · <b>${fmtTime(S_.time)}</b>${rec ? ' · new best!' : ''}`, `Win streak <b>${L.streak}</b>🔥 · won ${L.wins} of ${L.played}`], again: () => start(S_.level, d.custom) }), 500);
      }
    }

    /* ---------- input: tap / long-press / pinch ---------- */
    let pressT = null, longFired = false, downAt = null, pinch = null;
    grid.addEventListener('pointerdown', e => {
      const c = e.target.closest('.ms-cell'); if (!c || pinch) return; longFired = false; downAt = { x: e.clientX, y: e.clientY };
      pressT = setTimeout(() => { longFired = true; cycleFlag(+c.dataset.i); }, 380);
    });
    grid.addEventListener('pointermove', e => { if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 8) clearTimeout(pressT); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => grid.addEventListener(t, () => { clearTimeout(pressT); downAt = null; }));
    grid.addEventListener('contextmenu', e => { e.preventDefault(); const c = e.target.closest('.ms-cell'); if (c && !longFired) cycleFlag(+c.dataset.i); longFired = true; });
    grid.addEventListener('click', e => { const c = e.target.closest('.ms-cell'); if (!c) return; if (longFired) { longFired = false; return; } const i = +c.dataset.i; if (flagMode && !S_.open[i]) cycleFlag(i); else reveal(i); });
    wrap.addEventListener('touchstart', e => { if (e.touches.length === 2) { clearTimeout(pressT); const [a, b] = e.touches; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), cs }; } }, { passive: true });
    wrap.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); const [a, b] = e.touches; setCs(Math.round(pinch.cs * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d)); } }, { passive: false });
    wrap.addEventListener('touchend', e => { if (e.touches.length < 2) setTimeout(() => pinch = null, 50); });
    $('.ms-zoom', ctx.el).addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (b) setCs(cs + (+b.dataset.z) * 6); });
    $('#ms-mode').addEventListener('click', e => { const b = e.target.closest('[data-mm]'); if (!b) return; flagMode = b.dataset.mm === 'flag'; $$('#ms-mode button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#ms-face').onclick = () => start(S_.level, d.custom);
    window.addEventListener('resize', onResize); function onResize() { if (!S_) return; fitSize(); setCs(Math.max(cs, fit)); }

    /* ---------- menus ---------- */
    ctx.button('Level', async () => {
      const lv = await ask('New game', 'Pick a board.', [
        { label: '🙂 Easy · 8×10 · 10 mines', value: 'easy', cls: 'primary' }, { label: '🤔 Medium · 10×14 · 24 mines', value: 'medium', cls: 'primary' },
        { label: '🔥 Hard · 12×18 · 42 mines', value: 'hard', cls: 'primary' }, { label: '💀 Expert · 16×30 · 99 mines', value: 'expert', cls: 'primary' },
        { label: '🛠 Custom…', value: 'custom', cls: '' }]);
      if (lv === 'custom') openCustom(); else if (lv) start(lv);
    }, 'Change level');
    function openCustom() {
      const c0 = d.custom || { c: 10, r: 16, m: 30 };
      openSheet(`<h3>🛠 Custom board</h3>
        <div class="ms-custom"><label>Columns<input class="field num" id="mc-c" inputmode="numeric" value="${c0.c}"></label><label>Rows<input class="field num" id="mc-r" inputmode="numeric" value="${c0.r}"></label><label>Mines<input class="field num" id="mc-m" inputmode="numeric" value="${c0.m}"></label></div>
        <div class="note">Columns 5–24 · rows 5–40 · mines up to 30% of the board.</div>
        <div class="sheet-actions"><button class="btn primary" id="mc-go">Start</button></div>`, (sh, close) => {
        $('#mc-go', sh).onclick = () => {
          const c = Math.max(5, Math.min(24, +$('#mc-c', sh).value || 10)), r = Math.max(5, Math.min(40, +$('#mc-r', sh).value || 16));
          const m = Math.max(1, Math.min(Math.floor(c * r * .3), +$('#mc-m', sh).value || 20));
          close(); start('custom', { c, r, m, n: 'Custom' });
        };
      });
    }
    ctx.button('⋯', () => {
      const rows = [...Object.keys(MINES_LV), 'custom'].map(k => { const L = d.lv[k] || {}; return `<tr><td><b>${k === 'custom' ? 'Custom' : MINES_LV[k].n}</b></td><td>${L.played || 0}</td><td>${L.played ? Math.round((L.wins || 0) / L.played * 100) + '%' : '–'}</td><td>${L.streak || 0}</td><td>${L.bestStreak || 0}</td><td>${L.best ? fmtTime(L.best) : '–'}</td></tr>`; }).join('');
      openSheet(`<h3>💣 Minesweeper</h3>
        <label class="form-l">Stats</label>
        <div class="ms-stats"><table><tr><th></th><th>Played</th><th>Win</th><th>Streak</th><th>Best<br>streak</th><th>Best<br>time</th></tr>${rows}</table></div>
        <label class="form-l">Options</label>
        <div class="list">
          <div class="item"><span class="lbl">✓ No-guess boards<div class="sub">Every board solvable by logic alone</div></span><label class="toggle"><input type="checkbox" id="mo-ng" ${d.noGuess ? 'checked' : ''}><span></span></label></div>
          <div class="item"><span class="lbl">❓ “?” marks<div class="sub">Long-press cycles 🚩 → ? → clear</div></span><label class="toggle"><input type="checkbox" id="mo-q" ${d.qmarks ? 'checked' : ''}><span></span></label></div>
        </div>
        <div class="note">No-guess applies from your next new game.</div>`, sh => {
        sh.addEventListener('change', e => { if (e.target.id === 'mo-ng') d.noGuess = e.target.checked; if (e.target.id === 'mo-q') d.qmarks = e.target.checked; ctx.save(); $('#ms-sub').innerHTML = `${lvName()} · ${S_.m} mines${d.noGuess && !S_.started ? ' · <span class="ng">✓ no-guess</span>' : (S_.ng ? ' · <span class="ng">✓ no-guess</span>' : '')}`; });
      });
    }, 'Stats and options');

    const s = d.save;
    if (s && !s.over && s.open) { S_ = { ng: null, ...s }; build(); draw(); if (S_.started) startTimer(); if (S_.started && !S_.ng) $('#ms-sub').textContent = lvName() + ` · ${S_.m} mines`; }
    else start(d.lastLevel || 'easy', d.custom);
    return { close() { clearInterval(timer); window.removeEventListener('resize', onResize); if (S_) persist(); } };
  },
});
