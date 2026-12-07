'use strict';
/* Block puzzle — drag shapes onto a 9×9 board; full rows, columns and 3×3 squares clear.
   Modes: Classic (endless), Blitz (3 minutes), Daily (same pre-filled board + pieces all day).
   Undo: 1 to start, +1 for clearing 2+ lines at once (max 3). Themes. Top 10 scores. */
GAMES.push({
  id: 'blocks', name: 'Block Puzzle', emoji: '🧩', grad: 'linear-gradient(135deg,#7b61ff,#4f8cff)', tagline: 'Drag, fit, clear',
  stat: d => [d.best ? `Best <b>${d.best.toLocaleString()}</b>` : '', d.bestBlitz ? `Blitz <b>${d.bestBlitz.toLocaleString()}</b>` : ''].filter(Boolean).join(' · '),
  open(ctx) {
    const N = 9, BLITZ = 180, MAX_UNDO = 3;
    const SHAPES = [
      [[0, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
      [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
      [[0, 0], [0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
      [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 1], [1, 1], [2, 1], [2, 0]], [[0, 0], [0, 1], [1, 0], [2, 0]], [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[0, 0], [0, 1], [0, 2], [1, 1]], [[1, 0], [1, 1], [1, 2], [0, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 1], [1, 1], [2, 1], [1, 0]],
      [[0, 0], [0, 1], [1, 1], [1, 2]], [[0, 1], [0, 2], [1, 0], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], [[0, 2], [1, 2], [2, 2], [2, 1], [2, 0]],
      [[0, 0], [1, 1]], [[0, 1], [1, 0]],
    ];
    const THEMES = {
      classic: { name: '🎨 Classic', cols: ['#ff6b6b', '#ffa94d', '#ffd43b', '#51cf66', '#22b8cf', '#4c6ef5', '#9775fa', '#f06595'] },
      wood: { name: '🪵 Wood', cols: ['#c8915a', '#a86f3c', '#d9a86c', '#8f5a2e', '#e0b77f', '#b5794a', '#9c6638', '#cf9b62'] },
      neon: { name: '⚡ Neon', cols: ['#ff2e88', '#00e5ff', '#39ff14', '#ffe600', '#bf5fff', '#ff7a00', '#00ff9f', '#4d7cff'] },
      candy: { name: '🍬 Candy', cols: ['#ff8fbf', '#ffb38a', '#ffe27a', '#8fe39a', '#7fd8f5', '#b3a1ff', '#ff9ee0', '#7ff0cf'] },
    };
    const t0 = today();
    let mode = ctx.opts.daily ? 'daily' : (ctx.d.mode || 'classic');
    let G_, timer = null, drag = null;
    const theme = () => THEMES[ctx.d.theme] || THEMES.classic;
    const colOf = v => theme().cols[(v - 1) % 8];

    ctx.el.innerHTML = `<div class="seg full b-modes" id="b-modes"><button data-m="classic">Classic</button><button data-m="blitz">⏱ Blitz</button><button data-m="daily">🏆 Daily</button></div>
      <div class="g-scores three"><div><span>Score</span><b id="b-score">0</b></div><div><span id="b-l2">Best</span><b id="b-best">0</b></div><div><span id="b-l3">Undo</span><b id="b-x">1</b></div></div>
      <div class="b-board" id="b-board"></div><div class="b-tray" id="b-tray"></div><div class="g-hint" id="b-hint">Drag a piece onto the board</div>`;
    const bEl = $('#b-board'), tEl = $('#b-tray');
    bEl.innerHTML = Array.from({ length: 81 }, (_, i) => `<div class="b-cell ${((Math.floor(Math.floor(i / 9) / 3) + Math.floor((i % 9) / 3)) % 2) ? 'alt' : ''}" data-i="${i}"></div>`).join('');
    const cells = $$('.b-cell', bEl);
    const applyTheme = () => { ctx.el.dataset.theme = ctx.d.theme || 'classic'; };

    /* ---- pieces: random, or seeded for the daily board ---- */
    const dailyRnd = i => mulberry32(daySeed(t0) * 131 + i * 7919)();
    function nextPiece() {
      const r1 = mode === 'daily' ? dailyRnd(G_.seq * 2) : Math.random(), r2 = mode === 'daily' ? dailyRnd(G_.seq * 2 + 1) : Math.random();
      G_.seq++; return { s: Math.floor(r1 * SHAPES.length), c: 1 + Math.floor(r2 * 8) };
    }
    const shape = p => SHAPES[p.s];
    const fits = (s, r, c, b = G_.board) => s.every(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && rr < N && cc >= 0 && cc < N && !b[rr][cc]; });
    const canPlaceAny = s => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(s, r, c)) return true; return false; };
    function dailyBoard() { // scattered pre-filled cells, no full lines
      const rnd = mulberry32(daySeed(t0) * 977); const b = Array.from({ length: N }, () => Array(N).fill(0));
      let placed = 0, guard = 0;
      while (placed < 24 && guard++ < 500) {
        const r = Math.floor(rnd() * N), c = Math.floor(rnd() * N); if (b[r][c]) continue;
        b[r][c] = 1 + Math.floor(rnd() * 8);
        if (b[r].filter(Boolean).length > 6 || b.filter(row => row[c]).length > 6) { b[r][c] = 0; continue; }
        placed++;
      }
      return b;
    }

    /* ---- state ---- */
    const saveKey = () => mode === 'daily' ? 'dailySave' : mode === 'blitz' ? 'blitzSave' : 'save';
    function persist() { const o = { ...G_, date: t0 }; ctx.d[saveKey()] = o; ctx.save(); }
    function fresh() {
      G_ = { board: mode === 'daily' ? dailyBoard() : Array.from({ length: N }, () => Array(N).fill(0)), tray: [], score: 0, combo: 0, undos: 1, seq: 0, snap: null, over: false, time: BLITZ };
      G_.tray = [nextPiece(), nextPiece(), nextPiece()];
      ctx.d.played++; persist(); draw(); startTimer();
    }
    function load() {
      ctx.d.mode = mode === 'daily' ? ctx.d.mode : mode;
      clearInterval(timer);
      const s = ctx.d[saveKey()];
      const valid = s && s.board && !s.over && (mode !== 'daily' || s.date === t0);
      if (valid) { G_ = migrate(s); draw(); startTimer(); }
      else if (mode === 'daily' && s && s.date === t0 && s.over) { G_ = migrate(s); draw(); showDailyDone(); }
      else fresh();
      $$('#b-modes button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    }
    function migrate(s) { // v2.2 saves stored colours as strings
      const COLS = THEMES.classic.cols; const fix = v => typeof v === 'string' ? (COLS.indexOf(v) + 1 || 1) : (v || 0);
      const g = { undos: 1, seq: 0, snap: null, time: BLITZ, ...s };
      g.board = s.board.map(row => row.map(fix));
      g.tray = s.tray.map(p => !p ? null : typeof p.s === 'number' ? p : { s: Math.max(0, SHAPES.findIndex(x => JSON.stringify(x) === JSON.stringify(p.s))), c: fix(p.col) });
      return g;
    }

    function draw() {
      applyTheme();
      cells.forEach((el, i) => { const v = G_.board[Math.floor(i / 9)][i % 9]; el.style.background = v ? colOf(v) : ''; el.style.color = v ? colOf(v) : ''; el.style.removeProperty('--gc'); el.classList.toggle('full', !!v); el.classList.remove('ghost', 'clearing'); });
      $('#b-score').textContent = G_.score.toLocaleString();
      if (mode === 'blitz') { $('#b-l2').textContent = 'Best'; $('#b-best').textContent = Math.max(ctx.d.bestBlitz || 0, G_.score).toLocaleString(); $('#b-l3').textContent = 'Time'; $('#b-x').textContent = fmtTime(G_.time); $('#b-x').classList.toggle('hot', G_.time <= 20); }
      else if (mode === 'daily') { $('#b-l2').textContent = 'Today’s best'; $('#b-best').textContent = Math.max(ctx.d.dailyBest?.date === t0 ? ctx.d.dailyBest.score : 0, G_.score).toLocaleString(); $('#b-l3').textContent = 'Undo'; $('#b-x').textContent = G_.undos; $('#b-x').classList.remove('hot'); }
      else { $('#b-l2').textContent = 'Best'; $('#b-best').textContent = Math.max(ctx.d.best || 0, G_.score).toLocaleString(); $('#b-l3').textContent = 'Undo'; $('#b-x').textContent = G_.undos; $('#b-x').classList.remove('hot'); }
      tEl.innerHTML = G_.tray.map((p, i) => {
        if (!p) return '<div class="b-slot"></div>';
        const s = shape(p); const h = Math.max(...s.map(x => x[0])) + 1, w = Math.max(...s.map(x => x[1])) + 1; const ok = canPlaceAny(s);
        return `<div class="b-slot"><div class="b-piece ${ok ? '' : 'nofit'}" data-p="${i}" style="--w:${w};--h:${h}">${s.map(([r, c]) => `<i style="grid-row:${r + 1};grid-column:${c + 1};background:${colOf(p.c)};color:${colOf(p.c)}"></i>`).join('')}</div></div>`;
      }).join('');
      undoBtn.innerHTML = `↶<small>${G_.undos}</small>`; undoBtn.disabled = !G_.snap || !G_.undos || G_.over;
      $('#b-hint').textContent = mode === 'daily' ? `Daily board · ${shortDate(t0)} · same for everyone today` : mode === 'blitz' ? 'Score as much as you can in 3 minutes' : 'Clear 2+ lines at once to earn an undo';
    }
    function startTimer() {
      clearInterval(timer); if (mode !== 'blitz' || G_.over) return;
      timer = setInterval(() => {
        if (document.hidden || drag) return;
        G_.time--; $('#b-x').textContent = fmtTime(G_.time); $('#b-x').classList.toggle('hot', G_.time <= 20);
        if (G_.time % 5 === 0) persist();
        if (G_.time <= 0) { clearInterval(timer); endGame('⏰', 'Time’s up!'); }
      }, 1000);
    }

    /* ---- dragging ---- */
    const cellSize = () => bEl.getBoundingClientRect().width / N;
    tEl.addEventListener('pointerdown', e => {
      const pe = e.target.closest('.b-piece'); if (!pe || G_.over) return;
      e.preventDefault(); const p = G_.tray[+pe.dataset.p]; const s = shape(p); const cs = cellSize();
      const h = Math.max(...s.map(x => x[0])) + 1, w = Math.max(...s.map(x => x[1])) + 1;
      const fl = document.createElement('div'); fl.className = 'b-piece b-float'; fl.dataset.theme = ctx.d.theme || 'classic'; fl.style.cssText = `--w:${w};--h:${h};--cs:${cs}px`;
      fl.innerHTML = s.map(([r, c]) => `<i style="grid-row:${r + 1};grid-column:${c + 1};background:${colOf(p.c)};color:${colOf(p.c)}"></i>`).join('');
      document.body.appendChild(fl); pe.style.opacity = .25;
      drag = { i: +pe.dataset.p, p, s, fl, w, h, cs, src: pe, pos: null };
      moveFloat(e.clientX, e.clientY);
      try { tEl.setPointerCapture(e.pointerId); } catch {}
    });
    function moveFloat(x, y) {
      const { fl, w, h, cs, s } = drag; const lift = 70; // keep the piece above the finger
      const left = x - (w * cs) / 2, top = y - h * cs - lift + cs / 2;
      fl.style.transform = `translate(${left}px,${top}px)`;
      const br = bEl.getBoundingClientRect();
      const c = Math.round((left - br.left) / cs), r = Math.round((top - br.top) / cs);
      cells.forEach(el => { el.classList.remove('ghost', 'will-clear'); });
      if (r > -h && r < N && c > -w && c < N && fits(s, r, c)) {
        drag.pos = [r, c];
        s.forEach(([dr, dc]) => { const el = cells[(r + dr) * 9 + c + dc]; el.classList.add('ghost'); el.style.setProperty('--gc', colOf(drag.p.c)); });
        // highlight lines this drop would clear
        const b = G_.board.map(row => row.slice()); s.forEach(([dr, dc]) => b[r + dr][c + dc] = 1);
        linesIn(b).forEach(i => cells[i].classList.add('will-clear'));
      } else drag.pos = null;
    }
    tEl.addEventListener('pointermove', e => { if (drag) { e.preventDefault(); moveFloat(e.clientX, e.clientY); } });
    const end = () => {
      if (!drag) return; const { fl, pos, i, p, s, src } = drag; fl.remove(); src.style.opacity = ''; drag = null;
      cells.forEach(el => el.classList.remove('ghost', 'will-clear'));
      if (!pos) return;
      G_.snap = JSON.stringify({ board: G_.board, tray: G_.tray, score: G_.score, combo: G_.combo, seq: G_.seq });
      s.forEach(([dr, dc]) => G_.board[pos[0] + dr][pos[1] + dc] = p.c);
      G_.score += s.length; G_.tray[i] = null;
      clearLines();
    };
    tEl.addEventListener('pointerup', end); tEl.addEventListener('pointercancel', end);
    tEl.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });

    function linesIn(b) {
      const kill = new Set(); let n = 0;
      for (let r = 0; r < N; r++) if (b[r].every(Boolean)) { n++; for (let c = 0; c < N; c++) kill.add(r * 9 + c); }
      for (let c = 0; c < N; c++) if (b.every(row => row[c])) { n++; for (let r = 0; r < N; r++) kill.add(r * 9 + c); }
      for (let br = 0; br < 3; br++) for (let bc = 0; bc < 3; bc++) {
        let full = true; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!b[br * 3 + r][bc * 3 + c]) full = false;
        if (full) { n++; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) kill.add((br * 3 + r) * 9 + bc * 3 + c); }
      }
      kill.n = n; return kill;
    }
    function clearLines() {
      const kill = linesIn(G_.board), n = kill.n;
      if (n) {
        G_.combo++; const pts = n * 18 * G_.combo + (n > 1 ? n * 10 : 0); G_.score += pts;
        let msg = `+${pts}${G_.combo > 1 ? ` · combo ×${G_.combo}` : ''}`;
        if (n >= 2 && G_.undos < MAX_UNDO) { G_.undos++; msg += ' · +1 ↶'; }
        floatText(msg);
      } else G_.combo = 0;
      draw();
      if (n) { kill.forEach(i => cells[i].classList.add('clearing')); setTimeout(() => { kill.forEach(i => G_.board[Math.floor(i / 9)][i % 9] = 0); afterPlace(); }, 260); }
      else afterPlace();
    }
    function afterPlace() {
      if (G_.tray.every(x => !x)) G_.tray = [nextPiece(), nextPiece(), nextPiece()];
      if (mode === 'classic' && G_.score > (ctx.d.best || 0)) ctx.d.best = G_.score;
      draw();
      if (!G_.tray.some(p => p && canPlaceAny(shape(p)))) {
        if (G_.undos && G_.snap) { persist(); setTimeout(() => ctx.over({ emoji: '😬', title: 'No space left', lines: [`Score <b>${G_.score.toLocaleString()}</b>`, `Use an undo? You have <b>${G_.undos}</b>.`], again: undo, label: '↶ Undo last move', alt: { label: 'End game', fn: () => endGame('🧩', 'No space left') } }), 300); }
        else setTimeout(() => endGame('🧩', 'No space left'), 300);
      } else persist();
    }
    function undo() {
      if (!G_.snap || !G_.undos || G_.over) return;
      const s = JSON.parse(G_.snap); Object.assign(G_, s); G_.snap = null; G_.undos--; persist(); draw(); toast(`↶ Undone · ${G_.undos} left`);
    }
    function addTop(listKey, score) {
      const L = ctx.d[listKey] = (ctx.d[listKey] || []); L.push({ score, date: t0 }); L.sort((a, b) => b.score - a.score); L.splice(10);
      return L.findIndex(x => x.score === score && x.date === t0) + 1;
    }
    function endGame(emoji, title) {
      if (G_.over) return; G_.over = true; clearInterval(timer); persist();
      const sc = G_.score; let lines = [`Score <b>${sc.toLocaleString()}</b>`];
      if (mode === 'classic') { const rank = sc ? addTop('top10', sc) : 0; lines.push(rank === 1 ? '🎉 New best!' : rank ? `#${rank} in your top 10` : `Best ${(ctx.d.best || 0).toLocaleString()}`); }
      if (mode === 'blitz') { const rec = sc > (ctx.d.bestBlitz || 0); if (rec) ctx.d.bestBlitz = sc; const rank = sc ? addTop('topBlitz', sc) : 0; lines.push(rec ? '🎉 New Blitz best!' : rank ? `#${rank} in your Blitz top 10` : `Best ${(ctx.d.bestBlitz || 0).toLocaleString()}`); }
      if (mode === 'daily') { const prev = ctx.d.dailyBest?.date === t0 ? ctx.d.dailyBest.score : -1; if (sc > prev) ctx.d.dailyBest = { date: t0, score: sc }; ctx.d.dailyDone = t0; lines.push(sc > prev && prev >= 0 ? '🎉 Better than your earlier try!' : `Today’s best <b>${ctx.d.dailyBest.score.toLocaleString()}</b>`); }
      ctx.save();
      setTimeout(() => ctx.over({ emoji: mode === 'blitz' ? '⏱' : emoji, title, lines, again: () => fresh(), label: mode === 'daily' ? 'Try again' : 'Play again' }), 300);
    }
    function showDailyDone() {
      ctx.over({ emoji: '🏆', title: 'Daily Blocks done', lines: [`Today’s best <b>${(ctx.d.dailyBest?.score || 0).toLocaleString()}</b>`, 'You can try again to beat it.'], again: () => fresh(), label: 'Try again' });
    }
    function floatText(t) { const f = document.createElement('div'); f.className = 'g-float'; f.textContent = t; ctx.el.appendChild(f); setTimeout(() => f.remove(), 1000); }

    /* ---- menu: theme, top 10, new game ---- */
    function openMenu() {
      const tops = (L, label) => `<label class="form-l">${label}</label>` + ((L && L.length) ? `<div class="list">${L.map((x, i) => `<div class="item"><span class="b-rank r${i + 1}">${i + 1}</span><span class="lbl num"><b>${x.score.toLocaleString()}</b></span><span class="val">${niceDate(x.date)}</span></div>`).join('')}</div>` : '<div class="sub" style="margin:0 4px">No scores yet</div>');
      const html = `<h3>🧩 Block Puzzle</h3>
        <label class="form-l">Theme</label>
        <div class="b-themes">${Object.entries(THEMES).map(([k, t]) => `<button class="b-theme ${k === (ctx.d.theme || 'classic') ? 'on' : ''}" data-th="${k}" data-theme="${k}"><span class="b-sw">${t.cols.slice(0, 4).map(c => `<i style="background:${c}"></i>`).join('')}</span>${t.name}</button>`).join('')}</div>
        ${tops(ctx.d.top10, '🏆 Top 10 · Classic')}
        ${tops(ctx.d.topBlitz, '⏱ Top 10 · Blitz')}
        <div class="sheet-actions"><button class="btn primary" id="b-new">↻ New ${mode === 'daily' ? 'try at today’s board' : 'game'}</button></div>`;
      openSheet(html, (sh, close) => {
        sh.addEventListener('click', async e => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.th) { ctx.d.theme = b.dataset.th; ctx.save(); $$('.b-theme', sh).forEach(x => x.classList.toggle('on', x === b)); draw(); }
          else if (b.id === 'b-new') { close(); const ok = G_.over || G_.score < 100 || await ask('New game?', 'Your current game will be lost.', [{ label: 'New game', value: true, cls: 'primary' }]); if (ok) { $('#g-over').hidden = true; fresh(); } }
        });
      });
    }
    const undoBtn = ctx.button('↶', undo, 'Undo');
    ctx.button('⋯', openMenu, 'Menu');
    $('#b-modes').addEventListener('click', e => {
      const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode || drag) return;
      if (!G_.over) persist();
      mode = b.dataset.m; $('#g-over').hidden = true; load();
    });
    load();
    return { close() { clearInterval(timer); if (drag) { drag.fl.remove(); drag = null; } if (G_ && !G_.over) persist(); }, pause() { if (G_ && !G_.over) persist(); } };
  },
});
