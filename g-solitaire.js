'use strict';
/* Solitaire (Klondike) — tap a card and it jumps to the best legal spot (foundation first).
   Draw 1 or Draw 3 · unlimited undo · auto-finish when everything is face up. */
GAMES.push({
  id: 'sol', name: 'Solitaire', emoji: '🂡', grad: 'linear-gradient(135deg,#2b8a3e,#0b7285)', tagline: 'Classic Klondike',
  stat: d => d.played ? `Won <b>${d.wins || 0}</b>/${d.played}${d.bestTime ? ` · best ${fmtTime(d.bestTime)}` : ''}` : '',
  open(ctx) {
    const d = ctx.d; if (!d.draw) d.draw = 1;
    const SUITS = ['♠', '♥', '♦', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const red = c => c.s === 1 || c.s === 2;
    let S_, timer, hist = [], auto = null;
    ctx.el.innerHTML = `<div class="sc-top"><span id="sc-moves">0 moves</span><span id="sc-mode"></span><span id="sc-time">⏱ 0:00</span></div>
      <div class="sc-table" id="sc-table"></div>
      <div class="sc-bottom"><button class="btn small" id="sc-undo">↶ Undo</button><button class="btn small primary" id="sc-auto" hidden>⚡ Auto-finish</button></div>`;
    const table = $('#sc-table');
    const persist = () => { d.save = S_; ctx.save(); };
    function deal() {
      const deck = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
      shuffle(deck);
      const tab = Array.from({ length: 7 }, (_, i) => { const col = deck.splice(0, i + 1); col[col.length - 1].up = true; return col; });
      S_ = { stock: deck, waste: [], found: [[], [], [], []], tab, moves: 0, time: 0, over: false, draw: d.draw };
      hist = []; d.played = (d.played || 0) + 1; persist(); render(); tick();
    }
    function tick() { clearInterval(timer); if (S_.over) return; timer = setInterval(() => { if (document.hidden || !S_.moves) return; S_.time++; $('#sc-time').textContent = '⏱ ' + fmtTime(S_.time); if (S_.time % 5 === 0) persist(); }, 1000); }
    const face = c => `<div class="sc-card up ${red(c) ? 'red' : ''}"><span class="tl">${RANK[c.r]}<i>${SUITS[c.s]}</i></span><span class="mid">${c.r > 10 ? ['J', 'Q', 'K'][c.r - 11] + SUITS[c.s] : SUITS[c.s]}</span></div>`;
    const back = () => `<div class="sc-card back"></div>`;
    function render() {
      const W = Math.min(table.clientWidth || 358, 460); const gap = Math.max(4, Math.round(W * .015)); const cw = Math.floor((W - gap * 6) / 7); const ch = Math.round(cw * 1.42);
      table.style.setProperty('--cw', cw + 'px'); table.style.setProperty('--ch', ch + 'px'); table.style.setProperty('--gap', gap + 'px');
      const availH = Math.max(ch * 3, (ctx.el.clientHeight || 600) - ch - 110);
      const wasteShow = S_.waste.slice(S_.draw === 3 ? -3 : -1);
      let h = `<div class="sc-row">
        <div class="sc-slot sc-stock" data-z="stock">${S_.stock.length ? back() + `<span class="sc-count">${S_.stock.length}</span>` : `<span class="sc-recycle">${S_.waste.length ? '↻' : ''}</span>`}</div>
        <div class="sc-waste" data-z="waste">${wasteShow.map((c, i) => `<div class="sc-pos" style="left:${i * cw * .32}px" ${i === wasteShow.length - 1 ? 'data-z="waste" data-top="1"' : ''}>${face(c)}</div>`).join('')}</div>
        <div></div>
        ${S_.found.map((f, i) => `<div class="sc-slot sc-found" data-z="f${i}">${f.length ? face(f[f.length - 1]) : `<span class="sc-suit ${i === 1 || i === 2 ? 'red' : ''}">${SUITS[i]}</span>`}</div>`).join('')}
      </div><div class="sc-row sc-tab">`;
      S_.tab.forEach((col, ci) => {
        const downs = col.filter(c => !c.up).length, ups = col.length - downs;
        let od = Math.round(ch * .14), ou = Math.round(ch * .3);
        const need = downs * od + Math.max(0, ups - 1) * ou + ch; if (need > availH) { const k = (availH - ch) / (downs * od + Math.max(1, ups - 1) * ou); od = Math.max(4, od * k); ou = Math.max(12, ou * k); }
        let y = 0;
        h += `<div class="sc-col" data-z="t${ci}" style="height:${Math.max(ch, availH)}px">${col.length ? '' : '<div class="sc-slot sc-empty"></div>'}` +
          col.map((c, i) => { const html = `<div class="sc-pos" style="top:${y}px" ${c.up ? `data-z="t${ci}" data-i="${i}"` : (i === col.length - 1 ? `data-z="t${ci}" data-flip="${i}"` : '')}>${c.up ? face(c) : back()}</div>`; y += c.up ? ou : od; return html; }).join('') + `</div>`;
      });
      table.innerHTML = h + '</div>';
      $('#sc-moves').textContent = `${S_.moves} move${S_.moves !== 1 ? 's' : ''}`; $('#sc-time').textContent = '⏱ ' + fmtTime(S_.time);
      $('#sc-mode').textContent = S_.draw === 3 ? 'Draw 3' : 'Draw 1';
      $('#sc-undo').disabled = !hist.length;
      $('#sc-auto').hidden = !(S_.stock.length === 0 && S_.waste.length === 0 && S_.tab.every(c => c.every(x => x.up)) && !S_.over);
    }
    const snap = () => { hist.push(JSON.stringify(S_)); if (hist.length > 200) hist.shift(); };
    const topOf = a => a[a.length - 1];
    const canFound = c => { const f = S_.found[c.s]; return f.length ? topOf(f).r === c.r - 1 : c.r === 1; };
    const canTab = (c, col) => { const t = topOf(col); return t ? (t.up && red(t) !== red(c) && t.r === c.r + 1) : c.r === 13; };
    function flipTops() { S_.tab.forEach(col => { const t = topOf(col); if (t && !t.up) t.up = true; }); }
    function after() { S_.moves++; flipTops(); persist(); render(); checkWin(); }
    function smartMove(zone, idx) {
      let cards, src;
      if (zone === 'waste') { if (!S_.waste.length) return false; src = S_.waste; cards = [topOf(src)]; }
      else if (zone[0] === 'f') { src = S_.found[+zone[1]]; if (!src.length) return false; cards = [topOf(src)]; }
      else { src = S_.tab[+zone[1]]; cards = src.slice(idx); if (!cards.length || !cards[0].up) return false; }
      const c = cards[0];
      if (cards.length === 1 && zone[0] !== 'f' && canFound(c)) { snap(); src.pop(); S_.found[c.s].push(c); after(); return true; }
      const from = zone[0] === 't' ? +zone[1] : -1;
      const order = [...Array(7).keys()].map(k => (k + from + 1 + 7) % 7).filter(k => k !== from);
      const targets = [...order.filter(k => S_.tab[k].length), ...order.filter(k => !S_.tab[k].length)];
      for (const k of targets) {
        if (!canTab(c, S_.tab[k])) continue;
        if (c.r === 13 && from >= 0 && idx === 0 && !S_.tab[k].length) continue; // king already at the bottom of a column
        snap(); src.splice(src.length - cards.length, cards.length); S_.tab[k].push(...cards); after(); return true;
      }
      return false;
    }
    function drawStock() {
      snap();
      if (!S_.stock.length) { if (!S_.waste.length) { hist.pop(); return; } S_.stock = S_.waste.reverse().map(c => ({ ...c, up: false })); S_.waste = []; }
      else { const n = Math.min(S_.draw, S_.stock.length); for (let i = 0; i < n; i++) { const c = S_.stock.pop(); c.up = true; S_.waste.push(c); } }
      S_.moves++; persist(); render();
    }
    function checkWin() {
      if (S_.found.every(f => f.length === 13)) {
        S_.over = true; clearInterval(timer); d.wins = (d.wins || 0) + 1;
        const rec = !d.bestTime || S_.time < d.bestTime; if (rec) d.bestTime = S_.time; if (!d.bestMoves || S_.moves < d.bestMoves) d.bestMoves = S_.moves;
        persist(); table.classList.add('won');
        setTimeout(() => ctx.over({ emoji: '🂡', title: 'You won!', lines: [`<b>${fmtTime(S_.time)}</b> · ${S_.moves} moves${rec ? ' · new best!' : ''}`, `Won ${d.wins} of ${d.played}`], again: () => { table.classList.remove('won'); deal(); }, label: 'New deal' }), 600);
      }
    }
    function autoFinish() {
      clearInterval(auto);
      auto = setInterval(() => {
        let moved = false;
        for (let k = 0; k < 7 && !moved; k++) { const c = topOf(S_.tab[k]); if (c && canFound(c)) { S_.tab[k].pop(); S_.found[c.s].push(c); moved = true; } }
        if (!moved) { clearInterval(auto); return; }
        S_.moves++; render(); if (S_.found.every(f => f.length === 13)) { clearInterval(auto); persist(); checkWin(); }
      }, 90);
    }
    table.addEventListener('click', e => {
      if (S_.over) return; const el = e.target.closest('[data-z]'); if (!el) return; const z = el.dataset.z;
      if (z === 'stock') return drawStock();
      if (el.dataset.flip !== undefined) { snap(); S_.tab[+z[1]][+el.dataset.flip].up = true; S_.moves++; persist(); render(); return; }
      let ok = false;
      if (z === 'waste') ok = smartMove('waste');
      else if (z[0] === 'f') ok = smartMove(z);
      else if (z[0] === 't' && el.dataset.i !== undefined) ok = smartMove(z, +el.dataset.i);
      if (!ok && el.classList.contains('sc-pos')) shake(el);
    });
    $('#sc-undo').onclick = () => { if (!hist.length) return; S_ = JSON.parse(hist.pop()); persist(); render(); };
    $('#sc-auto').onclick = autoFinish;
    ctx.button('New', async () => {
      const ch = await ask('New deal', 'Pick a mode.' + (S_ && !S_.over && S_.moves ? ' Your current game will count as played.' : ''), [{ label: '🂡 Draw 1 (easier)', value: 1, cls: 'primary' }, { label: '🂡🂡🂡 Draw 3 (classic)', value: 3, cls: 'primary' }]);
      if (ch) { d.draw = ch; table.classList.remove('won'); deal(); }
    }, 'New deal');
    window.addEventListener('resize', render);
    const s = d.save;
    requestAnimationFrame(() => { if (s && !s.over && s.tab) { S_ = s; render(); tick(); } else deal(); });
    return { close() { clearInterval(timer); clearInterval(auto); window.removeEventListener('resize', render); if (S_) persist(); } };
  },
});
