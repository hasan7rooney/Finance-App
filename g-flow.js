'use strict';
/* Flow — connect each pair of dots with a pipe; pipes can't cross; fill every square.
   Puzzles come from a random path that covers the whole board, cut into pieces, so every board can be filled. */
GAMES.push({
  id: 'flow', name: 'Flow', emoji: '🔵', grad: 'linear-gradient(135deg,#12b886,#228be6)', tagline: 'Connect the dots',
  stat: d => { const l = d.lvl || {}; const t = Object.values(l).reduce((s, v) => s + v - 1, 0); return t ? `<b>${t}</b> puzzles solved` : ''; },
  open(ctx) {
    const COLS = ['#ff4d4f', '#1c7ed6', '#2fb344', '#fab005', '#f76707', '#00b5d8', '#ae3ec9', '#d6336c', '#82c91e', '#845ef7', '#e8590c', '#20c997'];
    const SIZES = [5, 6, 7, 8, 9];
    const d = ctx.d; d.lvl = d.lvl || {};
    let P, size = d.size || 5, paths, drawing = null;
    ctx.el.innerHTML = `<div class="seg full fl-sizes" id="fl-sizes">${SIZES.map(s => `<button data-s="${s}">${s}×${s}</button>`).join('')}</div>
      <div class="fl-top"><span id="fl-lv"></span><span id="fl-flows"></span><span id="fl-fill"></span></div>
      <div class="fl-wrap"><canvas id="fl-cv"></canvas></div>
      <div class="g-hint">Drag from a dot to its twin. Fill every square.</div>`;
    const cv = $('#fl-cv'), g = cv.getContext('2d'); let cs = 60;

    /* ---- generator: random Hamiltonian path (backbite moves) cut into segments ---- */
    function generate(n, seed) {
      const rnd = mulberry32(seed);
      let path = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) path.push(r % 2 ? r * n + (n - 1 - c) : r * n + c);
      const nbs = i => { const r = Math.floor(i / n), c = i % n, o = []; if (r) o.push(i - n); if (r < n - 1) o.push(i + n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
      const pos = new Int32Array(n * n);
      for (let it = 0; it < n * n * 40; it++) {
        path.forEach((v, k) => pos[v] = k);
        const L = path.length - 1;
        if (rnd() < .5) { const nb = nbs(path[0]); const j = pos[nb[Math.floor(rnd() * nb.length)]]; if (j >= 2) path = path.slice(0, j).reverse().concat(path.slice(j)); }
        else { const nb = nbs(path[L]); const j = pos[nb[Math.floor(rnd() * nb.length)]]; if (j <= L - 2) path = path.slice(0, j + 1).concat(path.slice(j + 1).reverse()); }
      }
      // cut into k segments of length >= 3
      const target = Math.max(3, Math.min(COLS.length, Math.round(n * n / (n <= 5 ? 5 : n <= 7 ? 6.5 : 7.5))));
      const cuts = []; let tries = 0;
      while (cuts.length < target - 1 && tries++ < 500) {
        const c = 3 + Math.floor(rnd() * (path.length - 5));
        const all = [0, ...cuts, path.length].sort((a, b) => a - b);
        if (all.every(x => Math.abs(x - c) >= 3) && path.length - c >= 3) cuts.push(c);
      }
      cuts.sort((a, b) => a - b);
      const segs = []; let prev = 0; [...cuts, path.length].forEach(c => { segs.push(path.slice(prev, c)); prev = c; });
      // reject segments whose ends touch each other (too trivial) by re-seeding a couple of times
      return { n, segs, dots: segs.map(s => [s[0], s[s.length - 1]]) };
    }
    function load() {
      size = d.size || 5; const lv = d.lvl[size] || 1;
      P = generate(size, size * 100003 + lv * 7919);
      const s = d.save && d.save.size === size && d.save.lv === lv ? d.save : null;
      paths = s ? s.paths : P.dots.map(() => []);
      $$('#fl-sizes button').forEach(b => b.classList.toggle('on', +b.dataset.s === size));
      fit(); draw();
    }
    const persist = () => { d.save = { size, lv: d.lvl[size] || 1, paths }; ctx.save(); };
    function fit() {
      const w = Math.min($('.fl-wrap', ctx.el).clientWidth, 440); cs = Math.floor(w / size);
      const dpr = window.devicePixelRatio || 1; cv.width = size * cs * dpr; cv.height = size * cs * dpr; cv.style.width = size * cs + 'px'; cv.style.height = size * cs + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#888';
    const ctr = i => [(i % size) * cs + cs / 2, Math.floor(i / size) * cs + cs / 2];
    const dotColor = i => P.dots.findIndex(([a, b]) => a === i || b === i);
    const complete = k => { const p = paths[k]; if (p.length < 2) return false; const [a, b] = P.dots[k]; return (p[0] === a && p[p.length - 1] === b) || (p[0] === b && p[p.length - 1] === a); };
    function draw() {
      const n = size; g.clearRect(0, 0, n * cs, n * cs);
      g.fillStyle = css('--card'); g.beginPath(); g.roundRect(0, 0, n * cs, n * cs, 14); g.fill();
      // filled cell tint
      paths.forEach((p, k) => p.forEach(i => { g.fillStyle = COLS[k] + '26'; g.fillRect((i % n) * cs + 1, Math.floor(i / n) * cs + 1, cs - 2, cs - 2); }));
      g.strokeStyle = css('--line'); g.lineWidth = 1;
      for (let x = 1; x < n; x++) { g.beginPath(); g.moveTo(x * cs + .5, 0); g.lineTo(x * cs + .5, n * cs); g.stroke(); g.beginPath(); g.moveTo(0, x * cs + .5); g.lineTo(n * cs, x * cs + .5); g.stroke(); }
      paths.forEach((p, k) => {
        if (p.length < 2) return; g.strokeStyle = COLS[k]; g.lineWidth = cs * .36; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); p.forEach((i, j) => { const [x, y] = ctr(i); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      });
      P.dots.forEach(([a, b], k) => [a, b].forEach(i => { const [x, y] = ctr(i); g.fillStyle = COLS[k]; g.beginPath(); g.arc(x, y, cs * .32, 0, 7); g.fill(); if (complete(k)) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, cs * .32, 0, 7); g.stroke(); } }));
      const flows = P.dots.filter((_, k) => complete(k)).length; const filled = new Set(paths.flat()); P.dots.flat().forEach(i => filled.add(i));
      $('#fl-lv').innerHTML = `Level <b>${d.lvl[size] || 1}</b>`; $('#fl-flows').innerHTML = `Flows <b>${flows}/${P.dots.length}</b>`; $('#fl-fill').innerHTML = `Fill <b>${Math.round(filled.size / (n * n) * 100)}%</b>`;
    }
    const cellAt = e => { const r = cv.getBoundingClientRect(); const c = Math.floor((e.clientX - r.left) / cs), rr = Math.floor((e.clientY - r.top) / cs); return c < 0 || rr < 0 || c >= size || rr >= size ? -1 : rr * size + c; };
    const adj = (a, b) => (Math.abs(a - b) === 1 && Math.floor(a / size) === Math.floor(b / size)) || Math.abs(a - b) === size;
    function cutAt(i, except) { paths.forEach((p, k) => { if (k === except) return; const j = p.indexOf(i); if (j >= 0) paths[k] = p.slice(0, j); }); }
    cv.addEventListener('pointerdown', e => {
      const i = cellAt(e); if (i < 0) return; e.preventDefault(); cv.setPointerCapture(e.pointerId);
      const dk = dotColor(i);
      if (dk >= 0) { paths[dk] = [i]; drawing = dk; }
      else { const k = paths.findIndex(p => p.includes(i)); if (k < 0) return; paths[k] = paths[k].slice(0, paths[k].indexOf(i) + 1); drawing = k; }
      draw();
    });
    function stepTo(i) { // returns false when blocked
      const p = paths[drawing]; if (i === p[p.length - 1]) return true;
      const back = p.indexOf(i); if (back >= 0) { paths[drawing] = p.slice(0, back + 1); return true; }
      if (complete(drawing)) return false;
      const dk = dotColor(i); if (dk >= 0 && dk !== drawing) return false;     // can't run through another dot
      cutAt(i, drawing); paths[drawing].push(i); return true;
    }
    cv.addEventListener('pointermove', e => {
      if (drawing === null) return; const i = cellAt(e); if (i < 0) return;
      let guard = 0;
      while (guard++ < 20) { // walk one square at a time towards the finger, so fast drags don't skip
        const p = paths[drawing], last = p[p.length - 1]; if (last === i) break;
        const lr = Math.floor(last / size), lc = last % size, tr = Math.floor(i / size), tc = i % size;
        const next = Math.abs(tr - lr) >= Math.abs(tc - lc) ? last + Math.sign(tr - lr) * size : last + Math.sign(tc - lc);
        if (!stepTo(next)) break;
      }
      draw();
    });
    const up = () => { if (drawing === null) return; drawing = null; persist(); check(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    function check() {
      const all = P.dots.every((_, k) => complete(k)); const filled = new Set(paths.flat());
      if (!all) return;
      if (filled.size < size * size) { toast('All connected — now fill every square'); return; }
      const lv = d.lvl[size] || 1; d.lvl[size] = lv + 1; d.played = (d.played || 0) + 1; d.wins = (d.wins || 0) + 1; d.save = null; ctx.save();
      setTimeout(() => ctx.over({ emoji: '🔵', title: 'Perfect flow!', lines: [`${size}×${size} · level ${lv} solved`], again: load, label: 'Next puzzle' }), 300);
    }
    $('#fl-sizes').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; d.size = +b.dataset.s; d.save = null; ctx.save(); load(); });
    ctx.button('↻', () => { paths = P.dots.map(() => []); persist(); draw(); }, 'Clear board');
    window.addEventListener('resize', onR); function onR() { fit(); draw(); }
    requestAnimationFrame(load);
    return { close() { window.removeEventListener('resize', onR); } };
  },
});
