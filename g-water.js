'use strict';
/* Water Sort — pour until every tube holds one colour. Every level is checked to be solvable.
   Tap a tube, then tap where to pour. Undo, restart, and one extra tube per level. */
GAMES.push({
  id: 'water', name: 'Water Sort', emoji: '🧪', grad: 'linear-gradient(135deg,#15aabf,#7950f2)', tagline: 'Pour colours, sort tubes',
  stat: d => d.level > 1 ? `Level <b>${d.level}</b> · ${d.wins || 0} solved` : '',
  open(ctx) {
    const CAP = 4;
    const COLORS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#cc5de8', '#ff922b', '#f783ac', '#20c997', '#845ef7', '#a9e34b', '#868e96', '#e8590c'];
    let L, sel = -1, hist = [], busy = false;
    ctx.el.innerHTML = `<div class="ws-top"><b id="ws-level">Level 1</b><span id="ws-moves">0 moves</span></div>
      <div class="ws-tubes" id="ws-tubes"></div>
      <div class="ws-tools"><button data-w="undo"><span>↶</span>Undo</button><button data-w="restart"><span>↻</span>Restart</button><button data-w="tube"><span>＋</span>Extra tube</button></div>`;
    const tubesEl = $('#ws-tubes');
    const colorsFor = lv => Math.min(12, 3 + Math.floor((lv - 1) / 3));
    const key = tubes => tubes.map(t => t.join('')).sort().join('|');
    const top = t => t[t.length - 1];
    const runLen = t => { let n = 0; for (let i = t.length - 1; i >= 0 && t[i] === top(t); i--) n++; return n; };
    const canPour = (a, b) => a.length && b.length < CAP && (!b.length || top(b) === top(a));
    const solved = tubes => tubes.every(t => !t.length || (t.length === CAP && t.every(x => x === t[0])));
    function solvable(start) { // DFS with memo; bounded
      const seen = new Set(); let budget = 60000;
      const dfs = tubes => {
        if (solved(tubes)) return true; if (--budget < 0) return false;
        const k = key(tubes); if (seen.has(k)) return false; seen.add(k);
        for (let i = 0; i < tubes.length; i++) for (let j = 0; j < tubes.length; j++) {
          if (i === j || !canPour(tubes[i], tubes[j])) continue;
          const a = tubes[i]; if (a.every(x => x === a[0]) && !tubes[j].length) continue; // pointless move
          const nt = tubes.map(t => t.slice()); let n = Math.min(runLen(a), CAP - nt[j].length); while (n--) nt[j].push(nt[i].pop());
          if (dfs(nt)) return true;
        }
        return false;
      };
      return dfs(start);
    }
    function makeLevel(lv) {
      const n = colorsFor(lv); const rnd = mulberry32(lv * 7331 + 17);
      for (let tries = 0; tries < 200; tries++) {
        const units = []; for (let c = 0; c < n; c++) for (let k = 0; k < CAP; k++) units.push(c);
        shuffle(units, rnd);
        const tubes = []; for (let i = 0; i < n; i++) tubes.push(units.slice(i * CAP, i * CAP + CAP));
        tubes.push([], []);
        if (tubes.slice(0, n).some(t => t.every(x => x === t[0]))) continue; // no tube starts already sorted
        if (solvable(tubes.map(t => t.slice()))) return tubes;
      }
      const tubes = []; for (let i = 0; i < n; i++) tubes.push(Array(CAP).fill(i)); tubes.push([], []); return tubes;
    }
    function startLevel(lv) {
      const tubes = makeLevel(lv);
      L = { lv, start: tubes.map(t => t.slice()), tubes, moves: 0, extra: false };
      sel = -1; hist = []; ctx.d.level = lv; persist(); draw();
    }
    const persist = () => { ctx.d.save = L; ctx.save(); };
    function draw() {
      $('#ws-level').textContent = `Level ${L.lv}`; $('#ws-moves').textContent = `${L.moves} move${L.moves !== 1 ? 's' : ''}`;
      const n = L.tubes.length; tubesEl.style.setProperty('--per', n > 7 ? Math.ceil(n / 2) : n);
      tubesEl.innerHTML = L.tubes.map((t, i) => {
        const done = t.length === CAP && t.every(x => x === t[0]);
        return `<button class="ws-tube ${i === sel ? 'sel' : ''} ${done ? 'done' : ''}" data-t="${i}">${t.map((c, k) => `<i style="background:${COLORS[c]};bottom:${k * 25}%"></i>`).join('')}</button>`;
      }).join('');
      $('[data-w="tube"]', ctx.el).disabled = L.extra; $('[data-w="undo"]', ctx.el).disabled = !hist.length;
    }
    function tap(i) {
      if (busy) return;
      if (sel < 0) { if (L.tubes[i].length) { sel = i; draw(); } return; }
      if (sel === i) { sel = -1; draw(); return; }
      const a = L.tubes[sel], b = L.tubes[i];
      if (!canPour(a, b)) { const el = tubesEl.children[i]; shake(el); if (b.length) { sel = L.tubes[i].length ? i : -1; draw(); } return; }
      hist.push(JSON.stringify(L.tubes));
      let n = Math.min(runLen(a), CAP - b.length); const from = sel; while (n--) b.push(a.pop());
      L.moves++; sel = -1; busy = true;
      const fe = tubesEl.children[from]; fe.classList.add('pour'); setTimeout(() => { busy = false; draw(); persist(); check(); }, 220);
    }
    function check() {
      if (!solved(L.tubes)) return;
      ctx.d.wins = (ctx.d.wins || 0) + 1; ctx.d.played = (ctx.d.played || 0) + 1; const lv = L.lv; ctx.d.level = lv + 1; ctx.d.save = null; ctx.save();
      $$('.ws-tube', tubesEl).forEach((t, i) => setTimeout(() => t.classList.add('win'), i * 60));
      setTimeout(() => ctx.over({ emoji: '🧪', title: `Level ${lv} solved!`, lines: [`<b>${L.moves}</b> moves`, `${colorsFor(lv + 1)} colours next`], again: () => startLevel(lv + 1), label: 'Next level' }), 600);
    }
    tubesEl.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) tap(+t.dataset.t); });
    $('.ws-tools', ctx.el).addEventListener('click', e => {
      const b = e.target.closest('[data-w]'); if (!b || busy) return;
      if (b.dataset.w === 'undo' && hist.length) { L.tubes = JSON.parse(hist.pop()); L.moves = Math.max(0, L.moves - 1); sel = -1; persist(); draw(); }
      else if (b.dataset.w === 'restart') { L.tubes = L.start.map(t => t.slice()); L.moves = 0; L.extra = false; hist = []; sel = -1; persist(); draw(); }
      else if (b.dataset.w === 'tube' && !L.extra) { L.extra = true; L.tubes.push([]); persist(); draw(); toast('➕ Extra tube added'); }
    });
    ctx.button('Lv', async () => {
      const lv = ctx.d.level || 1;
      const choice = await ask('Levels', `You’re on level <b>${lv}</b>. Colours grow every 3 levels.`, [{ label: '↻ Restart this level', value: 'restart', cls: 'primary' }, ...(lv > 1 ? [{ label: '◀ Previous level', value: 'prev', cls: '' }] : []), { label: '⏭ Skip to next level', value: 'next', cls: '' }]);
      if (choice === 'restart') startLevel(L.lv); else if (choice === 'prev') startLevel(L.lv - 1); else if (choice === 'next') startLevel(L.lv + 1);
    }, 'Levels');
    const s = ctx.d.save;
    if (s && s.tubes) { L = s; draw(); } else startLevel(ctx.d.level || 1);
    return { close() {} };
  },
});
