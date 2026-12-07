'use strict';
/* Falling Blocks — the classic: move, rotate, clear lines. Swipe or use the buttons.
   Tap board = rotate · drag left/right = move · flick down = drop · Hold piece · ghost preview. */
GAMES.push({
  id: 'falling', name: 'Falling Blocks', emoji: '🟪', grad: 'linear-gradient(135deg,#5f3dc4,#d6336c)', tagline: 'Rotate, drop, clear',
  stat: d => d.best ? `Best <b>${d.best.toLocaleString()}</b>${d.bestLines ? ` · ${d.bestLines} lines` : ''}` : '',
  open(ctx) {
    const W = 10, H = 20;
    const P = { // shape cells for rotation 0; rotated by matrix
      I: { c: '#22b8cf', m: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
      O: { c: '#fcc419', m: [[1, 1], [1, 1]] },
      T: { c: '#be4bdb', m: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
      S: { c: '#51cf66', m: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
      Z: { c: '#ff6b6b', m: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] },
      J: { c: '#4c6ef5', m: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
      L: { c: '#ff922b', m: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] },
    };
    const rot = m => m[0].map((_, i) => m.map(r => r[i]).reverse());
    let G_, loop = null, state = 'ready', last = 0, dropAcc = 0, lockT = 0;
    ctx.el.innerHTML = `<div class="fb-wrap">
        <div class="fb-main"><canvas id="fb-cv"></canvas><div class="sn-msg" id="fb-msg"></div></div>
        <div class="fb-side">
          <div class="fb-box"><span>Hold</span><canvas id="fb-hold" width="80" height="60"></canvas></div>
          <div class="fb-box"><span>Next</span><canvas id="fb-next" width="80" height="150"></canvas></div>
          <div class="fb-stat"><span>Score</span><b id="fb-score">0</b></div>
          <div class="fb-stat"><span>Lines</span><b id="fb-lines">0</b></div>
          <div class="fb-stat"><span>Level</span><b id="fb-level">1</b></div>
          <div class="fb-stat"><span>Best</span><b id="fb-best">0</b></div>
        </div></div>
      <div class="fb-pad"><button data-a="left">◀</button><button data-a="rot">⟳</button><button data-a="right">▶</button><button data-a="soft">▼</button><button data-a="drop">⤓</button><button data-a="hold">⇆</button></div>`;
    const cv = $('#fb-cv'), g = cv.getContext('2d'); let cs = 24;
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#888';
    function size() {
      const main = $('.fb-main', ctx.el); const avH = ctx.el.clientHeight - 110; const avW = main.clientWidth;
      cs = Math.max(14, Math.floor(Math.min(avW / W, avH / H)));
      const dpr = window.devicePixelRatio || 1; cv.width = W * cs * dpr; cv.height = H * cs * dpr; cv.style.width = W * cs + 'px'; cv.style.height = H * cs + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
    }
    const bag = () => shuffle(Object.keys(P));
    function spawn() {
      if (G_.queue.length < 7) G_.queue.push(...bag());
      const k = G_.queue.shift(); const m = P[k].m.map(r => r.slice());
      G_.cur = { k, m, x: Math.floor((W - m[0].length) / 2), y: k === 'I' ? -1 : 0 };
      G_.held = false;
      if (collide(G_.cur.m, G_.cur.x, G_.cur.y)) gameOver();
    }
    function collide(m, x, y) {
      for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c]) {
        const X = x + c, Y = y + r; if (X < 0 || X >= W || Y >= H) return true; if (Y >= 0 && G_.board[Y][X]) return true;
      }
      return false;
    }
    function reset() {
      G_ = { board: Array.from({ length: H }, () => Array(W).fill(null)), queue: bag(), cur: null, hold: null, held: false, score: 0, lines: 0, level: 1 };
      spawn(); state = 'ready'; msg('▶ Tap to start', 'Tap = rotate · drag = move · flick down = drop'); draw(); stats();
    }
    function msg(a, b) { const m = $('#fb-msg'); m.innerHTML = a ? `<b>${a}</b>${b ? `<span>${b}</span>` : ''}` : ''; m.hidden = !a; }
    function begin() { if (state === 'running') return; if (state === 'over') reset(); if (state === 'ready') { ctx.d.played++; ctx.save(); } state = 'running'; msg(''); last = performance.now(); loop = requestAnimationFrame(frame); }
    function pause() { if (state !== 'running') return; state = 'paused'; cancelAnimationFrame(loop); msg('⏸ Paused', 'Tap to continue'); }
    const speed = () => Math.max(60, 800 * Math.pow(0.85, G_.level - 1));
    function frame(t) {
      if (state !== 'running') return;
      const dt = t - last; last = t; dropAcc += dt;
      if (dropAcc >= speed()) { dropAcc = 0; if (!move(0, 1)) { lockT += speed(); if (lockT >= 400) lock(); } else lockT = 0; }
      draw(); loop = requestAnimationFrame(frame);
    }
    function move(dx, dy) { const c = G_.cur; if (!collide(c.m, c.x + dx, c.y + dy)) { c.x += dx; c.y += dy; return true; } return false; }
    function rotate() {
      const c = G_.cur; if (c.k === 'O') return; const m = rot(c.m);
      for (const k of [0, -1, 1, -2, 2]) if (!collide(m, c.x + k, c.y)) { c.m = m; c.x += k; lockT = 0; return; }
      if (!collide(m, c.x, c.y - 1)) { c.m = m; c.y -= 1; }
    }
    function hardDrop() { let n = 0; while (move(0, 1)) n++; G_.score += n * 2; lock(); }
    function hold() {
      if (G_.held) return; const k = G_.cur.k;
      if (G_.hold) { G_.queue.unshift(G_.hold); } G_.hold = k; spawn(); G_.held = true; draw();
    }
    function lock() {
      const c = G_.cur; lockT = 0;
      c.m.forEach((row, r) => row.forEach((v, cc) => { if (v && c.y + r >= 0) G_.board[c.y + r][c.x + cc] = P[c.k].c; }));
      if (c.m.some((row, r) => row.some(v => v && c.y + r < 0))) return gameOver();
      let n = 0;
      for (let r = H - 1; r >= 0; r--) if (G_.board[r].every(Boolean)) { G_.board.splice(r, 1); G_.board.unshift(Array(W).fill(null)); n++; r++; }
      if (n) { G_.score += [0, 100, 300, 500, 800][n] * G_.level; G_.lines += n; G_.level = 1 + Math.floor(G_.lines / 10); flash(n); }
      stats(); spawn();
    }
    function flash(n) { const t = ['', 'Single', 'Double', 'Triple', 'TETRA!'][n]; const f = document.createElement('div'); f.className = 'g-float'; f.textContent = t; ctx.el.appendChild(f); setTimeout(() => f.remove(), 900); }
    function stats() {
      $('#fb-score').textContent = G_.score.toLocaleString(); $('#fb-lines').textContent = G_.lines; $('#fb-level').textContent = G_.level;
      $('#fb-best').textContent = Math.max(ctx.d.best || 0, G_.score).toLocaleString();
    }
    function gameOver() {
      state = 'over'; cancelAnimationFrame(loop);
      const rec = G_.score > (ctx.d.best || 0); if (rec) ctx.d.best = G_.score; if (G_.lines > (ctx.d.bestLines || 0)) ctx.d.bestLines = G_.lines; ctx.save(); draw(true);
      setTimeout(() => ctx.over({ emoji: '🟪', title: rec && G_.score ? 'New best!' : 'Game over', lines: [`Score <b>${G_.score.toLocaleString()}</b> · ${G_.lines} lines · level ${G_.level}`, `Best ${(ctx.d.best || 0).toLocaleString()}`], again: () => { reset(); begin(); } }), 400);
    }
    function cell(ctx2, x, y, s, color, alpha = 1) {
      ctx2.globalAlpha = alpha; ctx2.fillStyle = color; ctx2.beginPath(); ctx2.roundRect(x + 1, y + 1, s - 2, s - 2, s * .2); ctx2.fill();
      if (alpha === 1) { ctx2.fillStyle = 'rgba(255,255,255,.25)'; ctx2.fillRect(x + 3, y + 3, s - 6, s * .2); }
      ctx2.globalAlpha = 1;
    }
    function draw(dead) {
      if (!G_) return;
      g.fillStyle = css('--card'); g.fillRect(0, 0, W * cs, H * cs);
      g.strokeStyle = css('--line'); g.lineWidth = 1;
      for (let x = 1; x < W; x++) { g.beginPath(); g.moveTo(x * cs + .5, 0); g.lineTo(x * cs + .5, H * cs); g.stroke(); }
      for (let y = 1; y < H; y++) { g.beginPath(); g.moveTo(0, y * cs + .5); g.lineTo(W * cs, y * cs + .5); g.stroke(); }
      G_.board.forEach((row, y) => row.forEach((v, x) => { if (v) cell(g, x * cs, y * cs, cs, dead ? '#868e96' : v); }));
      const c = G_.cur; if (c && state !== 'over') {
        let gy = c.y; while (!collide(c.m, c.x, gy + 1)) gy++;
        c.m.forEach((row, r) => row.forEach((v, cc) => { if (v && gy + r >= 0) cell(g, (c.x + cc) * cs, (gy + r) * cs, cs, P[c.k].c, .22); }));
        c.m.forEach((row, r) => row.forEach((v, cc) => { if (v && c.y + r >= 0) cell(g, (c.x + cc) * cs, (c.y + r) * cs, cs, P[c.k].c); }));
      }
      mini($('#fb-hold'), G_.hold ? [G_.hold] : [], 1);
      if (G_.queue.length < 3) G_.queue.push(...bag());
      mini($('#fb-next'), G_.queue.slice(0, 3), 3);
    }
    function mini(canvas, keys, slots) {
      const c2 = canvas.getContext('2d'); const dpr = window.devicePixelRatio || 1; const w = 80, h = slots === 1 ? 60 : 150;
      if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; }
      c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, w, h);
      keys.forEach((k, i) => {
        const m = P[k].m.filter(r => r.some(Boolean)); const s = 14; const mw = m[0].length * s, mh = m.length * s;
        const ox = (w - mw) / 2, oy = (slots === 1 ? (h - mh) / 2 : i * 50 + (50 - mh) / 2);
        m.forEach((row, r) => row.forEach((v, cc) => { if (v) cell(c2, ox + cc * s, oy + r * s, s, G_.held && slots === 1 ? '#adb5bd' : P[k].c); }));
      });
    }
    function act(a) {
      if (state !== 'running') { begin(); return; }
      if (a === 'left') move(-1, 0); else if (a === 'right') move(1, 0); else if (a === 'rot') rotate();
      else if (a === 'soft') { if (move(0, 1)) G_.score += 1; } else if (a === 'drop') hardDrop(); else if (a === 'hold') hold();
      stats(); draw();
    }
    // touch on board: tap = rotate, drag horizontally = move per cell, flick down = hard drop, slow drag down = soft drop
    const main = $('.fb-main', ctx.el); let tch = null;
    main.addEventListener('touchstart', e => { const t = e.touches[0]; tch = { x: t.clientX, y: t.clientY, lx: t.clientX, ly: t.clientY, t: performance.now(), moved: false }; }, { passive: true });
    main.addEventListener('touchmove', e => {
      e.preventDefault(); if (!tch || state !== 'running') return; const t = e.touches[0];
      while (t.clientX - tch.lx > cs * .9) { move(1, 0); tch.lx += cs * .9; tch.moved = true; }
      while (tch.lx - t.clientX > cs * .9) { move(-1, 0); tch.lx -= cs * .9; tch.moved = true; }
      while (t.clientY - tch.ly > cs * .9) { if (move(0, 1)) G_.score++; tch.ly += cs * .9; tch.moved = true; }
      draw();
    }, { passive: false });
    main.addEventListener('touchend', e => {
      if (!tch) return; const t = e.changedTouches[0]; const dy = t.clientY - tch.y, dt = performance.now() - tch.t;
      if (state !== 'running') { begin(); tch = null; return; }
      if (dy > 60 && dt < 220) hardDrop(); else if (!tch.moved && Math.abs(t.clientX - tch.x) < 10 && Math.abs(dy) < 10) rotate();
      tch = null; stats(); draw();
    });
    main.addEventListener('click', e => { if (e.pointerType === 'mouse' || !('ontouchstart' in window)) { if (state !== 'running') begin(); else rotate(); draw(); } });
    // buttons with auto-repeat for move/soft
    let rep = null;
    $('.fb-pad', ctx.el).addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); const a = b.dataset.a; act(a);
      if (['left', 'right', 'soft'].includes(a)) { clearInterval(rep); const t0 = setTimeout(() => { rep = setInterval(() => act(a), 55); }, 200); rep = t0; }
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => $('.fb-pad', ctx.el).addEventListener(t, () => { clearTimeout(rep); clearInterval(rep); }));
    const key = e => { const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rot', ArrowDown: 'soft', ' ': 'drop', c: 'hold', C: 'hold' }[e.key]; if (m) { e.preventDefault(); act(m); } else if (e.key === 'p' || e.key === 'Escape') pause(); };
    document.addEventListener('keydown', key); window.addEventListener('resize', size);
    ctx.button('⏸', () => { if (state === 'running') pause(); else begin(); }, 'Pause');
    reset(); requestAnimationFrame(size);
    return { close() { cancelAnimationFrame(loop); clearInterval(rep); document.removeEventListener('keydown', key); window.removeEventListener('resize', size); }, pause };
  },
});
