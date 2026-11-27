'use strict';
/* KALIP İSTASYONU — formüllerle adım adım kalıp çizimi + dikiş payı */
(function () {
  const T = window.T; const P = T.P;

  // İdeal (kusursuz) çizimi hesapla: kâğıt boyutu ve otomatik mod için
  T.idealDraft = (steps, M, pre = {}) => {
    const p = Object.assign({}, pre.points || {}), V = {}, C = {};
    steps.forEach((s) => {
      if (s.t === 'calc') V[s.v] = s.expr(M, V);
      else if (s.t === 'pt') p[s.n] = s.at(p, V, M, C);
      else if (s.t === 'cv') C[s.id] = s.curve(p, V, M);
    });
    return { p, V, C };
  };

  T.stations.draft = (cfg) => new Promise((resolve) => {
    // cfg: { garment, M, job, lesson, pre }
    const G = cfg.garment; const M = cfg.M; const steps = G.draft;
    const pre = cfg.pre || (G.bg === 'paca' ? { points: { E1: P(6, 64), E2: P(30, 64) } } : {});
    const ideal = T.idealDraft(steps, M, pre);
    const allPts = [...Object.values(ideal.p), ...Object.values(ideal.C).flat()];
    const bb0 = T.bbox(allPts);
    const paper = { x: Math.min(0, bb0.x - 6), y: Math.min(0, bb0.y - 6), w: 0, h: 0 };
    paper.w = bb0.x2 + 8 - paper.x; paper.h = bb0.y2 + 8 - paper.y;

    const autoKey = 'kalip-' + (cfg.garmentId || G.kisa);
    const L = T.layout({ title: 'Kalıp çizimi', station: 'İstasyon 2 · Kalıp', sub: G.ad });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: true, minS: 2, maxS: 90, surface: T.Atelier && { center: [T.Atelier.CUT.x, T.Atelier.CUT.y + 0.15, T.Atelier.CUT.z], width: 150, tilt: 72, px: 1300, normal: 'kraft_n.jpg', normalRep: 3 } });
    const fitPaper = () => board.fit({ x: paper.x, y: paper.y, w: paper.w, h: paper.h }, 18);
    board.onResize = fitPaper;

    const Pt = Object.assign({}, pre.points || {}); const V = {}; const C = {};
    const lines = []; // {a,b,kind} (noktalar) veya {pts,kind}
    if (G.bg === 'paca') lines.push({ pts: [P(6, 0), P(8, 0), P(30, 0)], kind: 'none' });
    let si = 0; const scores = []; let attempts = 0;
    let pieces = null; let selEdge = null; let saScore = 0;
    let cand = null, hover = null, stroke = null, segIdx = 0, gonye = true, showGhost = false;
    const tolBase = T.S.owned.pistole ? 1.35 : 1.0;

    const step = () => steps[si];
    const refOf = (s) => (s.ref ? Pt[s.ref] : null);
    const target = (s) => s.at(Pt, V, M, C);

    // ---------- çizim ----------
    board.draw = (c) => {
      const s = board.view.s;
      board.bg(c, '#2b3a33');
      const a = board.toS(paper.x, paper.y), b = board.toS(paper.x + paper.w, paper.y + paper.h);
      if (G.bg === 'paca') {
        c.fillStyle = '#3c3f46'; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
        const leg = [P(5, -2), P(31, -2), P(31.5, 66), P(4.5, 66)].map((q) => board.toS(q));
        c.fillStyle = '#58606e'; T.path(c, leg, true); c.fill(); c.strokeStyle = '#222'; c.stroke();
        const e1 = board.toS(Pt.E1), e2 = board.toS(Pt.E2); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(e1.x, e1.y); c.lineTo(e2.x, e2.y); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = T.font(11); c.fillText('mevcut paça ucu', e1.x + 4, e1.y + 14);
      } else {
        if (board.s3) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(a.x + 4, a.y + 5, b.x - a.x, b.y - a.y); } c.fillStyle = T.paperFill(c, s, a.x, a.y); c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
        c.lineWidth = 1;
        for (let x = Math.ceil(paper.x); x <= paper.x + paper.w; x++) { const q = board.toS(x, 0).x; c.strokeStyle = x % 10 === 0 ? T.COL.paperLine2 : x % 5 === 0 ? 'rgba(120,90,40,0.25)' : T.COL.paperLine; if (s < 5 && x % 5) continue; c.beginPath(); c.moveTo(q, a.y); c.lineTo(q, b.y); c.stroke(); }
        for (let y = Math.ceil(paper.y); y <= paper.y + paper.h; y++) { const q = board.toS(0, y).y; c.strokeStyle = y % 10 === 0 ? T.COL.paperLine2 : y % 5 === 0 ? 'rgba(120,90,40,0.25)' : T.COL.paperLine; if (s < 5 && y % 5) continue; c.beginPath(); c.moveTo(a.x, q); c.lineTo(b.x, q); c.stroke(); }
        c.fillStyle = 'rgba(90,60,20,0.55)'; c.font = T.font(10, 500, 'Mono');
        for (let x = 0; x <= paper.x + paper.w; x += 10) { const q = board.toS(x, paper.y); c.fillText(String(x), q.x + 2, q.y + 10); }
        for (let y = 10; y <= paper.y + paper.h; y += 10) { const q = board.toS(paper.x, y); c.fillText(String(y), q.x + 2, q.y - 2); }
      }
      // parçalar (dikiş payı aşaması)
      if (pieces) drawPieces(c);
      // çizgiler
      lines.forEach((l) => {
        if (l.kind === 'none') return;
        const pts = l.pts || [Pt[l.a], Pt[l.b]];
        c.strokeStyle = l.kind === 'kalip' ? '#1d1a16' : l.kind === 'kesim' ? '#c8343a' : 'rgba(40,30,20,0.45)';
        c.lineWidth = l.kind === 'kalip' ? 2 : l.kind === 'kesim' ? 2 : 1; c.setLineDash(l.kind === 'yardim' ? [6, 4] : l.kind === 'kesim' ? [10, 4] : []);
        T.spath(board, c, pts); c.stroke(); c.setLineDash([]);
      });
      // noktalar
      Object.entries(Pt).forEach(([n, p]) => {
        const q = board.toS(p); c.fillStyle = '#c8343a'; c.beginPath(); c.arc(q.x, q.y, 3.2, 0, 7); c.fill();
        c.fillStyle = G.bg === 'paca' ? '#fff' : '#3a2410'; c.font = T.font(12, 700, 'Mono'); c.fillText(n, q.x + 5, q.y - 5);
      });
      const st = step();
      // aktif adım vurguları
      if (st && !pieces) {
        if (st.t === 'pt' && st.ref && Pt[st.ref]) { const q = board.toS(Pt[st.ref]); c.strokeStyle = '#2b7bd6'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 9, 0, 7); c.stroke(); }
        if (st.t === 'ln') { const ch = st.chain; const A = Pt[ch[segIdx]], Bq = Pt[ch[segIdx + 1]]; [A, Bq].forEach((p) => { if (!p) return; const q = board.toS(p); c.strokeStyle = '#2b7bd6'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 10, 0, 7); c.stroke(); }); }
        if (st.t === 'cv') { st.ends.forEach((n) => { const q = board.toS(Pt[n]); c.strokeStyle = '#2b7bd6'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 10, 0, 7); c.stroke(); }); if (showGhost) { c.strokeStyle = 'rgba(43,123,214,0.45)'; c.lineWidth = 6; T.spath(board, c, st.curve(Pt, V, M)); c.stroke(); } }
        if (st.t === 'pt' && showGhost) { const tg = board.toS(target(st)); c.strokeStyle = 'rgba(43,123,214,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(tg.x, tg.y, 6, 0, 7); c.stroke(); }
      }
      // kalem izi / aday
      if (stroke && stroke.length > 1) { c.strokeStyle = st && st.t === 'ln' ? 'rgba(20,20,20,0.7)' : '#1d1a16'; c.lineWidth = 2; if (st && st.t === 'ln') T.spath(board, c, [stroke[0], stroke[stroke.length - 1]]); else T.spath(board, c, stroke); c.stroke(); }
      const show = cand || hover;
      if (show && st && st.t === 'pt') {
        const q = board.toS(show); const r = refOf(st);
        if (r) { const rq = board.toS(r); c.strokeStyle = 'rgba(43,123,214,0.8)'; c.lineWidth = 1.2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(rq.x, rq.y); c.lineTo(q.x, q.y); c.stroke(); c.setLineDash([]); }
        c.strokeStyle = '#2b7bd6'; c.lineWidth = 1; c.beginPath(); c.moveTo(q.x - 14, q.y); c.lineTo(q.x + 14, q.y); c.moveTo(q.x, q.y - 14); c.lineTo(q.x, q.y + 14); c.stroke();
        // okuma balonu
        const txt = readoutText(show); c.font = T.font(13, 600, 'Mono'); const w = c.measureText(txt).width + 14;
        let bx = q.x + 16, by = q.y - 34; if (bx + w > board.w) bx = q.x - w - 16; if (by < 4) by = q.y + 16;
        c.fillStyle = 'rgba(16,24,40,0.88)'; c.fillRect(bx, by, w, 24); c.fillStyle = '#fff'; c.fillText(txt, bx + 7, by + 16);
      }
    };
    const readoutText = (p) => {
      const st = step(); const r = refOf(st);
      if (!r) return `x ${T.fmt(p.x)}  y ${T.fmt(p.y)}`;
      const dx = p.x - r.x, dy = p.y - r.y;
      const parts = [];
      if (Math.abs(dx) >= 0.05 || st.axis === 'h') parts.push((dx >= 0 ? 'sağa ' : 'sola ') + T.fmt(Math.abs(dx)));
      if (Math.abs(dy) >= 0.05 || st.axis === 'v') parts.push((dy >= 0 ? 'aşağı ' : 'yukarı ') + T.fmt(Math.abs(dy)));
      if (st.dist) parts.push('mesafe ' + T.fmt(T.dist(p, r)));
      return `${st.ref}'den: ${parts.join(' · ') || '0'}`;
    };

    // ---------- giriş ----------
    const constrain = (p) => {
      const st = step(); const r = refOf(st);
      if (st && st.t === 'pt' && st.axis && gonye && r) return st.axis === 'h' ? P(p.x, r.y) : P(r.x, p.y);
      return p;
    };
    board.onHover = (i) => { const st = step(); if (st && st.t === 'pt') hover = constrain(P(i.x, i.y)); };
    board.onDown = (i) => {
      const st = step(); if (!st || pieces) { if (pieces) pickEdge(i); return; }
      hover = null;
      if (st.t === 'pt') cand = constrain(P(i.x, i.y));
      else if (st.t === 'ln' || st.t === 'cv') stroke = [P(i.x, i.y)];
    };
    board.onMove = (i) => {
      const st = step(); if (!st) return;
      if (st.t === 'pt' && cand) cand = constrain(P(i.x, i.y));
      else if (stroke) { const p = P(i.x, i.y); if (T.dist(p, stroke[stroke.length - 1]) > 0.08) stroke.push(p); }
    };
    board.onCancel = () => { cand = null; stroke = null; };
    board.onUp = () => {
      const st = step(); if (!st) return;
      if (st.t === 'pt' && cand) { const p = cand; cand = null; placePoint(p); }
      else if (st.t === 'ln' && stroke) { const sk = stroke; stroke = null; drawLine(sk); }
      else if (st.t === 'cv' && stroke) { const sk = stroke; stroke = null; drawCurve(sk); }
      board.dirty = true;
    };

    // ---------- adım işlemleri ----------
    const placePoint = (p) => {
      const st = step();
      if (st.free) { Pt[st.n] = p; scores.push(null); next(); return; }
      const tg = target(st); const err = T.dist(p, tg); const rej = (st.tol || 1) * 2;
      if (err > rej) {
        attempts++;
        const r = refOf(st); const dx = tg.x - r.x, dy = tg.y - r.y;
        L.say(attempts >= 2 ? `Hedef: ${st.ref}'den ${dx >= 0 ? 'sağa' : 'sola'} <b>${T.fmt(Math.abs(dx))}</b>, ${dy >= 0 ? 'aşağı' : 'yukarı'} <b>${T.fmt(Math.abs(dy))}</b> cm. Mavi halkaya bak.` : `Olmadı, ${T.fmt(err)} cm uzaktasın. Tarifi tekrar oku, okumaya bakarak yerleştir.`, 'warn');
        if (attempts >= 2) showGhost = true;
        T.beep(200, 0.08, 'sawtooth', 0.03); return;
      }
      Pt[st.n] = p;
      const sc = T.scoreErr(err, 0.15, 1.2) * (attempts ? 0.7 : 1);
      scores.push(sc);
      L.say(err < 0.2 ? 'Tam isabet.' : err < 0.5 ? `İyi: ${T.fmt(err)} cm sapma.` : `Kabul, ama ${T.fmt(err)} cm sapma var. Bu hata kalıba işler.`, err < 0.5 ? 'good' : '');
      T.beep(660, 0.03, 'sine', 0.04);
      next();
    };
    const drawLine = (sk) => {
      const st = step(); const ch = st.chain; const A = Pt[ch[segIdx]], Bq = Pt[ch[segIdx + 1]];
      const s0 = sk[0], s1 = sk[sk.length - 1];
      const ok = (T.dist(s0, A) < 1.6 && T.dist(s1, Bq) < 1.6) || (T.dist(s0, Bq) < 1.6 && T.dist(s1, A) < 1.6);
      if (!ok) { attempts++; L.say(`Cetveli <b>${ch[segIdx]}</b> noktasından <b>${ch[segIdx + 1]}</b> noktasına uzat. Uçlar noktalara yakın olmalı.`, 'warn'); return; }
      lines.push({ a: ch[segIdx], b: ch[segIdx + 1], kind: st.kind });
      T.beep(520, 0.03, 'sine', 0.03);
      segIdx++;
      if (segIdx >= ch.length - 1) { scores.push(attempts ? 80 : 100); segIdx = 0; next(); } else renderPanel();
    };
    const drawCurve = (sk) => {
      const st = step(); const tg = st.curve(Pt, V, M);
      if (sk.length < 4) return;
      const A = Pt[st.ends[0]], Bq = Pt[st.ends[1]];
      const endsOk = (T.dist(sk[0], A) < 1.8 && T.dist(sk[sk.length - 1], Bq) < 1.8) || (T.dist(sk[0], Bq) < 1.8 && T.dist(sk[sk.length - 1], A) < 1.8);
      const smp = T.resample(sk, 0.3); let sum = 0; smp.forEach((p) => { sum += T.nearest(p, tg).d; }); const mean = sum / smp.length;
      const tgs = T.resample(tg, 0.5); let cov = 0; tgs.forEach((p) => { if (T.nearest(p, sk).d < 1.2) cov++; }); cov /= tgs.length;
      if (!endsOk || cov < 0.75 || mean > tolBase) {
        attempts++; if (attempts >= 2) showGhost = true;
        L.say(!endsOk ? 'Eğri iki ucu birleştirmeli: bir uçtan başla, diğerinde bitir.' : `Eğri biçimi tutmadı (ortalama sapma ${T.fmt(mean)} cm). ${attempts >= 2 ? 'Mavi kılavuzu takip et.' : 'Tarifteki yönlere dikkat: uçlarda hangi çizgiye dik/yatay olmalı?'}`, 'warn');
        return;
      }
      C[st.id] = tg; lines.push({ pts: tg, kind: 'kalip' });
      const sc = T.scoreErr(mean, 0.25, tolBase + 0.2) * (attempts ? 0.75 : 1); scores.push(sc);
      L.say(mean < 0.4 ? 'Pistole gibi pürüzsüz.' : `Eğri kabul (sapma ${T.fmt(mean)} cm). Pistole ile düzelttik.`, 'good');
      T.beep(660, 0.03, 'sine', 0.04);
      next();
    };
    const next = () => { si++; attempts = 0; showGhost = false; segIdx = 0; renderPanel(); board.dirty = true; if (si >= steps.length) { if (G.pieces) startPieces(); else finishNoPieces(); } };

    // ---------- panel ----------
    const kp = T.keypad((v) => onCalc(v));
    const onCalc = (v) => {
      const st = step(); const correct = st.expr(M, V);
      const tol = Math.abs(correct) > 40 ? 0.25 : 0.15;
      if (Math.abs(v - correct) <= tol) {
        V[st.v] = correct; scores.push(attempts === 0 ? 100 : attempts === 1 ? 65 : 25);
        L.say(`Doğru: <b>${st.label} = ${T.fmt(correct, 2)} cm</b>.` + (st.why ? ` <span class="why">${st.why}</span>` : ''), 'good');
        kp.clear(); next();
      } else {
        attempts++;
        if (attempts >= 3) { V[st.v] = correct; scores.push(10); L.say(`Doğrusu <b>${T.fmt(correct, 2)}</b>. Hesap: ${st.text.replace(/<[^>]+>/g, '')}`, 'warn'); kp.clear(); next(); }
        else L.say(`${T.fmt(v, 2)} değil. Ölçü föyüne bak ve formülü yeniden hesapla. (${3 - attempts} hakkın kaldı)`, 'warn');
      }
    };
    const measBox = () => {
      const rows = Object.entries(M).filter(([k, v]) => typeof v === 'number' && T.MEAS[k] && T.MEAS[k].tip !== 'tie').map(([k, v]) => `<tr><td>${T.MEAS[k].ad}</td><td>${T.fmt(v)}</td></tr>`).join('');
      const vrows = Object.entries(V).map(([k, v]) => `<tr><td><b>${k}</b></td><td>${T.fmt(v, 2)}</td></tr>`).join('');
      const notes = M.notes ? Object.entries(M.notes).filter(([, v]) => v).map(([k]) => (T.OBS.find((o) => o.id === k) || {}).ad).join(', ') : '';
      return T.h('details', { class: 'sheet', open: true }, T.h('summary', { text: 'Ölçü föyü ve hesaplar' }), T.h('table', { class: 'tbl small', html: rows + vrows }), notes ? T.h('div', { class: 'muted', text: 'Notlar: ' + notes }) : null);
    };
    const renderPanel = () => {
      L.controls.innerHTML = '';
      const st = step(); if (!st) return;
      const n = steps.length;
      L.setTask(`<div class="step">Adım ${si + 1} / ${n}</div><p>${st.text}</p>` + (st.t === 'ln' && st.chain.length > 2 ? `<p class="how">Çizilecek: <b>${st.chain[segIdx]} → ${st.chain[segIdx + 1]}</b></p>` : ''));
      const row = T.h('div', { class: 'row' });
      if (st.t === 'info') row.append(T.btn('Anladım', () => { scores.push(null); next(); }, 'primary'));
      if (st.t === 'calc') L.controls.append(T.h('div', { class: 'lbl', text: st.label }), kp.el);
      if (st.t === 'pt' && st.axis) { const g = T.h('label', { class: 'check' }, (() => { const cb = T.h('input', { type: 'checkbox', id: 'gonye' }); cb.checked = gonye; cb.addEventListener('change', () => { gonye = cb.checked; }); return cb; })(), T.h('span', { text: 'Gönye (dik açıya kilitle)' })); L.controls.append(g); }
      if (st.t === 'pt' && !st.free) L.controls.append(T.h('p', { class: 'how', html: 'Kalemi kâğıda değdir ve sürükle: üstteki okuma referans noktasından uzaklığı gösterir. Bırakınca nokta konur. <b>İki parmakla</b> yakınlaştırıp hassas yerleştir.' }));
      if (st.t === 'cv') L.controls.append(T.h('p', { class: 'how', html: 'Kalemle eğriyi <b>tek hamlede</b> çiz. Uçlardaki dik/yatay geçişlere dikkat.' + (T.S.owned.pistole ? ' (Pistole setin var: tolerans geniş.)' : '') }));
      if (st.why && st.t !== 'calc') row.append(T.btn('Neden?', () => T.modal({ title: 'Neden?', body: `<p>${st.why}</p>` }), 'ghost'));
      if (st.wiki) row.append(T.btn('Usta defteri', () => { const w = T.wiki(st.wiki); T.learn(st.wiki); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); }, 'ghost'));
      row.append(T.btn('Sığdır', () => fitPaper(), 'ghost'));
      L.controls.append(row, measBox());
    };

    // ---------- dikiş payı aşaması ----------
    const PAYS = [0, 1, 1.5, 2, 3, 4];
    const startPieces = () => {
      pieces = G.pieces(Pt, V, C).map((pc) => Object.assign(pc, { chosen: pc.edges.map(() => null) }));
      lines.forEach((l) => { if (l.kind === 'kalip') l.kind = 'kalipOld'; });
      L.say('Kalıp çizildi! Şimdi her kenara <b>dikiş payı</b> seç. Kenara dokununca vurgulanır. Kat yerine pay eklenmez.', 'good');
      T.learn('dikisPayi');
      renderPieces(); board.dirty = true; fitPaper();
    };
    const drawPieces = (c) => {
      pieces.forEach((pc) => {
        pc.edges.forEach((e, ei) => {
          const isSel = selEdge && selEdge.pc === pc && selEdge.ei === ei;
          c.strokeStyle = isSel ? '#2b7bd6' : e.kat ? '#7a5c2e' : '#1d1a16'; c.lineWidth = isSel ? 4 : 2; c.setLineDash(e.kat ? [10, 3, 2, 3] : []);
          T.spath(board, c, e.pts); c.stroke(); c.setLineDash([]);
        });
        if (pc.cut) { c.strokeStyle = '#c8343a'; c.lineWidth = 1.5; c.setLineDash([8, 4]); T.spath(board, c, pc.cut, true); c.stroke(); c.setLineDash([]); }
        // düz boy oku
        const g0 = board.toS(pc.grain[0]), g1 = board.toS(pc.grain[1]);
        c.strokeStyle = '#3a2410'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(g0.x, g0.y); c.lineTo(g1.x, g1.y); c.stroke();
        [[g0, g1], [g1, g0]].forEach(([a, b]) => { const d = T.norm(T.sub(a, b)); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x - d.x * 9 + d.y * 5, a.y - d.y * 9 - d.x * 5); c.moveTo(a.x, a.y); c.lineTo(a.x - d.x * 9 - d.y * 5, a.y - d.y * 9 + d.x * 5); c.stroke(); });
        (pc.marks || []).forEach((m) => { c.strokeStyle = '#3a2410'; c.lineWidth = 1.2; if (m.t === 'pens') { T.spath(board, c, m.pts); c.stroke(); } else { const q = board.toS(m.p); c.beginPath(); c.arc(q.x, q.y, 4, 0, 7); c.stroke(); } });
        const sew = pc.edges.flatMap((e) => e.pts); const bb = T.bbox(sew); const q = board.toS(bb.x + bb.w / 2, bb.y + bb.h * 0.55);
        c.fillStyle = 'rgba(58,36,16,0.8)'; c.font = T.font(Math.max(11, Math.min(18, board.view.s * 1.6)), 700, 'Disp'); c.textAlign = 'center';
        c.fillText(pc.ad.toUpperCase(), q.x, q.y); c.font = T.font(11, 500); c.fillText(pc.kat != null ? 'katta kes' : pc.adet + ' adet', q.x, q.y + 15); c.textAlign = 'left';
      });
    };
    const pickEdge = (i) => {
      const p = P(i.x, i.y); let best = null;
      pieces.forEach((pc) => pc.edges.forEach((e, ei) => { const d = T.nearest(p, e.pts).d; if (!best || d < best.d) best = { pc, ei, d }; }));
      if (best && best.d < 3) { selEdge = best; renderPieces(); }
    };
    const renderPieces = () => {
      L.setTask('<div class="step">Son adım</div><h3>Dikiş payları</h3><p>Her kenar için pay seç. Kenara dokununca kalıpta vurgulanır.</p>');
      L.controls.innerHTML = '';
      pieces.forEach((pc) => {
        const box = T.h('div', { class: 'pcbox' }, T.h('div', { class: 'pchead', text: pc.ad }));
        pc.edges.forEach((e, ei) => {
          const sel = selEdge && selEdge.pc === pc && selEdge.ei === ei;
          box.append(T.h('div', { class: 'edgerow' + (sel ? ' on' : ''), onclick: () => { selEdge = { pc, ei }; renderPieces(); board.dirty = true; } },
            T.h('span', { class: 'ename', text: e.ad }),
            T.h('div', { class: 'seg small' }, PAYS.map((v) => T.h('button', { class: pc.chosen[ei] === v ? 'on' : '', text: T.fmt(v).replace(',0', ''), onclick: (ev) => { ev.stopPropagation(); pc.chosen[ei] = v; selEdge = { pc, ei }; renderPieces(); board.dirty = true; } })))));
        });
        L.controls.append(box);
      });
      L.controls.append(T.h('div', { class: 'row' }, T.btn('Payları ekle ve kontrol et', checkPieces, 'primary'), T.btn('Usta defteri', () => { const w = T.wiki('dikisPayi'); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); }, 'ghost')));
      board.dirty = true;
    };
    const checkPieces = () => {
      const missing = pieces.some((pc) => pc.chosen.some((v) => v == null));
      if (missing) { T.toast('Her kenar için pay seç.', 'warn'); return; }
      const errs = []; let tot = 0, ok = 0; let fatal = false;
      pieces.forEach((pc) => pc.edges.forEach((e, ei) => {
        tot++; const ch = pc.chosen[ei]; const d = Math.abs(ch - e.sa);
        if (d < 0.01) ok++; else {
          const serious = (e.kat && ch > 0) || (!e.kat && ch < 0.5) || d >= 1.5;
          if (serious) fatal = true;
          errs.push(`<li><b>${pc.ad} – ${e.ad}</b>: ${T.fmt(ch)} seçtin, doğrusu ${T.fmt(e.sa)} cm.${e.kat ? ' Kat yerine pay eklenmez; kesilmez.' : ''}${e.why ? ' ' + e.why : ''}${serious ? ' <b>Bu hatayla dikilemez, düzelt.</b>' : ' (Bununla devam edilebilir ama sonuçları olacak.)'}</li>`);
        }
      }));
      saScore = (ok / tot) * 100;
      if (fatal) { T.modal({ title: 'Düzeltilmesi gereken paylar', body: `<ul>${errs.join('')}</ul>` }); return; }
      pieces.forEach((pc) => { pc.edges.forEach((e, ei) => { e.saChosen = pc.chosen[ei]; }); pc.cut = T.cutOutline(pc.edges.map((e) => ({ pts: e.pts, sa: e.saChosen }))); });
      board.dirty = true;
      finish(errs);
    };
    const finish = (errs) => {
      const vals = scores.filter((v) => v != null);
      const drawScore = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 100;
      const score = pieces && pieces.length ? drawScore * 0.8 + saScore * 0.2 : drawScore;
      T.recordMastery(autoKey, score);
      T.modal({ title: 'Kalıp hazır · ' + T.grade(score), body: `<p>Çizim doğruluğu: <b>${Math.round(drawScore)}</b> · Dikiş payları: <b>${Math.round(saScore)}</b></p>${errs && errs.length ? `<ul>${errs.join('')}</ul>` : ''}<p class="muted">Kırmızı kesikli çizgi kesim hattı: tebeşirle bunu çizeceksin.</p>`, buttons: [{ label: 'Kumaşa geç', value: true, primary: true }] })
        .then(() => resolve({ P: Pt, V, C, pieces, score }));
    };

    const finishNoPieces = () => { saScore = 100; const vals = scores.filter((v) => v != null); const sc = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 100; T.recordMastery(autoKey, sc); T.toast('Tebeşir çizgileri tamam.', 'good'); setTimeout(() => resolve({ P: Pt, V, C, pieces: null, lines, score: sc }), 400); };

    const begin = () => { renderPanel(); fitPaper(); L.say(cfg.intro || 'Kalemle çiz, parmakla kaydır/yakınlaştır. Ölçü föyün sağda. Her adımı oku, sonra uygula.'); };

    // otomatik mod
    const autoRun = () => {
      const sc = T.autoScore(autoKey); const k = (100 - sc) / 100 * 0.6;
      const id = T.idealDraft(steps, M, pre);
      Object.assign(Pt, id.p); Object.assign(V, id.V); Object.assign(C, id.C);
      Object.keys(Pt).forEach((n) => { if (!(pre.points && pre.points[n])) Pt[n] = P(Pt[n].x + T.rnd(-k, k), Pt[n].y + T.rnd(-k, k)); });
      Object.assign(C, T.idealDraft(steps, M, pre).C);
      if (G.pieces) {
        pieces = G.pieces(Pt, V, C).map((pc) => { pc.edges.forEach((e) => { e.saChosen = e.sa; }); pc.cut = T.cutOutline(pc.edges.map((e) => ({ pts: e.pts, sa: e.sa }))); return pc; });
      }
      T.toast('Kalıp ustalıkla çizildi.', 'good');
      resolve({ P: Pt, V, C, pieces, lines: [{ a: 'c', b: 'd', kind: 'kesim' }], score: sc });
    };

    setTimeout(() => {
      if (T.canAuto(autoKey) && !cfg.lesson) {
        T.choice('Ustalık kısayolu', `<p>Bu kalıbı son üç seferde 80 puanın üstünde çizdin. İstersen hızlıca çizebilirsin (tahmini puan <b>${Math.round(T.autoScore(autoKey))}</b>).</p>`, [{ label: 'Kendim çizeceğim', value: 0 }, { label: 'Hızlı çiz', value: 1, primary: true }]).then((v) => { if (v === 1) autoRun(); else begin(); });
      } else begin();
    }, 40);

  });
})();
