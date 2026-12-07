'use strict';
/* Nonograms (Picross) — use the number clues to fill the grid and reveal a picture.
   Pictures (hand-made) + endless random puzzles; every puzzle is solvable by logic, no guessing. */
const NONO = (() => {
  const PICS = [
    ['Heart', '..........|.##....##.|####..####|##########|##########|.########.|..######..|...####...|....##....|..........'],
    ['House', '....##....|...####...|..######..|.########.|##########|.########.|.#..##..#.|.#..##..#.|.###..###.|.###..###.'],
    ['Tree', '....##....|...####...|..######..|...####...|..######..|.########.|##########|....##....|....##....|...####...'],
    ['Smile', '..######..|.########.|##.####.##|##.####.##|##########|##.####.##|###....###|.########.|..######..|..........'],
    ['Mug', '..#..#....|.#..#.....|..#..#....|..........|#######...|########..|#######.#.|########..|#######...|.#####....'],
    ['Star', '....##....|....##....|...####...|##########|.########.|..######..|..######..|.###..###.|.##....##.|##......##'],
    ['Music', '...#######|...#######|...#.....#|...#.....#|...#.....#|...#.....#|.###...###|####..####|####..####|.##....##.'],
    ['Umbrella', '....##....|..######..|.########.|##########|##########|....#.....|....#.....|....#.....|.#..#.....|..##......'],
    ['Key', '..........|.###......|##.##.....|#...######|##.##..#.#|.###...#.#|..........|..........|..........|..........'],
    ['Cat', '#........#|##......##|###....###|##########|#.##..##.#|##########|###.##.###|.###..###.|..######..|...####...'],
    ['Fish', '..........|....###...|..######.#|.#.######.|##########|.########.|..######.#|....###...|..........|..........'],
  ].map(([name, s]) => ({ name, grid: s.split('|').map(r => [...r].map(ch => ch === '#' ? 1 : 0)) }));
  const clue = line => { const out = []; let n = 0; line.forEach(v => { if (v === 1) n++; else if (n) { out.push(n); n = 0; } }); if (n) out.push(n); return out.length ? out : [0]; };
  // line solver: given clue + known (-1 unknown, 0 empty, 1 filled) → refined line or null if contradiction
  function solveLine(cl, known) {
    const n = known.length; const blocks = cl[0] === 0 ? [] : cl;
    const canF = Array(n).fill(false), canE = Array(n).fill(false); let any = false;
    const memo = new Map();
    function fit(bi, pos) { // can blocks[bi..] be placed starting at >= pos, with cells pos.. consistent?
      const k = bi * (n + 2) + pos; if (memo.has(k)) return memo.get(k);
      let res = false;
      if (bi === blocks.length) { res = true; for (let i = pos; i < n; i++) if (known[i] === 1) { res = false; break; } }
      else {
        const len = blocks[bi];
        for (let s = pos; s + len <= n; s++) {
          let ok = true; for (let i = pos; i < s; i++) if (known[i] === 1) { ok = false; break; }
          if (!ok) break;
          for (let i = s; i < s + len; i++) if (known[i] === 0) { ok = false; break; }
          if (!ok) continue;
          if (s + len < n && known[s + len] === 1) continue;
          if (fit(bi + 1, s + len + 1)) { res = true; break; }
        }
      }
      memo.set(k, res); return res;
    }
    function mark(bi, pos) { // enumerate valid placements, marking possibilities (with memoised feasibility)
      if (bi === blocks.length) { for (let i = pos; i < n; i++) canE[i] = true; any = true; return; }
      const len = blocks[bi];
      for (let s = pos; s + len <= n; s++) {
        let ok = true; for (let i = pos; i < s; i++) if (known[i] === 1) { ok = false; break; }
        if (!ok) break;
        for (let i = s; i < s + len; i++) if (known[i] === 0) { ok = false; break; }
        if (!ok) continue;
        if (s + len < n && known[s + len] === 1) continue;
        if (!fit(bi + 1, s + len + 1)) continue;
        for (let i = pos; i < s; i++) canE[i] = true;
        for (let i = s; i < s + len; i++) canF[i] = true;
        if (s + len < n) canE[s + len] = true;
        markOnce(bi + 1, s + len + 1);
      }
    }
    const seen = new Set();
    function markOnce(bi, pos) { const k = bi * (n + 2) + pos; if (seen.has(k)) return; seen.add(k); mark(bi, pos); }
    markOnce(0, 0);
    if (!any) return null;
    return known.map((v, i) => canF[i] && canE[i] ? -1 : canF[i] ? 1 : canE[i] ? 0 : null);
  }
  function logicSolvable(rows, cols) {
    const R = rows.length, C = cols.length; const g = Array.from({ length: R }, () => Array(C).fill(-1));
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < R; r++) { const res = solveLine(rows[r], g[r]); if (!res || res.includes(null)) return false; res.forEach((v, c) => { if (g[r][c] !== v) { g[r][c] = v; changed = true; } }); }
      for (let c = 0; c < C; c++) { const line = g.map(row => row[c]); const res = solveLine(cols[c], line); if (!res || res.includes(null)) return false; res.forEach((v, r) => { if (g[r][c] !== v) { g[r][c] = v; changed = true; } }); }
    }
    return g.every(row => row.every(v => v !== -1));
  }
  const cluesOf = grid => ({ rows: grid.map(clue), cols: grid[0].map((_, c) => clue(grid.map(r => r[c]))) });
  function random(n, rnd) {
    for (let t = 0; t < 400; t++) {
      const dens = .5 + rnd() * .15;
      const grid = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() < dens ? 1 : 0));
      const { rows, cols } = cluesOf(grid);
      if (logicSolvable(rows, cols)) return grid;
    }
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r + c) % 2));
  }
  return { PICS, clue, cluesOf, random, logicSolvable };
})();

