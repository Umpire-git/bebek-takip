'use strict';
/* ÜTÜ İSTASYONU */
(function () {
  const T = window.T; const P = T.P;
  T.stations.press = (cfg) => new Promise((resolve) => {
    const op = cfg.op; const job = cfg.job || { kumas: 'pamuk' }; const fab = T.FABRICS[job.kumas] || T.FABRICS.pamuk;
    const tur = op.tur;
    const L = T.layout({ title: op.ad, station: 'İstasyon · Ütü', sub: fab.ad });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: false });
    const W = 32, H = 20; const view = () => board.fit({ x: 0, y: 0, w: W, h: H }, 24); board.onResize = view;
    const set = { isi: 2, buhar: false, bez: false };
    const S = { phase: tur === 'genel' ? 'press' : 'open', flaps: { l: 0, r: 0 }, fold: 0, heat: new Map(), slides: 0, scorch: [], shine: 0, water: 0, iron: null, down: false, last: null };
    // ütülenecek hücreler
    const cells = [];
    if (tur === 'genel') { for (let x = 2; x < W - 2; x += 3) for (let y = 2; y < H - 2; y += 3) cells.push(P(x + 1.5, y + 1.5)); }
    else if (tur === 'kivirma') { for (let x = 2; x < W - 2; x += 2.5) cells.push(P(x + 1.25, 14)); }
    else { for (let y = 1.5; y < H - 1; y += 2.2) cells.push(P(W / 2, y + 1)); }
    const key = (p) => p.x.toFixed(1) + ',' + p.y.toFixed(1);

    board.draw = (c) => {
      const k = board.view.s; const S_ = (p) => board.toS(p);
      c.fillStyle = '#3f4a56'; c.fillRect(0, 0, board.w, board.h);
      // ütü masası
      c.fillStyle = '#d9d4c7'; c.beginPath(); c.roundRect(S_(P(-1, -1)).x, S_(P(-1, -1)).y, (W + 2) * k, (H + 2) * k, 14); c.fill();
      const a = S_(P(1, 1)), b = S_(P(W - 1, H - 1));
      c.fillStyle = fab.renk; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      c.strokeStyle = 'rgba(0,0,0,0.06)'; for (let x = a.x; x < b.x; x += Math.max(3, k * 0.5)) { c.beginPath(); c.moveTo(x, a.y); c.lineTo(x, b.y); c.stroke(); }
      if (tur === 'acik' || tur === 'pens') {
        const sx = S_(P(W / 2, 0)).x; c.strokeStyle = '#7a1f2b'; c.lineWidth = 2; c.setLineDash([4, 2]); c.beginPath(); c.moveTo(sx, a.y); c.lineTo(sx, b.y); c.stroke(); c.setLineDash([]);
        // dikiş payları (kanatlar)
        const fl = (side, v) => { const w = 1.5 * k; const ang = (1 - v) * (Math.PI / 2); const ext = Math.cos(ang) * w; c.fillStyle = 'rgba(0,0,0,0.14)'; c.fillRect(side < 0 ? sx - ext : sx, a.y, ext, b.y - a.y); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sx + side * ext, a.y); c.lineTo(sx + side * ext, b.y); c.stroke(); };
        if (tur === 'acik') { fl(-1, S.flaps.l); fl(1, S.flaps.r); } else fl(1, S.flaps.r);
      }
      if (tur === 'kivirma') {
        const fy = S_(P(0, 14)).y; const ey = S_(P(0, 14 + 4 * (1 - S.fold))).y;
        c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(a.x, Math.min(fy, ey), b.x - a.x, Math.abs(ey - fy) + 2);
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(a.x, fy); c.lineTo(b.x, fy); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(255,255,255,0.8)'; c.font = T.font(11, 600); c.fillText('kıvırma çizgisi', a.x + 6, fy - 6);
      }
      // ısı izleri
      cells.forEach((p) => { const h = S.heat.get(key(p)) || 0; if (h <= 0) return; const q = S_(p); c.fillStyle = h >= 1 ? 'rgba(255,255,255,0.18)' : `rgba(255,255,255,${0.06 + h * 0.1})`; c.fillRect(q.x - 1.2 * k, q.y - 1.2 * k, 2.4 * k, 2.4 * k); });
      S.scorch.forEach((p) => { const q = S_(p); c.fillStyle = 'rgba(110,60,10,0.55)'; c.beginPath(); c.ellipse(q.x, q.y, 2.5 * k, 1.4 * k, 0, 0, 7); c.fill(); });
      if (S.phase === 'press') cells.forEach((p) => { const h = S.heat.get(key(p)) || 0; if (h < 1) { const q = S_(p); c.strokeStyle = 'rgba(255,213,74,0.6)'; c.lineWidth = 1; c.strokeRect(q.x - 1.2 * k, q.y - 1.2 * k, 2.4 * k, 2.4 * k); } });
      // ütü
      if (S.iron) { const q = S_(S.iron); c.save(); c.translate(q.x, q.y); c.fillStyle = S.down ? 'rgba(60,60,70,0.85)' : 'rgba(60,60,70,0.5)'; c.beginPath(); c.moveTo(-2.4 * k, 1.3 * k); c.lineTo(1.6 * k, 1.3 * k); c.quadraticCurveTo(3 * k, 0, 1.6 * k, -1.3 * k); c.lineTo(-2.4 * k, -1.3 * k); c.closePath(); c.fill(); if (set.buhar && S.down) { c.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(T.rnd(-2, 2) * k, T.rnd(-2.5, -1.5) * k, T.rnd(3, 7), 0, 7); c.fill(); } } c.restore(); }
      if (set.bez && S.phase === 'press') { c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); }
    };
    board.onHover = (i) => { S.iron = P(i.x, i.y); };
    board.onDown = (i) => { S.iron = P(i.x, i.y); S.down = true; S.last = { p: S.iron, t: i.t }; S.stroke = [S.iron]; S.pr = i.p; };
    board.onMove = (i) => {
      const p = P(i.x, i.y); S.iron = p; S.pr = i.p;
      if (!S.down) return;
      if (S.phase === 'open') { S.stroke.push(p); return; }
      const dt = Math.max(1, i.t - S.last.t) / 1000; const v = T.dist(p, S.last.p) / dt;
      if (v > 6 && T.dist(p, S.last.p) > 0.05) { S.slideAcc = (S.slideAcc || 0) + T.dist(p, S.last.p); if (S.slideAcc > 6) { S.slides++; S.slideAcc = 0; L.say('Ütüyü kaydırıyorsun! Terzi ütüyü <b>bastırır ve kaldırır</b>.', 'warn'); } }
      S.last = { p, t: i.t };
    };
    board.onUp = () => {
      if (S.phase === 'open' && S.stroke && S.stroke.length > 2) {
        const s0 = S.stroke[0], s1 = S.stroke[S.stroke.length - 1]; const dx = s1.x - s0.x, dy = s1.y - s0.y;
        if (tur === 'acik') { if (dx < -1.5 && Math.abs(s0.x - W / 2) < 3) S.flaps.l = 1; if (dx > 1.5 && Math.abs(s0.x - W / 2) < 3) S.flaps.r = 1; if (S.flaps.l && S.flaps.r) { S.phase = 'press'; L.say('Paylar açıldı. Şimdi ütüyü dikiş üstündeki her kareye <b>basılı tut</b>.'); } }
        if (tur === 'pens') { if (Math.abs(dx) > 1.5) { S.flaps.r = 1; S.dir = dx > 0 ? 'sag' : 'sol'; S.phase = 'press'; L.say('Pensi yatırdın. Şimdi bastırarak ütüle.'); } }
        if (tur === 'kivirma') { if (dy < -1.5) { const target = 14; S.foldErr = Math.abs(s1.y - target); S.fold = 1; S.phase = 'press'; L.say(`Kıvrım ${S.foldErr < 0.4 ? 'tam çizgiden' : T.fmt(S.foldErr) + ' cm sapmayla'} katlandı. Şimdi bastırarak ütüle.`); } }
        update();
      }
      S.down = false; S.stroke = null;
    };
    board.animate = true;
    board.update = (dt) => {
      if (!S.down || S.phase !== 'press' || !S.iron) return;
      const tempF = [0, 0.45, 0.7, 1, 1.25][set.isi]; const steamF = set.buhar ? 1.4 : 1; const cloth = set.bez ? 0.85 : 1; const boost = T.S.owned.buhar ? 1.25 : 1;
      const pr = 0.5 + (S.pr || 0.5);
      cells.forEach((p) => {
        if (T.dist(p, S.iron) < 1.8) {
          const kk = key(p); const h = (S.heat.get(kk) || 0) + dt * 1.3 * tempF * steamF * cloth * boost * pr; S.heat.set(kk, h);
          if (set.isi > fab.isi && h > 1.6 && !S.scorch.some((q) => T.dist(q, p) < 1)) { S.scorch.push(p); T.beep(120, 0.2, 'sawtooth', 0.04); L.say(fab.isi <= 1 ? 'Kumaş eridi/parladı! Isı fazla.' : 'Kumaş yandı! Isı bu kumaş için fazla.', 'warn'); }
          if (fab.bez && !set.bez && h > 0.8) S.shine += dt;
          if (!fab.buhar && set.buhar) S.water += dt;
        }
      });
      board.dirty = true;
    };
    const update = () => {
      L.controls.innerHTML = '';
      L.controls.append(T.h('div', { class: 'lbl', text: 'Ütü ısısı' }), T.seg([1, 2, 3, 4].map((n) => ({ v: n, l: '•'.repeat(n) })), set.isi, (v) => { set.isi = v; }));
      const tg = (lbl, k) => { const cb = T.h('input', { type: 'checkbox', id: 'utu-' + k }); cb.checked = set[k]; cb.addEventListener('change', () => { set[k] = cb.checked; board.dirty = true; }); return T.h('label', { class: 'check' }, cb, T.h('span', { text: lbl })); };
      L.controls.append(T.h('div', { class: 'checks' }, tg('Buhar', 'buhar'), tg('Ütü bezi', 'bez')));
      const done = cells.filter((p) => (S.heat.get(key(p)) || 0) >= 1).length;
      L.controls.append(T.h('div', { class: 'bigread small', text: S.phase === 'open' ? 'Önce parmakla aç / katla' : `Ütülenen: ${done}/${cells.length}` }));
      L.controls.append(T.h('div', { class: 'row' }, T.btn('Bitir', finish, 'primary'), T.btn('Usta defteri', () => { const w = T.wiki('utuIsi'); T.learn('utuIsi'); T.learn('aciUtu'); T.modal({ title: 'Ütü', body: `<p>${w.m}</p><p>${T.wiki('aciUtu').m}</p>` }); }, 'ghost')));
    };
    const iv = setInterval(() => { if (board.alive && S.phase === 'press') { const b = L.controls.querySelector('.bigread'); if (b) b.textContent = `Ütülenen: ${cells.filter((p) => (S.heat.get(key(p)) || 0) >= 1).length}/${cells.length}`; } }, 300);
    T.onUnmount(() => clearInterval(iv));
    const HOW = {
      acik: 'Önce dikişi olduğu gibi ütüle, sonra <b>parmakla</b> payları ayır: dikiş çizgisinden sola bir, sağa bir sürükle. Sonra ütüyü her kareye bastır.',
      pens: 'Pensi ortaya doğru yatır (dikiş çizgisinden yana sürükle), sonra ütüle. Uçta kabarıklık kalmasın.',
      kivirma: 'Kenarı aşağıdan yukarı, kesikli çizgiye kadar katla (yukarı sürükle). Sonra kıvrım boyunca bastır.',
      genel: 'Tüm yüzeyi bastır-kaldır yöntemiyle ütüle. Kumaşa uygun ısı, buhar ve bez!',
    };
    const finish = () => {
      if (S.phase === 'open') { T.toast('Önce payları aç/katla.', 'warn'); return; }
      const done = cells.filter((p) => (S.heat.get(key(p)) || 0) >= 1).length / cells.length;
      if (done < 0.8) { T.toast('Henüz yeterince ütülenmedi.', 'warn'); return; }
      const notes = []; let score = 100 * done;
      if (set.isi > fab.isi) { score -= 15; notes.push(`Isı yüksek: ${fab.ad} için ${'•'.repeat(fab.isi)}.`); }
      if (set.isi < fab.isi - 1) { score -= 15; notes.push('Isı düşük: kıvrım tutmaz.'); }
      if (S.scorch.length) { score -= 25 * S.scorch.length; notes.push(`${S.scorch.length} yerde yanık/parlama!`); }
      if (S.shine > 0.5) { score -= 15; notes.push('Ütü bezi kullanmadın: kumaş parladı.'); }
      if (S.water > 0.5) { score -= 15; notes.push('Bu kumaşa buhar su lekesi yapar.'); }
      if (fab.buhar && !set.buhar && fab.isi >= 2) { score -= 6; notes.push('Buhar kullansan dikiş daha iyi yatardı.'); }
      if (S.slides) { score -= S.slides * 7; notes.push(`${S.slides} kez ütüyü kaydırdın: verev esnedi.`); }
      if (S.foldErr > 0.4) { score -= S.foldErr * 15; notes.push('Kıvrım çizgiden kaymış.'); }
      if (tur === 'pens') notes.push(S.dir ? 'Pens yatırıldı.' : '');
      score = T.clamp(score + (T.S.owned.buhar ? 6 : 0), 0, 100);
      T.recordMastery('utu-' + tur, score); T.gainXP('utu', score);
      T.modal({ title: op.ad + ' · ' + T.grade(score), body: notes.filter(Boolean).length ? `<ul>${notes.filter(Boolean).map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p>Kusursuz pres.</p>', buttons: [{ label: 'Devam', value: true, primary: true }] }).then(() => resolve({ score }));
    };
    setTimeout(() => {
      view(); L.setTask(`<p>${op.ders || ''}</p><p class="how">${HOW[tur]}</p>`); update();
      L.say(`Önce ayarlar: ${fab.ad} için ısıyı, buharı ve bezi sen seç. Kalemle bastırma gücü ısının tutmasını hızlandırır.`);
      if (T.canAuto('utu-' + tur) && !cfg.lesson) T.choice('Ustalık kısayolu', '<p>Bu ütü işinde ustalaştın. Hızlıca geçmek ister misin?</p>', [{ label: 'Kendim ütüleyeyim', value: 0 }, { label: 'Hızlı geç', value: 1, primary: true }]).then((v) => { if (v === 1) resolve({ score: T.autoScore('utu-' + tur), auto: true }); });
    }, 40);
  });
})();
