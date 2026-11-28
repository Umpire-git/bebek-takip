'use strict';
/* SERİM · TEBEŞİR · KESİM istasyonları */
(function () {
  const T = window.T; const P = T.P;

  // ---- parça örneği dönüşümü ----
  const centroid = (pts) => { const b = T.bbox(pts); return P(b.x + b.w / 2, b.y + b.h / 2); };
  T.makeInstances = (pieces, folded) => {
    const out = [];
    pieces.forEach((pc) => {
      const n = pc.kat != null ? pc.adet : folded ? Math.ceil(pc.adet / 2) : pc.adet;
      const c0 = centroid(pc.cut);
      for (let k = 0; k < n; k++) {
        out.push({ pc, id: pc.id + '-' + k, c0, local: pc.cut.map((p) => T.sub(p, c0)), x: 0, y: 0, rot: 0, flip: false, k });
      }
    });
    return out;
  };
  const xf = (inst, p) => { let q = T.sub(p, inst.c0); if (inst.flip) q = P(-q.x, q.y); q = T.rot(q, inst.rot * Math.PI / 180); return P(q.x + inst.x, q.y + inst.y); };
  T.instPoly = (inst) => inst.pc.cut.map((p) => xf(inst, p));
  T.instXf = xf;
  const grainVec = (inst) => T.norm(T.sub(xf(inst, inst.pc.grain[1]), xf(inst, inst.pc.grain[0])));
  const grainErr = (inst) => { const g = grainVec(inst); let a = Math.abs(Math.atan2(g.y, g.x) * 180 / Math.PI); a = a % 180; return Math.min(a, 180 - a); };

  // Kumaş çizimi
  const drawFabric = (b, c, F) => {
    const a = b.toS(0, 0), e = b.toS(F.len, F.h);
    if (b.s3) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(a.x + 3, a.y + 4, e.x - a.x, e.y - a.y); }
    c.fillStyle = T.fabricFill(c, F.key, b.view.s, a.x, a.y); c.fillRect(a.x, a.y, e.x - a.x, e.y - a.y);
    if (F.fab.tuylu) { c.fillStyle = 'rgba(255,255,255,0.07)'; for (let x = a.x; x < e.x; x += 40) { c.beginPath(); c.moveTo(x, (a.y + e.y) / 2); c.lineTo(x + 14, (a.y + e.y) / 2 - 5); c.lineTo(x + 14, (a.y + e.y) / 2 + 5); c.fill(); } }
    // kenar (selvedge)
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(a.x, a.y, e.x - a.x, b.view.s * 1);
    c.fillStyle = 'rgba(0,0,0,0.5)'; for (let x = a.x + 6; x < e.x; x += 18) { c.beginPath(); c.arc(x, a.y + b.view.s * 0.5, 1.2, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.font = T.font(11, 600); c.fillText('KUMAŞ KENARI (selvedge)', a.x + 8, a.y + b.view.s * 1 + 14);
    if (F.folded) { c.strokeStyle = 'rgba(0,0,0,0.5)'; c.setLineDash([10, 4, 2, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(a.x, e.y); c.lineTo(e.x, e.y); c.stroke(); c.setLineDash([]); c.fillText('KUMAŞ KATI (kıvrım)', a.x + 8, e.y - 6); }
    else { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(a.x, e.y - b.view.s, e.x - a.x, b.view.s); }
    // cm cetveli
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = T.font(10, 500, 'Mono');
    for (let x = 0; x <= F.len; x += 10) { const q = b.toS(x, F.h); c.fillRect(q.x, q.y + 2, 1, x % 50 === 0 ? 10 : 5); if (x % 50 === 0) c.fillText(x + ' cm', q.x + 3, q.y + 14); }
    if (F.avail) { const q = b.toS(F.avail, 0), q2 = b.toS(F.avail, F.h); c.strokeStyle = '#c8343a'; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y - 10); c.lineTo(q2.x, q2.y + 10); c.stroke(); c.fillStyle = '#c8343a'; c.fillText('müşterinin kumaşı bitiyor', q.x + 4, q.y - 12); }
  };
  const fabricOf = (job) => {
    const fab = T.FABRICS[job.kumas];
    const folded = !job.G.tekKat;
    return { fab, key: job.kumas, folded, len: 320, h: folded ? fab.en / 2 : fab.en, avail: job.kumasMusteri ? job.kumasBoyu : null };
  };

  // ============== SERİM ==============
  T.stations.layout = (cfg) => new Promise((resolve) => {
    const job = cfg.job; const F = fabricOf(job);
    const L = T.layout({ title: 'Kumaş serimi', station: 'İstasyon 3 · Serim', sub: F.fab.ad + (F.folded ? ' · ikiye katlı' : ' · tek kat') });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: true, minS: 1.2, maxS: 30, surface: T.Atelier && { center: [T.Atelier.CUT.x, T.Atelier.CUT.y + 0.15, T.Atelier.CUT.z], width: 205, tilt: 62, px: 1500 } });
    const insts = T.makeInstances(job.draft.pieces, F.folded);
    // tepsiye diz
    let tx = 10; insts.forEach((it) => { const bb = T.bbox(it.local); it.x = tx - bb.x; it.y = F.h + 16 - bb.y; tx += bb.w + 8; });
    const view = () => board.fit({ x: -5, y: -15, w: Math.max(F.len, tx) + 10, h: F.h + 16 + 90 }, 10);
    board.onResize = view;
    let sel = insts[0], drag = null, problems = new Set(), overlapCells = [];

    const snapFold = (it) => {
      if (!F.folded || it.pc.kat == null) return;
      const e = it.pc.edges[it.pc.kat]; const a = xf(it, e.pts[0]), b = xf(it, e.pts[e.pts.length - 1]);
      if (Math.abs(a.y - b.y) < 1.5 && Math.abs(a.y - F.h) < 2.5 && Math.abs(b.y - F.h) < 2.5) { it.y += F.h - (a.y + b.y) / 2; T.beep(700, 0.02, 'sine', 0.03); }
    };
    const evaluate = () => {
      problems = new Set(); overlapCells = [];
      const cell = 0.5; const grid = new Map();
      insts.forEach((it) => {
        const poly = T.instPoly(it); const bb = T.bbox(poly);
        if (bb.y < 0.9 || bb.y2 > F.h + 0.06 || bb.x < 0 || bb.x2 > F.len) problems.add(it.id);
        if (F.avail && bb.x2 > F.avail) problems.add(it.id);
        for (let x = Math.floor(bb.x / cell) * cell; x < bb.x2; x += cell) for (let y = Math.floor(bb.y / cell) * cell; y < bb.y2; y += cell) {
          const ctr = P(x + cell / 2, y + cell / 2); if (!T.inPoly(ctr, poly)) continue;
          const k = Math.round(x / cell) + ',' + Math.round(y / cell);
          if (grid.has(k) && grid.get(k) !== it.id) { problems.add(it.id); problems.add(grid.get(k)); overlapCells.push(ctr); } else grid.set(k, it.id);
        }
      });
      board.dirty = true; return problems.size === 0;
    };
    const usedLen = () => Math.max(0, ...insts.map((it) => T.bbox(T.instPoly(it))).filter((bb) => bb.y < F.h).map((bb) => bb.x2));

    board.draw = (c) => {
      board.bg(c, '#4a3a2c');
      drawFabric(board, c, F);
      const ty = board.toS(0, F.h + 8); c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = T.font(12, 600); c.fillText('KALIP TEPSİSİ — parçaları kumaşa taşı', ty.x + 6, ty.y + 2);
      insts.forEach((it) => {
        const poly = T.instPoly(it); const bad = problems.has(it.id);
        c.globalAlpha = it === sel ? 0.95 : 0.85; c.fillStyle = T.paperFill(c, board.view.s); T.spath(board, c, poly, true); c.fill(); c.globalAlpha = 1;
        c.strokeStyle = bad ? '#c8343a' : it === sel ? '#2b7bd6' : '#3a2410'; c.lineWidth = it === sel || bad ? 2.5 : 1.3; c.stroke();
        // düz boy oku
        const g0 = board.toS(xf(it, it.pc.grain[0])), g1 = board.toS(xf(it, it.pc.grain[1]));
        const ge = grainErr(it); c.strokeStyle = ge < 1 ? '#2f7d48' : ge < 3 ? '#d98a1c' : '#c8343a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(g0.x, g0.y); c.lineTo(g1.x, g1.y); c.stroke();
        const d = T.norm(T.sub(g1, g0)); c.beginPath(); c.moveTo(g1.x, g1.y); c.lineTo(g1.x - d.x * 10 + d.y * 5, g1.y - d.y * 10 - d.x * 5); c.lineTo(g1.x - d.x * 10 - d.y * 5, g1.y - d.y * 10 + d.x * 5); c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
        if (it.pc.kat != null) { const e = it.pc.edges[it.pc.kat]; c.strokeStyle = '#7a5c2e'; c.lineWidth = 3; c.setLineDash([8, 3]); T.spath(board, c, e.pts.map((p) => xf(it, p))); c.stroke(); c.setLineDash([]); }
        const bb = T.bbox(poly); const q = board.toS(bb.x + bb.w / 2, bb.y + bb.h / 2);
        c.fillStyle = '#3a2410'; c.font = T.font(Math.max(9, Math.min(14, board.view.s * 2)), 700); c.textAlign = 'center'; c.fillText(it.pc.ad + (it.flip ? ' (ters)' : ''), q.x, q.y); c.textAlign = 'left';
      });
      c.fillStyle = 'rgba(200,52,58,0.6)'; overlapCells.forEach((p) => { const q = board.toS(p); c.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); });
      const used = usedLen(); if (used < F.len) { const q = board.toS(used, 0), q2 = board.toS(used, F.h); c.strokeStyle = '#ffd54a'; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q2.x, q2.y); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffd54a'; c.font = T.font(12, 700, 'Mono'); c.fillText(T.fmt(used / 100, 2) + ' m', q.x + 4, q2.y - 6); }
    };
    const hit = (p) => { for (let i = insts.length - 1; i >= 0; i--) if (T.inPoly(p, T.instPoly(insts[i]))) return insts[i]; return null; };
    board.onDown = (i) => { const p = P(i.x, i.y); const h = hit(p); if (h) { sel = h; drag = { it: h, off: T.sub(P(h.x, h.y), p) }; renderPanel(); } };
    board.onMove = (i) => { if (drag) { drag.it.x = i.x + drag.off.x; drag.it.y = i.y + drag.off.y; } };
    board.onUp = () => { if (drag) { snapFold(drag.it); drag = null; evaluate(); renderPanel(); } };
    const rot = (d) => { if (!sel) return; sel.rot = (sel.rot + d + 360) % 360; snapFold(sel); evaluate(); renderPanel(); };
    const renderPanel = () => {
      L.setTask(`<p>Parçaları kumaşa yerleştir. <b>Düz boy okları kumaş kenarına paralel</b> olmalı (yeşil). ${F.folded ? 'Kumaş katlı: <b>katta kes</b> yazan parçanın kesik kenarını kat çizgisine dayat (yaklaşınca yapışır).' : 'Kumaş tek kat.'} ${F.fab.tuylu ? '<b>Tüylü kumaş: tüm oklar aynı yöne!</b>' : ''} Kenardaki 1 cm\'lik sert şeride parça koyma.</p>`);
      L.controls.innerHTML = '';
      const ge = sel ? grainErr(sel) : 0;
      L.controls.append(
        T.h('div', { class: 'lbl', text: 'Seçili parça: ' + (sel ? sel.pc.ad : '—') }),
        T.h('div', { class: 'row' }, T.btn('↺ 90°', () => rot(-90)), T.btn('↻ 90°', () => rot(90)), T.btn('180°', () => rot(180)), T.btn('Ters çevir', () => { if (sel) { sel.flip = !sel.flip; evaluate(); renderPanel(); } })),
        T.h('div', { class: 'row' }, T.btn('−0,5°', () => rot(-0.5), 'ghost'), T.btn('+0,5°', () => rot(0.5), 'ghost'), T.h('span', { class: 'pill ' + (ge < 1 ? 'g' : ge < 3 ? 'w' : 'b'), text: 'Düz boy sapması ' + T.fmt(ge) + '°' })),
        T.h('div', { class: 'lbl', text: 'Kullanılan kumaş' }), T.h('div', { class: 'bigread', text: T.fmt(usedLen() / 100, 2) + ' m' + (F.avail ? ' / ' + T.fmt(F.avail / 100, 2) + ' m' : '') }),
        T.h('div', { class: 'row' }, T.btn('Serimi onayla', confirm, 'primary'), T.btn('Usta defteri', () => { const w = T.wiki('duzboy'); T.learn('duzboy'); T.modal({ title: w.b, body: `<p>${w.m}</p><p>${T.wiki('kat').m}</p>` }); }, 'ghost'), T.btn('Sığdır', view, 'ghost')),
        T.h('p', { class: 'muted', text: F.fab.not }),
      );
      board.dirty = true;
    };
    const confirm = () => {
      if (!evaluate()) { T.toast('Kırmızı parçalar: üst üste binme, kumaş dışı veya kenar şeridinde.', 'warn'); L.say('Kırmızı kenarlı parçaları düzelt. Parçalar tam kumaşın içinde ve birbirinden ayrı olmalı.', 'warn'); return; }
      // kat kontrolü
      const katBad = insts.filter((it) => F.folded && it.pc.kat != null && (() => { const e = it.pc.edges[it.pc.kat]; return e.pts.some((p) => Math.abs(xf(it, p).y - F.h) > 0.3); })());
      if (katBad.length) { L.say(`<b>${katBad[0].pc.ad}</b> "katta kes" parçası: kesik çizgili kenarı kumaş katına tam dayamalısın, yoksa iki ayrı yarım parça kesersin!`, 'warn'); return; }
      const errs = insts.map(grainErr); const gmax = Math.max(...errs);
      let napOk = true;
      if (F.fab.tuylu) { const dirs = insts.map((it) => Math.sign(grainVec(it).x)); napOk = dirs.every((d) => d === dirs[0]); }
      const used = usedLen(); const area = insts.reduce((s, it) => s + Math.abs(T.area(T.instPoly(it))), 0); const eff = area / (used * F.h);
      const gScore = errs.reduce((s, e) => s + T.scoreErr(e, 0.6, 5), 0) / errs.length;
      const effScore = T.clamp((eff / 0.72) * 100, 0, 100);
      let score = gScore * 0.6 + effScore * 0.3 + (napOk ? 10 : 0);
      const lines = [`<li>Düz boy: en büyük sapma <b>${T.fmt(gmax)}°</b> ${gmax > 2 ? '— giysi giyildiğinde dönebilir!' : ''}</li>`, `<li>Kumaş kullanımı: <b>${T.fmt(used / 100, 2)} m</b>, verim %${Math.round(eff * 100)}</li>`];
      if (F.fab.tuylu) lines.push(`<li>Tüy yönü: ${napOk ? 'tüm parçalar aynı yönde ✓' : '<b>parçalar farklı yönde! Işıkta renk farkı görünecek.</b>'}</li>`);
      const cost = job.kumasMusteri ? 0 : Math.ceil(used / 10) / 10 * F.fab.fiyat;
      if (cost) lines.push(`<li>Kumaş maliyeti: <b>${T.money(cost)}</b> (${T.fmt(Math.ceil(used / 10) / 10, 1)} m × ${T.money(F.fab.fiyat)})</li>`);
      T.recordMastery('serim', score);
      T.modal({ title: 'Serim · ' + T.grade(score), body: `<ul>${lines.join('')}</ul>`, buttons: [{ label: 'Tebeşire geç', value: true, primary: true }] })
        .then(() => resolve({ insts, F, grainMax: gmax, napOk, used, cost, score }));
    };
    T._dbg = { insts, F, refresh: () => { evaluate(); renderPanel(); } };
    L.say('İpucu: parçalar tepside dik duruyor, düz boy okları kumaşa dik. Hepsini 90° çevirmen gerekecek.');
    setTimeout(() => { view(); evaluate(); renderPanel(); }, 40);
  });

  // ============== TEBEŞİR ==============
  T.stations.chalk = (cfg) => new Promise((resolve) => {
    const job = cfg.job; const lay = cfg.layout; const F = lay.F; const insts = lay.insts;
    const L = T.layout({ title: 'Toplu iğne ve tebeşir', station: 'İstasyon 4 · İşaretleme', sub: F.fab.ad });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: true, minS: 1.2, maxS: 40, surface: T.Atelier && { center: [T.Atelier.CUT.x, T.Atelier.CUT.y + 0.15, T.Atelier.CUT.z], width: 205, tilt: 62, px: 1500 } });
    const used = Math.max(...insts.map((it) => T.bbox(T.instPoly(it)).x2));
    const view = () => board.fit({ x: -3, y: -3, w: used + 8, h: F.h + 8 }, 10);
    board.onResize = view;
    let mode = 'pin'; let chalk = Object.keys(T.CHALKS).find((k) => T.S.chalk[k] && F.fab.tebesir.includes(k)) || 'kil';
    insts.forEach((it) => { it.pins = []; it.slip = null; it.marksDone = new Set(); it.orig = T.instPoly(it); });
    const strokes = []; let cur = null;
    const pinsNeeded = (it) => Math.max(3, Math.ceil(T.polyLen([...it.orig, it.orig[0]]) / 35) + (F.fab.kayma > 0.4 ? 2 : 0));
    const marksOf = (it) => { const ms = []; (it.pc.marks || []).forEach((m, mi) => { if (m.t === 'pens') ms.push({ id: mi, p: xf(it, m.pts[1]), pens: m.pts.map((q) => xf(it, q)) }); else ms.push({ id: mi, p: xf(it, m.p) }); }); return ms; };
    const shownPoly = (it) => it.slip ? it.orig.map((p) => T.add(T.rot(T.sub(p, it.slip.c), it.slip.a), T.add(it.slip.c, it.slip.d))) : it.orig;

    board.draw = (c) => {
      board.bg(c, '#4a3a2c');
      drawFabric(board, c, F);
      insts.forEach((it) => {
        const poly = shownPoly(it);
        c.globalAlpha = 0.62; c.fillStyle = T.paperFill(c, board.view.s); T.spath(board, c, poly, true); c.fill(); c.globalAlpha = 1; c.strokeStyle = '#3a2410'; c.lineWidth = 1; c.stroke();
        it.pins.forEach((p) => { const q = board.toS(p); c.strokeStyle = '#ccc'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q.x - 6, q.y - 6); c.lineTo(q.x + 6, q.y + 6); c.stroke(); c.fillStyle = '#e04b4b'; c.beginPath(); c.arc(q.x - 6, q.y - 6, 3, 0, 7); c.fill(); });
        if (mode === 'mark') marksOf(it).forEach((m) => { const q = board.toS(m.p); c.strokeStyle = it.marksDone.has(m.id) ? '#2f7d48' : '#2b7bd6'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 8, 0, 7); c.stroke(); if (m.pens && it.marksDone.has(m.id)) { c.strokeStyle = T.COL.chalk; T.spath(board, c, m.pens); c.stroke(); } });
        const need = pinsNeeded(it); const bb = T.bbox(poly); const q = board.toS(bb.x + bb.w / 2, bb.y + bb.h / 2);
        c.fillStyle = it.pins.length >= need ? '#2f7d48' : '#8a3a1a'; c.font = T.font(12, 700); c.textAlign = 'center'; c.fillText(`iğne ${it.pins.length}/${need}`, q.x, q.y + 16); c.textAlign = 'left';
      });
      // tebeşir izleri
      const cw = Math.max(1.5, T.CHALKS[chalk].kalinlik * board.view.s);
      c.strokeStyle = 'rgba(240,248,255,0.92)'; c.lineWidth = cw; c.lineCap = 'round'; c.lineJoin = 'round';
      [...strokes, cur].forEach((s) => { if (s && s.length > 1) { T.spathSmooth(board, c, s); c.stroke(); } });
      if (showGaps) { c.fillStyle = '#ff3b3b'; showGaps.forEach((p) => { const q = board.toS(p); c.beginPath(); c.arc(q.x, q.y, 3.5, 0, 7); c.fill(); }); }
    };
    let showGaps = null;
    const instAt = (p) => insts.find((it) => T.inPoly(p, it.orig) || T.nearest(p, [...it.orig, it.orig[0]]).d < 1.5);
    board.onDown = (i) => {
      const p = P(i.x, i.y);
      if (mode === 'pin') { const it = insts.find((k) => T.inPoly(p, k.orig)); if (!it) return; const d = T.nearest(p, [...it.orig, it.orig[0]]).d; if (d > 5) { T.toast('İğneyi kenara yakın, dikiş payı içine tak.', 'warn'); return; } it.pins.push(p); T.beep(1200, 0.02, 'triangle', 0.02); renderPanel(); return; }
      if (mode === 'mark') { insts.forEach((it) => marksOf(it).forEach((m) => { if (T.dist(m.p, p) < 1.6) { it.marksDone.add(m.id); T.beep(900, 0.02, 'sine', 0.03); } })); renderPanel(); return; }
      cur = [p]; stab = {}; T.stabilize(stab, p, i.t || performance.now());
      const it = instAt(p);
      if (it && !it.slip && it.pins.length < pinsNeeded(it)) {
        const k = (1 - it.pins.length / pinsNeeded(it)) * (0.5 + F.fab.kayma * 1.6);
        const bb = T.bbox(it.orig); it.slip = { c: P(bb.x + bb.w / 2, bb.y + bb.h / 2), d: P(T.rnd(-k, k), T.rnd(-k, k)), a: T.rnd(-1, 1) * Math.PI / 180 * (1 + F.fab.kayma * 2) };
        L.say('Kalıp kaydı! Yeterince toplu iğne takmamıştın. Çizgilerin bu parçada sapacak.', 'warn'); T.beep(180, 0.15, 'sawtooth', 0.03);
      }
    };
    let stab = {};
    board.onMove = (i) => { if (cur) { const q = T.stabilize(stab, P(i.x, i.y), i.t || performance.now()); const p = P(q.x, q.y); if (T.dist(p, cur[cur.length - 1]) > 0.12) cur.push(p); } };
    board.onUp = () => { if (cur && cur.length > 1) strokes.push(cur); cur = null; showGaps = null; };
    board.onCancel = () => { cur = null; };

    const coverage = (it) => {
      const out = T.resample([...it.orig, it.orig[0]], 1); let cov = 0; const gaps = [];
      out.forEach((p) => { let ok = false; for (const s of strokes) { if (T.nearest(p, s).d < 0.6 + (it.slip ? T.len(it.slip.d) : 0)) { ok = true; break; } } if (ok) cov++; else gaps.push(p); });
      return { cov: cov / out.length, gaps };
    };
    const renderPanel = () => {
      L.controls.innerHTML = '';
      const pinOk = insts.every((it) => it.pins.length >= pinsNeeded(it));
      if (mode === 'pin') L.setTask('<h3>1 · Toplu iğneler</h3><p>Kalıbı kumaşa sabitle: her parçada kenara yakın, dikiş payı içine iğne tak (sayı parçanın üstünde). Az iğne = tebeşirlerken kalıp kayar.</p>');
      else if (mode === 'chalk') L.setTask('<h3>2 · Tebeşirle kesim hattı</h3><p>Her parçanın <b>dış kenarını</b> tebeşirle çiz. Uzun, akıcı çizgiler çek. Bitince "Kontrol"e bas: eksik yerler kırmızı görünür.</p>');
      else L.setTask('<h3>3 · İşaretler</h3><p>Pens uçları ve çıt yerlerini işaretle: mavi halkalara dokun. İşaretsiz pens dikilemez!</p>');
      L.controls.append(T.seg([{ v: 'pin', l: '1 İğne' }, { v: 'chalk', l: '2 Tebeşir' }, { v: 'mark', l: '3 İşaret' }], mode, (v) => { mode = v; renderPanel(); board.dirty = true; }));
      if (mode === 'chalk') {
        L.controls.append(T.h('div', { class: 'lbl', text: 'Tebeşir' }), T.seg(Object.keys(T.CHALKS).filter((k) => T.S.chalk[k]).map((k) => ({ v: k, l: T.CHALKS[k].ad })), chalk, (v) => { chalk = v; board.dirty = true; }), T.h('p', { class: 'muted', text: T.CHALKS[chalk].not }));
        L.controls.append(T.h('div', { class: 'row' }, T.btn('Kontrol', () => { showGaps = []; insts.forEach((it) => showGaps.push(...coverage(it).gaps)); board.dirty = true; T.toast(showGaps.length ? `${showGaps.length} cm eksik çizgi` : 'Tüm kenarlar çizilmiş.', showGaps.length ? 'warn' : 'good'); }), T.btn('Son çizgiyi sil', () => { strokes.pop(); board.dirty = true; }, 'ghost')));
      }
      L.controls.append(T.h('div', { class: 'row' }, T.btn('Bitir', finish, 'primary'), T.btn('Sığdır', view, 'ghost'), T.btn('Usta defteri', () => { const w = T.wiki('tebesir'); T.learn('tebesir'); T.modal({ title: w.b, body: `<p>${w.m}</p><p>${T.wiki('toplu').m}</p>` }); }, 'ghost')));
      if (!pinOk && mode !== 'pin') L.controls.append(T.h('p', { class: 'muted', text: 'Bazı parçalarda iğne eksik.' }));
      board.dirty = true;
    };
    const finish = () => {
      const covs = insts.map((it) => coverage(it));
      const minCov = Math.min(...covs.map((c) => c.cov));
      if (minCov < 0.9) { showGaps = []; covs.forEach((c) => showGaps.push(...c.gaps)); board.dirty = true; L.say('Bazı kenarlar eksik çizilmiş (kırmızı noktalar). Kesimde çizgiyi göremezsin.', 'warn'); mode = 'chalk'; renderPanel(); return; }
      const markTotal = insts.reduce((s, it) => s + marksOf(it).length, 0), markDone = insts.reduce((s, it) => s + it.marksDone.size, 0);
      if (markDone < markTotal) { L.say('Pens ve çıt işaretleri eksik. 3 · İşaret sekmesine geç.', 'warn'); mode = 'mark'; renderPanel(); return; }
      // sapma: tebeşir izinin gerçek kesim hattına uzaklığı (işaretli: dışa +)
      let sum = 0, n = 0, sgn = 0;
      insts.forEach((it) => {
        const ring = [...it.orig, it.orig[0]]; const cw = T.area(it.orig) > 0 ? -1 : 1;
        strokes.forEach((s) => s.forEach((p) => { const r = T.nearest(p, ring); if (r.d < 2.5) { sum += r.d; n++; sgn += r.signed * cw; } }));
        it.chalkSlip = it.slip ? T.len(it.slip.d) : 0;
      });
      const mean = n ? sum / n : 1; const signed = n ? sgn / n : 0;
      const chalkOk = F.fab.tebesir.includes(chalk);
      let score = T.scoreErr(mean, 0.15, 0.9) - (chalkOk ? 0 : 25) - insts.reduce((s, it) => s + (it.slip ? 12 : 0), 0);
      score = T.clamp(score, 0, 100);
      T.recordMastery('tebesir', score);
      const notes = [`<li>Çizgi sapması ortalama <b>${T.fmt(mean, 2)} cm</b></li>`];
      if (!chalkOk) notes.push(`<li><b>${T.CHALKS[chalk].ad}</b> bu kumaşta iz bırakır! (${F.fab.ad} için: ${F.fab.tebesir.map((k) => T.CHALKS[k].ad).join(', ')})</li>`);
      insts.filter((it) => it.slip).forEach((it) => notes.push(`<li>${it.pc.ad}: kalıp kaydı (${T.fmt(T.len(it.slip.d))} cm)</li>`));
      T.modal({ title: 'İşaretleme · ' + T.grade(score), body: `<ul>${notes.join('')}</ul>`, buttons: [{ label: 'Kesime geç', value: true, primary: true }] })
        .then(() => resolve({ strokes, score, chalkOk, signed, chalk }));
    };
    const auto = () => {
      const sc = T.autoScore('tebesir'); insts.forEach((it) => { strokes.push([...it.orig, it.orig[0]].map((p) => P(p.x + T.rnd(-0.1, 0.1), p.y + T.rnd(-0.1, 0.1)))); });
      T.toast('Tebeşir işini ustalıkla bitirdin.', 'good'); resolve({ strokes, score: sc, chalkOk: true, signed: 0, chalk, auto: true });
    };
    setTimeout(() => {
      view(); renderPanel(); L.say('Önce iğne, sonra tebeşir, sonra işaretler. Kalem çizer, parmak kaydırır.');
      if (T.canAuto('tebesir') && !cfg.lesson) T.choice('Ustalık kısayolu', '<p>Tebeşir işinde ustalaştın. Hızlıca geçmek ister misin?</p>', [{ label: 'Kendim yapayım', value: 0 }, { label: 'Hızlı geç', value: 1, primary: true }]).then((v) => { if (v === 1) auto(); });
    }, 40);
  });

  // ============== KESİM ==============
  T.stations.cut = (cfg) => new Promise((resolve) => {
    // cfg.job + (cfg.layout & cfg.chalk) | cfg.lines (tadilat: [{pts}], bg)
    const job = cfg.job; const tadilat = !!cfg.lines;
    const F = tadilat ? null : cfg.layout.F; const insts = tadilat ? [] : cfg.layout.insts; const chalkStrokes = tadilat ? [] : cfg.chalk.strokes;
    const L = T.layout({ title: 'Kesim', station: 'İstasyon 5 · Kesim', sub: tadilat ? 'Paça' : F.fab.ad });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: true, minS: 1.2, maxS: 50, surface: T.Atelier && { center: [T.Atelier.CUT.x, T.Atelier.CUT.y + 0.15, T.Atelier.CUT.z], width: 205, tilt: 62, px: 1500 } });
    const targets = tadilat ? cfg.lines.map((l, i) => ({ id: 'l' + i, ring: l.pts, open: true })) : insts.map((it) => ({ id: it.id, ring: [...it.orig, it.orig[0]], it }));
    const bbAll = T.bbox(targets.flatMap((t) => t.ring));
    const view = () => tadilat ? board.fit({ x: 0, y: bbAll.y - 25, w: 36, h: 50 }, 20) : board.fit({ x: -3, y: -3, w: bbAll.x2 + 8, h: F.h + 8 }, 10);
    board.onResize = view;
    const tool = T.S.owned.doner ? 'doner' : 'makas'; let curTool = 'makas';
    const guideLines = tadilat ? (cfg.drawn || []).filter((l) => l.kind === 'kesim').map((l) => l.pts) : chalkStrokes;
    const cuts = []; let cur = null; let speedHits = 0; let lifts = 0; const notches = [];
    const notchPts = tadilat ? [] : insts.flatMap((it) => (it.pc.marks || []).filter((m) => m.t === 'cit').map((m) => {
      // çıtı kesim hattına yansıt
      const p = xf(it, m.p); const r = T.nearest(p, [...it.orig, it.orig[0]]); return r.q;
    }).concat((it.pc.marks || []).filter((m) => m.t === 'pens').flatMap((m) => [m.pts[0], m.pts[2]].map((q) => T.nearest(xf(it, q), [...it.orig, it.orig[0]]).q))));

    board.draw = (c) => {
      board.bg(c, '#4a3a2c');
      if (tadilat) {
        const leg = [P(5, -2), P(31, -2), P(31.5, 66), P(4.5, 66)].map((q) => board.toS(q)); c.fillStyle = '#58606e'; T.path(c, leg, true); c.fill();
        (cfg.drawn || []).forEach((l) => { if (l.kind === 'none') return; c.strokeStyle = l.kind === 'kesim' ? '#f4f8ff' : 'rgba(244,248,255,0.6)'; c.lineWidth = 2; T.spath(board, c, l.pts); c.stroke(); });
      } else {
        drawFabric(board, c, F);
        c.strokeStyle = 'rgba(240,248,255,0.92)'; c.lineWidth = Math.max(1.5, 0.22 * board.view.s); c.lineCap = 'round';
        chalkStrokes.forEach((s) => { T.spathSmooth(board, c, s); c.stroke(); });
      }
      notchPts.forEach((p) => { const q = board.toS(p); c.strokeStyle = notches.some((n) => T.dist(n, p) < 1) ? '#2f7d48' : '#ffd54a'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 6, 0, 7); c.stroke(); });
      // kesikler
      c.strokeStyle = '#111'; c.lineWidth = 2.2; c.lineCap = 'round';
      [...cuts.map((x) => x.pts), cur && cur.pts].forEach((s) => { if (s && s.length > 1) { T.spathSmooth(board, c, s); c.stroke(); } });
      notches.forEach((p) => { const q = board.toS(p); c.fillStyle = '#111'; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - 4, q.y - 7); c.lineTo(q.x + 4, q.y - 7); c.fill(); });
      if (showGaps) { c.fillStyle = '#ff3b3b'; showGaps.forEach((p) => { const q = board.toS(p); c.beginPath(); c.arc(q.x, q.y, 3.5, 0, 7); c.fill(); }); }
    };
    let showGaps = null;
    board.onDown = (i) => {
      const p = P(i.x, i.y);
      if (curTool === 'cit') { const n = notchPts.find((q) => T.dist(q, p) < 1.5); if (n) { notches.push(n); T.beep(1500, 0.015, 'square', 0.03); } return; }
      cur = { pts: [p], t: i.t, last: i.t, fast: 0, stab: {} }; T.stabilize(cur.stab, p, i.t || performance.now());
    };
    board.onMove = (i) => {
      if (!cur) return; const raw = P(i.x, i.y); const lp = cur.pts[cur.pts.length - 1]; const dt = Math.max(1, i.t - cur.last) / 1000; const v = T.dist(raw, lp) / dt;
      const q = T.stabilize(cur.stab, raw, i.t || performance.now()); let p = P(q.x, q.y);
      // makas tebeşir çizgisine çok yakınsa ağız çizgiyi izler (gerçek makas da kumaşta çizgiye oturur)
      let best = null; guideLines.forEach((g) => { const r = T.nearest(p, g); if (r.d < 0.35 && (!best || r.d < best.d)) best = r; });
      if (best) p = T.lerpP(p, best.q, 0.5);
      const vmax = curTool === 'doner' ? 140 : 75;
      if (v > vmax && T.dist(p, lp) > 0.05) { cur.fast++; const j = Math.min(0.12, (v - vmax) / vmax * 0.08); p = P(p.x + T.rnd(-j, j), p.y + T.rnd(-j, j)); }
      if (T.dist(p, lp) > 0.15) { cur.pts.push(p); cur.last = i.t; if (cur.pts.length % 6 === 0) T.beep(curTool === 'doner' ? 300 : 2400, 0.01, curTool === 'doner' ? 'sine' : 'square', 0.012); }
    };
    board.onUp = () => { if (cur && cur.pts.length > 2) { cuts.push(cur); speedHits += cur.fast > 3 ? 1 : 0; } cur = null; showGaps = null; renderPanel(); };
    board.onCancel = () => { cur = null; };

    const coverage = (t) => { const out = T.resample(t.ring, 1); const gaps = []; let ok = 0; out.forEach((p) => { if (cuts.some((s) => T.nearest(p, s.pts).d < 0.8)) ok++; else gaps.push(p); }); return { cov: ok / out.length, gaps }; };
    const renderPanel = () => {
      L.setTask(`<p>${tadilat ? 'Tebeşirle çizdiğin <b>kesim çizgisi</b> boyunca kes.' : 'Tebeşir çizgilerinin <b>tam üstünden</b> kes.'} Makası kaldırmadan uzun, sakin hamleler yap; çok hızlı kesersen kenar tırtıklı olur. ${notchPts.length ? 'Sonra <b>çıt</b> aracına geçip sarı halkalara çıt at.' : ''}</p>`);
      L.controls.innerHTML = '';
      const tools = [{ v: 'makas', l: 'Terzi makası' }]; if (tool === 'doner' && !tadilat) tools.push({ v: 'doner', l: 'Döner bıçak' }); if (notchPts.length) tools.push({ v: 'cit', l: 'Çıt at' });
      L.controls.append(T.h('div', { class: 'lbl', text: 'Alet' }), T.seg(tools, curTool, (v) => { curTool = v; }));
      L.controls.append(T.h('div', { class: 'row' }, T.btn('Kontrol', () => { showGaps = []; targets.forEach((t) => showGaps.push(...coverage(t).gaps)); board.dirty = true; }), T.btn('Kesimi bitir', finish, 'primary'), T.btn('Sığdır', view, 'ghost')));
      L.controls.append(T.h('p', { class: 'muted', html: `Kesik sayısı: ${cuts.length} · Hızlı kesim uyarısı: ${speedHits}` }));
      board.dirty = true;
    };
    const finish = () => {
      const covs = targets.map(coverage); if (covs.some((c) => c.cov < 0.92)) { showGaps = covs.flatMap((c) => c.gaps); board.dirty = true; L.say('Parça henüz tam kesilmedi: kırmızı yerler kesilmemiş.', 'warn'); return; }
      if (notches.length < notchPts.length) { L.say(`Çıtlar eksik (${notches.length}/${notchPts.length}). Çıtsız parçaları doğru birleştiremezsin.`, 'warn'); curTool = 'cit'; renderPanel(); return; }
      let sum = 0, n = 0, sg = 0;
      targets.forEach((t) => { const cw = t.open ? 1 : (T.area(t.ring) > 0 ? -1 : 1); cuts.forEach((s) => s.pts.forEach((p) => { const r = T.nearest(p, t.ring); if (r.d < 2) { sum += r.d; n++; sg += r.signed * cw; } })); });
      const mean = n ? sum / n : 1; const signed = n ? sg / n : 0;
      const pieceCount = Math.max(1, targets.length); const extraLifts = Math.max(0, cuts.length - pieceCount * 4);
      let score = T.scoreErr(mean, 0.15, 0.9) - speedHits * 6 - extraLifts * 1.5; score = T.clamp(score, 0, 100);
      T.recordMastery('kesim', score);
      const msg = [`<li>Kesim sapması ortalama <b>${T.fmt(mean, 2)} cm</b> (${signed > 0.05 ? 'parçalar biraz büyük' : signed < -0.05 ? 'parçalar biraz küçük' : 'dengeli'})</li>`];
      if (speedHits) msg.push(`<li>${speedHits} kez fazla hızlı kestin: kenarda tırtık var.</li>`);
      if (extraLifts > 2) msg.push('<li>Makası çok sık kaldırdın: her kaldırış kenarda basamak yapar.</li>');
      T.modal({ title: 'Kesim · ' + T.grade(score), body: `<ul>${msg.join('')}</ul>`, buttons: [{ label: 'Devam', value: true, primary: true }] })
        .then(() => resolve({ score, signed, mean }));
    };
    setTimeout(() => {
      view(); renderPanel(); L.say('Kumaş masada düz dursun; makasın alt ağzı masaya değsin. Kalemle kes, parmakla kaydır.');
      if (T.canAuto('kesim') && !cfg.lesson) T.choice('Ustalık kısayolu', '<p>Kesimde ustalaştın. Hızlıca kesmek ister misin?</p>', [{ label: 'Kendim keseyim', value: 0 }, { label: 'Hızlı kes', value: 1, primary: true }]).then((v) => { if (v === 1) resolve({ score: T.autoScore('kesim'), signed: 0, mean: 0.2, auto: true }); });
    }, 40);
  });
})();