GAMES.push({
  id: 'nono', name: 'Nonograms', emoji: '🖼️', grad: 'linear-gradient(135deg,#e64980,#f59f00)', tagline: 'Number clues, hidden picture',
  stat: d => { const p = d.pic || 0, r = d.solvedRandom || 0; return p || r ? `<b>${Math.min(p, NONO.PICS.length)}/${NONO.PICS.length}</b> pictures · ${r} random` : ''; },
  open(ctx) {
    const d = ctx.d; d.pic = d.pic || 0;
    let mode = d.mode || 'pics', S_, tool = 1, paint = null;
    ctx.el.innerHTML = `<div class="seg full nn-modes" id="nn-modes"><button data-m="pics">🖼️ Pictures</button><button data-m="5">5×5</button><button data-m="10">10×10</button><button data-m="15">15×15</button></div>
      <div class="nn-top"><span id="nn-title"></span><span id="nn-time">⏱ 0:00</span></div>
      <div class="nn-wrap" id="nn-wrap"></div>
      <div class="ms-bottom"><div class="seg ms-mode" id="nn-tool"><button data-tl="1" class="on">⬛ Fill</button><button data-tl="2">✕ Mark</button></div>
        <div class="ms-zoom"><button data-x="hint" aria-label="Hint">💡</button><button data-x="undo" aria-label="Undo">↶</button></div></div>`;
    const wrap = $('#nn-wrap'); let timer, hist = [];
    const persist = () => { d.save = S_; ctx.save(); };
    function newPuzzle() {
      let grid, name = null, idx = null;
      if (mode === 'pics') { idx = d.pic % NONO.PICS.length; grid = NONO.PICS[idx].grid; name = NONO.PICS[idx].name; }
      else grid = NONO.random(+mode, Math.random);
      const { rows, cols } = NONO.cluesOf(grid);
      S_ = { mode, idx, name, sol: grid, rows, cols, g: grid.map(r => r.map(() => 0)), time: 0, hints: 0, over: false };
      hist = []; d.played = (d.played || 0) + 1; persist(); build();
    }
    function build() {
      const n = S_.sol.length, m = S_.sol[0].length;
      const maxR = Math.max(...S_.rows.map(r => r.length)), maxC = Math.max(...S_.cols.map(c => c.length));
      const avail = Math.min(wrap.clientWidth || 340, 440);
      const cw = Math.max(9, Math.min(13, Math.floor(avail / (m + maxR) * .55))); // clue font size
      const cell = Math.floor((avail - maxR * cw * 1.25) / m);
      wrap.style.setProperty('--cell', cell + 'px'); wrap.style.setProperty('--cf', cw + 'px');
      wrap.innerHTML = `<div class="nn-grid" style="grid-template-columns:${maxR * cw * 1.25}px repeat(${m},var(--cell));grid-template-rows:${maxC * cw * 1.3}px repeat(${n},var(--cell))">
        <div class="nn-corner"></div>
        ${S_.cols.map((c, j) => `<div class="nn-cc" data-cc="${j}">${c.map(v => `<span>${v}</span>`).join('')}</div>`).join('')}
        ${S_.sol.map((row, i) => `<div class="nn-rc" data-rc="${i}">${S_.rows[i].map(v => `<span>${v}</span>`).join('')}</div>` + row.map((_, j) => `<div class="nn-cell ${j % 5 === 4 && j < m - 1 ? 'br' : ''} ${i % 5 === 4 && i < n - 1 ? 'bb' : ''}" data-r="${i}" data-c="${j}"></div>`).join('')).join('')}
      </div>`;
      $('#nn-title').innerHTML = S_.mode === 'pics' ? `🖼️ Picture ${S_.idx + 1}/${NONO.PICS.length}` : `🎲 Random ${S_.sol.length}×${S_.sol.length}`;
      $$('#nn-modes button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
      draw(); tick();
    }
    function lineOK(line, cl) { const c = NONO.clue(line.map(v => v === 1 ? 1 : 0)); return c.length === cl.length && c.every((v, i) => v === cl[i]); }
    function draw() {
      const n = S_.sol.length, m = S_.sol[0].length;
      $$('.nn-cell', wrap).forEach(el => { const v = S_.g[+el.dataset.r][+el.dataset.c]; el.className = el.className.replace(/ (f|x)\b/g, '') + (v === 1 ? ' f' : v === 2 ? ' x' : ''); });
      for (let i = 0; i < n; i++) $(`[data-rc="${i}"]`, wrap).classList.toggle('ok', lineOK(S_.g[i], S_.rows[i]));
      for (let j = 0; j < m; j++) $(`[data-cc="${j}"]`, wrap).classList.toggle('ok', lineOK(S_.g.map(r => r[j]), S_.cols[j]));
      $('#nn-time').textContent = '⏱ ' + fmtTime(S_.time);
    }
    function tick() { clearInterval(timer); if (S_.over) return; timer = setInterval(() => { if (document.hidden) return; S_.time++; $('#nn-time').textContent = '⏱ ' + fmtTime(S_.time); if (S_.time % 5 === 0) persist(); }, 1000); }
    function set(r, c, v) { if (S_.g[r][c] === v) return; S_.g[r][c] = v; }
    function check() {
      const ok = S_.rows.every((cl, i) => lineOK(S_.g[i], cl)) && S_.cols.every((cl, j) => lineOK(S_.g.map(r => r[j]), cl));
      if (!ok) return;
      S_.over = true; clearInterval(timer); d.wins = (d.wins || 0) + 1;
      if (S_.mode === 'pics') d.pic = Math.max(d.pic, S_.idx + 1); else d.solvedRandom = (d.solvedRandom || 0) + 1;
      persist(); wrap.classList.add('won');
      $$('.nn-cell', wrap).forEach(el => { if (S_.g[+el.dataset.r][+el.dataset.c] === 2) el.classList.remove('x'); });
      const allDone = S_.mode === 'pics' && d.pic >= NONO.PICS.length;
      setTimeout(() => ctx.over({ emoji: S_.mode === 'pics' ? '🖼️' : '✅', title: S_.name ? `It’s a ${S_.name.toLowerCase()}!` : 'Solved!', lines: [`Time <b>${fmtTime(S_.time)}</b>${S_.hints ? ` · ${S_.hints} hint${S_.hints > 1 ? 's' : ''}` : ''}`, allDone ? 'All pictures done — try the random sizes!' : ''], again: () => { wrap.classList.remove('won'); newPuzzle(); }, label: 'Next puzzle' }), 500);
    }
    // painting: first cell decides what we do; drag paints along the row or column
    wrap.addEventListener('pointerdown', e => {
      const el = e.target.closest('.nn-cell'); if (!el || S_.over) return; e.preventDefault();
      const r = +el.dataset.r, c = +el.dataset.c; const cur = S_.g[r][c];
      const val = cur === tool ? 0 : tool;
      hist.push(JSON.stringify(S_.g)); if (hist.length > 60) hist.shift();
      paint = { r, c, val, dir: null }; set(r, c, val); draw();
      try { wrap.setPointerCapture(e.pointerId); } catch {}
    });
    wrap.addEventListener('pointermove', e => {
      if (!paint) return; const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.nn-cell'); if (!el) return;
      let r = +el.dataset.r, c = +el.dataset.c;
      if (!paint.dir && (r !== paint.r || c !== paint.c)) paint.dir = r !== paint.r ? 'v' : 'h';
      if (paint.dir === 'h') r = paint.r; else if (paint.dir === 'v') c = paint.c;
      const [r0, r1] = [Math.min(r, paint.r), Math.max(r, paint.r)], [c0, c1] = [Math.min(c, paint.c), Math.max(c, paint.c)];
      for (let i = r0; i <= r1; i++) for (let j = c0; j <= c1; j++) { const cur = S_.g[i][j]; if (paint.val === 0 || cur === 0 || cur === paint.val) set(i, j, paint.val); }
      draw();
    });
    const up = () => { if (!paint) return; paint = null; persist(); check(); };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    wrap.addEventListener('touchmove', e => { if (paint) e.preventDefault(); }, { passive: false });
    $('#nn-tool').addEventListener('click', e => { const b = e.target.closest('[data-tl]'); if (!b) return; tool = +b.dataset.tl; $$('#nn-tool button').forEach(x => x.classList.toggle('on', x === b)); });
    $('.ms-zoom', ctx.el).addEventListener('click', e => {
      const b = e.target.closest('[data-x]'); if (!b || S_.over) return;
      if (b.dataset.x === 'undo' && hist.length) { S_.g = JSON.parse(hist.pop()); draw(); persist(); }
      if (b.dataset.x === 'hint') {
        const wrong = []; S_.sol.forEach((row, i) => row.forEach((v, j) => { const g = S_.g[i][j] === 1 ? 1 : 0; if (g !== v || (v === 0 && S_.g[i][j] === 0)) wrong.push([i, j]); }));
        const bad = wrong.filter(([i, j]) => (S_.g[i][j] === 1) !== (S_.sol[i][j] === 1)); const pick = (bad.length ? bad : wrong.filter(([i, j]) => S_.sol[i][j] === 1))[0] || wrong[0];
        if (!pick) return; hist.push(JSON.stringify(S_.g)); const [i, j] = pick; S_.g[i][j] = S_.sol[i][j] ? 1 : 2; S_.hints++; draw(); persist();
        const el = $(`.nn-cell[data-r="${i}"][data-c="${j}"]`, wrap); el.classList.add('hinted'); setTimeout(() => el.classList.remove('hinted'), 900); check();
      }
    });
    $('#nn-modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode) return; if (S_ && !S_.over) persist(); mode = d.mode = b.dataset.m; $('#g-over').hidden = true; wrap.classList.remove('won'); load(); });
    ctx.button('↻', async () => { const ok = S_.over || await ask('New puzzle?', 'This one will be skipped.', [{ label: 'New puzzle', value: true, cls: 'primary' }]); if (ok) { wrap.classList.remove('won'); newPuzzle(); } }, 'New puzzle');
    function load() { const s = d.save; if (s && !s.over && s.mode === mode && s.g) { S_ = s; hist = []; build(); } else newPuzzle(); }
    requestAnimationFrame(load);
    return { close() { clearInterval(timer); if (S_) persist(); } };
  },
});
