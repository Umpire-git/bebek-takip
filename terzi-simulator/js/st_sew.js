'use strict';
/* DİKİŞ İSTASYONU — pedal, yönlendirme, köşe, geri dikiş, ayarlar, arızalar */
(function () {
  const T = window.T; const P = T.P;

  // -------- dikiş geometrileri (kumaş koordinatı, cm). Yol aşağı doğru ilerler, kenar ekranda sağda kalır --------
  const rect = (x0, y0, x1, y1) => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
  const orient = (path, fabric) => {
    // iç taraf yolun sağında (T.nearest işareti +) olmalı
    const L = T.polyLen(path); const m = T.pointAt(path, L / 2); const n = P(-m.dir.y, m.dir.x);
    return T.inPoly(T.add(m.p, T.mul(n, 1)), fabric) ? path : path.slice().reverse();
  };
  T.buildGeo = (op, job) => {
    const g = op.geo; let fabric, path, pivots = [], extra = {};
    if (g.kind === 'duz') {
      const L = g.L; fabric = rect(-16, -3, 0, L + 3); path = [P(-g.sa, 0), P(-g.sa, L)]; extra.guide = g.sa;
    } else if (g.kind === 'kivirma') {
      const L = g.L + (g.tube ? 2 : 0); fabric = rect(-18, -3, 0, L + 3); path = [P(-g.d, 0), P(-g.d, L)]; extra.fold = true; extra.inner = g.d + 0.25; extra.guide = null; extra.tubeMark = g.tube ? g.L : null;
    } else if (g.kind === 'kare') {
      const W = Math.min(g.W, 40), H = Math.min(g.H, 40), sa = g.sa; const fw = W + 2 * sa, fh = H + 2 * sa;
      fabric = rect(-fw, 0, 0, fh);
      const s0 = fh * 0.35;
      path = [P(-sa, s0), P(-sa, fh - sa), P(-fw + sa, fh - sa), P(-fw + sa, sa), P(-sa, sa), P(-sa, s0 + 1.5)];
      pivots = [1, 2, 3, 4]; extra.guide = sa; extra.note = 'Kırlent ' + T.fmt(W, 0) + '×' + T.fmt(H, 0) + ' (ölçekli)';
    } else if (g.kind === 'pens') {
      const w = g.w / 2, len = g.len; fabric = [P(-14, -3), P(0, -3), P(0, len + 6), P(-14, len + 6)];
      path = [P(-w, 0), P(-w * 0.35, len * 0.7), P(-0.02, len)]; path = T.catmull(path, 8); extra.chalk = true; extra.fold = true; extra.dart = true;
    } else if (g.kind === 'fermuar') {
      const L = g.L; fabric = rect(-14, -3, 0, L + 4); path = [P(g.gizli ? -0.12 : -0.35, 0), P(g.gizli ? -0.12 : -0.35, L)]; extra.zipper = g.gizli ? 'gizli' : 'normal'; extra.stopMark = L;
    } else if (g.kind === 'overlok') {
      const L = g.L + (g.tube ? 2 : 0); fabric = rect(-16, -3, 0, L + 3); path = [P(-0.3, 0), P(-0.3, L)]; extra.overlok = true; extra.tubeMark = g.tube ? g.L : null;
    } else if (g.kind === 'ilik') {
      fabric = rect(-12, -6, 4, 10); path = [P(-0.2, 0), P(-0.2, g.L)]; extra.ilik = g.L; extra.chalk = true;
    } else if (g.kind === 'daralt') {
      const amt = typeof g.amt === 'function' ? g.amt() : g.amt; const L = g.L;
      fabric = rect(-16, -3, 0, L + 6); path = T.cubic(P(-1.5 - amt, 0), P(-1.5 - amt, L * 0.45), P(-1.5, L * 0.6), P(-1.5, L)); extra.chalk = true; extra.guide = 1.5;
    } else if (g.kind === 'egri') {
      path = T.catmull([P(0, 0), P(1.5, 8), P(-3, 16), P(-1, 24), P(3, 30)], 10);
      const edge = T.offsetLine(path, -g.sa); const far = T.offsetLine(path, 14);
      fabric = [P(edge[0].x, -3), ...edge, P(edge[edge.length - 1].x, edge[edge.length - 1].y + 3), P(far[far.length - 1].x, far[far.length - 1].y + 3), ...far.slice().reverse(), P(far[0].x, -3)];
      extra.guide = g.sa; extra.chalk = true;
      return Object.assign({ fabric, path, pivots }, extra);
    } else if (g.kind === 'piece') {
      const pc = job.draft.pieces.find((x) => x.id === g.piece); const e = pc.edges.find((x) => x.ad === g.edge);
      fabric = pc.cut; path = orient(e.pts.slice(), fabric); extra.guide = e.saChosen != null ? e.saChosen : e.sa; extra.chalk = T.level('makine') < 3; extra.pieceName = pc.ad;
    }
    if (g.kind !== 'piece' && g.kind !== 'kare') path = orient(path, fabric);
    return Object.assign({ fabric, path, pivots }, extra);
  };

  const FOOTS = { duz: 'Düz ayak', fermuar: 'Fermuar ayağı', gizliFermuar: 'Gizli fermuar ayağı', ilik: 'İlik ayağı' };
  const STITCH = { duz: 'Düz', zikzak: 'Zikzak', ilik: 'İlik (tek adım)' };

  T.stations.sew = (cfg) => new Promise((resolve) => {
    const op = cfg.op; const job = cfg.job || { kumas: cfg.fabric || 'pamuk' };
    const fab = T.FABRICS[job.kumas] || T.FABRICS.pamuk; const m = T.S.machine;
    const geo = T.buildGeo(op, job);
    const isEdge = op.makine === 'kenar'; const useOv = isEdge && T.S.owned.overlok;
    let machineType = useOv ? 'overlok' : (T.S.owned.sanayi && op.ayar && op.ayar.dikis === 'duz' ? 'sanayi' : 'ev');
    const need = Object.assign({ dikis: 'duz', boy: [2.2, 3], en: [0, 0], ayak: 'duz', gerg: [3.5, 5] }, op.ayar || {});
    if (isEdge && !useOv) Object.assign(need, { dikis: 'zikzak', boy: [1, 2.5], en: [3.5, 6], ayak: 'duz', gerg: [3, 5] });
    if (fab.kalin >= 2.5) need.boy = [Math.max(need.boy[0], 2.8), Math.max(need.boy[1], 3.6)];
    if (fab.kalin <= 0.6 && need.dikis === 'duz') need.boy = [1.6, 2.4];
    if (fab.esnek && need.dikis === 'duz' && !op.ilik) { need.dikis = 'zikzak'; need.en = [0.8, 2]; need.boy = [2, 3]; }
    // Janome 1522 kılavuz aralıkları
    if (need.dikis === 'duz') need.gerg = [2, 6]; else if (isEdge) need.gerg = [1, 4]; else if (need.dikis === 'zikzak') need.gerg = [2, 5];
    if (op.ilik) Object.assign(need, { boy: [0.5, 1], en: [5, 5], gerg: [1, 5], ayak: 'ilik' });
    if (isEdge && !useOv) Object.assign(need, { boy: [1, 2], en: [5, 5] });
    need.basinc = fab.esnek || fab.tuylu ? 1 : 3;
    const PAT2D = { 'B/A': 'duz', C: 'zikzak', D: 'zikzak3', E: 'gizli', G: 'orme', ilik: 'ilik' };

    // ayarlar (oyuncu)
    const set = { pat: 'B/A', dikis: 'duz', boy: 2.5, en: 0, ayak: 'duz', gerg: m.tension || 4, dif: 1, basinc: 3, bhLever: false, button: false };

    const L = T.layout({ title: op.ad, station: 'İstasyon · Dikiş', sub: (op.temsil ? op.temsil + ' ' : '') + '· ' + fab.ad });
    T.mount(L.root);
    const J = T.Janome; const use3d = T.G3 && T.G3.on() && J && J.group;
    const SEW_W = 34; let surf3 = null;
    const board = new T.Board(L.canvasWrap, { panZoom: false, surface: use3d && { center: [0, 0, 0], width: SEW_W, px: 1100, fixedCam: true, rough: 0.9,
      place: (Sf) => { surf3 = Sf; const n = J.needleWorld(); const u = 0.52, v = 0.42; Sf.mesh.position.set(n.x - (u - 0.5) * Sf.W, n.y + 0.08, n.z - (v - 0.5) * Sf.D); } } });
    if (board.s3) { const n = J.needleWorld(); T.G3.view([n.x - 5, n.y + 21, n.z + 27], [n.x + 0.5, n.y + 1, n.z - 3], 900, 40); J.state.foot = 'up'; J.update(); }
    const statusEl = T.h('div', { class: 'sewstatus' }); L.canvasWrap.append(statusEl);
    // overlay kontroller
    const pedal = T.h('div', { class: 'pedal' }, T.h('div', { class: 'pfill' }), T.h('span', { text: 'PEDAL' }));
    const revBtn = T.h('button', { class: 'ovbtn rev', text: 'GERİ' });
    const footBtn = T.h('button', { class: 'ovbtn foot', text: 'AYAK' });
    const needleBtn = T.h('button', { class: 'ovbtn ndl', text: 'İĞNE' });
    const flipBtn = T.h('button', { class: 'ovbtn flip', text: 'ALT TARAF' });
    L.canvasWrap.append(pedal, revBtn, footBtn, needleBtn, flipBtn);

    // durum
    const S = {
      Pn: null, th: 0, foot: 'up', needleDown: false, pedal: 0, rev: false, phase: 0, stitches: [], running: true, halted: null,
      count: 0, pins: [], under: false, knotted: false, testSeam: false, pivotsDone: 0, startedAt: performance.now(), oilLeft: m.faults.includes('yag') ? 8 : 0,
      ilikStep: 0, ilikLog: { 1: 0, 2: 0, 3: 0, 4: 0 }, ilikOrder: [], trimmed: false,
    };
    // başlangıç: yolun başlangıcının ~1 cm gerisi, hafif hatalı yerleşim
    const p0 = geo.path[0], t0 = T.norm(T.sub(geo.path[1], geo.path[0]));
    S.th = Math.PI / 2 - Math.atan2(t0.y, t0.x) + T.rnd(-0.07, 0.07);
    S.Pn = T.add(T.sub(p0, T.mul(t0, 0.8)), P(T.rnd(-0.5, 0.5), T.rnd(-0.3, 0.3)));
    if (op.ilik) { S.th = Math.PI / 2 - Math.atan2(t0.y, t0.x); S.Pn = T.add(p0, P(T.rnd(-0.4, 0.4), T.rnd(-0.6, 0.6))); }
    T._dbg = { S, geo, set };
    const scale = () => (board.s3 ? board.w / SEW_W : Math.min(28, Math.max(14, board.h / 26)));
    const needleS = () => P(board.w * 0.52, board.h * 0.42);
    const toS = (f) => { const d = T.rot(T.sub(f, S.Pn), S.th); const n = needleS(); const k = scale(); return P(n.x + d.x * k, n.y + d.y * k); };
    const fwd = () => T.rot(P(0, 1), -S.th); // kumaşta ilerleme yönü
    const pathLen = T.polyLen(geo.path);

    // ---------- çizim ----------
    board.draw = (c) => {
      const k = scale(); const N = needleS();
      board.bg(c, machineType === 'overlok' ? '#cfd3c9' : '#e2ddd3');
      // iğne plakası
      if (!board.s3 || machineType === 'overlok') {
      c.fillStyle = '#b8bec5'; c.fillRect(N.x - 3 * k, N.y - 2.2 * k, 6.2 * k, 4.4 * k);
      c.fillStyle = '#6d747c'; for (let i = -1; i <= 1; i++) c.fillRect(N.x - 1.2 * k + i * 0.9 * k, N.y + 0.4 * k, 0.35 * k, 1.5 * k);
      // kılavuz çizgileri
      if (machineType !== 'overlok') {
        [0.6, 1, 1.5, 2, 2.5, 3].forEach((d, di) => { const x = N.x + d * k; c.strokeStyle = d === geo.guide ? 'rgba(43,123,214,0.9)' : 'rgba(60,60,60,0.45)'; c.lineWidth = d === geo.guide ? 2 : 1; c.beginPath(); c.moveTo(x, N.y - 2.5 * k); c.lineTo(x, N.y + 3.5 * k); c.stroke(); if (d === 0.6 || d === 2.5) return; c.fillStyle = c.strokeStyle; c.font = T.font(10, 600, 'Mono'); c.fillText(String(d).replace('.', ','), x - 6, N.y + 3.5 * k + 12 + (di % 2) * 11); });
      } else { c.fillStyle = '#7d858c'; c.fillRect(N.x + 0.25 * k, N.y - 1.6 * k, 0.35 * k, 2.2 * k); c.fillStyle = 'rgba(0,0,0,0.6)'; c.font = T.font(10, 600); c.fillText('bıçak', N.x + 0.8 * k, N.y - 1.2 * k); }
      }
      // kumaş
      const poly = geo.fabric.map(toS);
      c.save();
      if (geo.fold || op.geo.kind === 'duz' || op.geo.kind === 'piece') { c.fillStyle = shade(fab.renk, -18); T.path(c, poly.map((p) => P(p.x + 0.12 * k, p.y + 0.1 * k)), true); c.fill(); }
      const o0 = toS(P(0, 0)); c.fillStyle = T.fabricFill(c, job.kumas || 'pamuk', k, o0.x, o0.y, S.th); T.path(c, poly, true); c.fill(); c.clip();
      if (S.oilLeft > 0 && S.stitches.length) { const st = S.stitches[Math.min(2, S.stitches.length - 1)]; const q = toS(st.b); c.fillStyle = 'rgba(120,90,20,0.25)'; c.beginPath(); c.arc(q.x, q.y, 1.4 * k, 0, 7); c.fill(); }
      c.restore();
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; T.path(c, poly, true); c.stroke();
      // fermuar
      if (geo.zipper) { const a = toS(P(0, -3)), b = toS(P(0, geo.stopMark + 4)); const nrm = T.rot(P(1, 0), S.th); c.strokeStyle = '#2a2a2a'; c.lineWidth = 2.2 * k; c.beginPath(); c.moveTo(a.x + nrm.x * 1.3 * k, a.y + nrm.y * 1.3 * k); c.lineTo(b.x + nrm.x * 1.3 * k, b.y + nrm.y * 1.3 * k); c.stroke(); c.strokeStyle = '#999'; c.lineWidth = 0.5 * k; c.setLineDash([2, 2]); c.beginPath(); c.moveTo(a.x + nrm.x * 0.3 * k, a.y + nrm.y * 0.3 * k); c.lineTo(b.x + nrm.x * 0.3 * k, b.y + nrm.y * 0.3 * k); c.stroke(); c.setLineDash([]); }
      // işaretler
      if (geo.fold) { c.strokeStyle = 'rgba(0,0,0,0.3)'; c.setLineDash([6, 4]); const a = toS(P(-(geo.inner || 0), -3)), b = toS(P(-(geo.inner || 0), T.bbox(geo.fabric).y2)); if (geo.inner) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } c.setLineDash([]); }
      if (geo.chalk || geo.dart) { c.strokeStyle = 'rgba(245,250,255,0.9)'; c.lineWidth = 1.6; c.setLineDash([5, 3]); T.path(c, geo.path.map(toS)); c.stroke(); c.setLineDash([]); }
      const mark = (s, label) => { const pp = T.pointAt(geo.path, s); const q = toS(pp.p); const nrm = T.rot(P(1, 0), S.th); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x - nrm.x * 1.2 * k, q.y - nrm.y * 1.2 * k); c.lineTo(q.x + nrm.x * 1.2 * k, q.y + nrm.y * 1.2 * k); c.stroke(); c.fillStyle = '#fff'; c.font = T.font(10, 700); c.fillText(label, q.x + nrm.x * 1.4 * k + 2, q.y + 3); };
      if (geo.stopMark) mark(geo.stopMark, 'fermuar sonu');
      if (geo.tubeMark) mark(0, 'başlangıç');
      if (geo.ilik) { mark(0, 'başla'); mark(geo.ilik, 'bitiş'); }
      // toplu iğneler
      S.pins.forEach((p) => { const q = toS(p); const nrm = T.rot(P(1, 0), S.th); c.strokeStyle = '#d0d4d8'; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x - nrm.x * 2.4 * k, q.y - nrm.y * 2.4 * k); c.lineTo(q.x + nrm.x * 0.8 * k, q.y + nrm.y * 0.8 * k); c.stroke(); c.fillStyle = '#e04b4b'; c.beginPath(); c.arc(q.x - nrm.x * 2.4 * k, q.y - nrm.y * 2.4 * k, 4, 0, 7); c.fill(); });
      // dikişler
      drawStitches(c, k);
      // baskı ayağı
      if (!board.s3 || machineType === 'overlok') {
      c.globalAlpha = S.foot === 'down' ? 0.78 : 0.4;
      c.fillStyle = '#9aa1a8';
      const fw = set.ayak === 'fermuar' || set.ayak === 'gizliFermuar' ? 0.9 : 2.2;
      if (machineType === 'overlok') c.fillRect(N.x - 1.6 * k, N.y - 1.8 * k, 2.2 * k, 3.6 * k);
      else if (set.ayak === 'fermuar') c.fillRect(N.x - 1.1 * k, N.y - 1.8 * k, fw * k, 3.6 * k);
      else if (set.ayak === 'gizliFermuar') { c.fillRect(N.x - 1.1 * k, N.y - 1.8 * k, 2.2 * k, 3.6 * k); c.clearRect(N.x - 0.15 * k, N.y - 1.8 * k, 0.3 * k, 3.6 * k); }
      else { c.fillRect(N.x - 1.1 * k, N.y - 1.8 * k, 0.75 * k, 3.6 * k); c.fillRect(N.x + 0.35 * k, N.y - 1.8 * k, 0.75 * k, 3.6 * k); }
      c.globalAlpha = 1;
      // iğne
      const ny = Math.sin(S.phase * Math.PI * 2); const down = S.needleDown && S.pedal === 0;
      c.strokeStyle = '#4d5359'; c.lineWidth = 3; c.beginPath(); c.moveTo(N.x, N.y - 6 * k); c.lineTo(N.x, N.y - (down ? 0 : 1.2 + ny * 0.8) * k); c.stroke();
      c.fillStyle = down ? '#c8343a' : '#4d5359'; c.beginPath(); c.arc(N.x, N.y, 2.5, 0, 7); c.fill();
      }
      // durum yazısı
      const stTxt = (`${machineType === 'overlok' ? 'Overlok' : machineType === 'sanayi' ? 'Sanayi makinesi' : 'Janome 1522 · ' + set.pat} · ayak ${S.foot === 'down' ? 'inik' : 'KALKIK'} · iğne ${S.needleDown ? 'aşağıda' : 'yukarıda'}${S.under ? ' · ALT TARAF' : ''}${geo.note ? ' · ' + geo.note : ''}`);
      const prog = progress();
      const html = `<span>${stTxt}${m.power === false ? ' · <b>GÜÇ KAPALI</b>' : ''}</span>${S.halted ? '<b class="stop">MAKİNE DURDU</b>' : ''}<i style="width:${Math.round(prog * 100)}%"></i>`;
      if (statusEl._h !== html) { statusEl.innerHTML = html; statusEl._h = html; }
    };
    const shade = (hex, amt) => { const n = parseInt(hex.slice(1), 16); const f = (v) => T.clamp(v + amt, 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
    const threadCol = () => { const n = parseInt(fab.renk.slice(1), 16); const lum = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); return lum > 120 ? '#7a1f2b' : '#f3e7c9'; };
    const drawStitches = (c, k) => {
      const col = threadCol(); const tens = tensionState();
      S.stitches.forEach((s, i) => {
        if (s.skip && !S.under) { /* atlamada üst iplik uzar */ }
        const a = toS(s.a), b = toS(s.b);
        if (machineType === 'overlok' && s.ov) {
          const nrm = T.rot(P(1, 0), S.th); const e = toS(T.add(s.b, P(0.3, 0)));
          c.strokeStyle = m.overlokFault ? 'rgba(120,120,120,0.6)' : col; c.lineWidth = 1.2; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(e.x + nrm.x * 2, e.y + nrm.y * 2); c.stroke();
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); return;
        }
        if (s.zig) { c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); return; }
        const d = T.sub(b, a); const L_ = Math.hypot(d.x, d.y) || 1; const sh = Math.min(2, L_ * 0.12);
        const a2 = P(a.x + d.x / L_ * sh, a.y + d.y / L_ * sh), b2 = P(b.x - d.x / L_ * sh, b.y - d.y / L_ * sh);
        c.strokeStyle = s.rev ? shade(col.startsWith('#') ? col : '#7a1f2b', 25) : col; c.lineWidth = S.under ? 1.6 : 2;
        c.beginPath(); c.moveTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.stroke();
        if (!S.under && tens === 'high') { c.fillStyle = '#ddd'; c.beginPath(); c.arc(b.x, b.y, 1.6, 0, 7); c.fill(); }
        if (S.under && (tens === 'low' || m.bobbinDir === 'ters' || s.loop)) { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.arc((a.x + b.x) / 2 + 3, (a.y + b.y) / 2, 3 + (i % 3), 0, 6); c.stroke(); }
        if (tens === 'high' && i % 2 === 0) { c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1; const nrm = P(-d.y / L_, d.x / L_); c.beginPath(); c.moveTo(b.x - nrm.x * 10, b.y - nrm.y * 10); c.quadraticCurveTo(b.x, b.y, b.x + nrm.x * 10, b.y + nrm.y * 10); c.stroke(); }
      });
      if (S.nest) { const N = needleS(); c.strokeStyle = threadCol(); c.lineWidth = 1; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(N.x + T.rnd(-14, 14), N.y + T.rnd(-10, 14), T.rnd(2, 7), 0, 6); c.stroke(); } }
    };
    const tensionState = () => { const t = set.gerg; const [a, b] = need.gerg; return t > b + 0.4 ? 'high' : t < a - 0.4 ? 'low' : 'ok'; };
    const progress = () => { if (!S.stitches.length) return 0; let mx = 0; S.stitches.forEach((s) => { if (!s.rev) { const r = T.nearest(s.b, geo.path); if (r.d < 1.5) mx = Math.max(mx, r.s); } }); return T.clamp(mx / pathLen, 0, 1); };

    // ---------- pedal ve tuşlar ----------
    const setPedal = (e) => { const r = pedal.getBoundingClientRect(); const v = T.clamp(1 - (e.clientY - r.top) / r.height, 0, 1); S.pedal = v < 0.06 ? 0 : v; pedal.firstChild.style.height = Math.round(S.pedal * 100) + '%'; };
    let pedalId = null;
    pedal.addEventListener('pointerdown', (e) => { e.preventDefault(); pedalId = e.pointerId; pedal.setPointerCapture(e.pointerId); setPedal(e); });
    pedal.addEventListener('pointermove', (e) => { if (e.pointerId === pedalId) setPedal(e); });
    const pedalUp = (e) => { if (e.pointerId === pedalId) { pedalId = null; S.pedal = 0; pedal.firstChild.style.height = '0%'; } };
    pedal.addEventListener('pointerup', pedalUp); pedal.addEventListener('pointercancel', pedalUp);
    const hold = (btn, on, off) => { btn.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); btn.classList.add('on'); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, () => { off(); btn.classList.remove('on'); })); };
    hold(revBtn, () => { S.rev = true; }, () => { S.rev = false; });
    footBtn.addEventListener('click', () => { S.foot = S.foot === 'down' ? 'up' : 'down'; footBtn.classList.toggle('on', S.foot === 'down'); T.beep(260, 0.03, 'square', 0.03); board.dirty = true; });
    needleBtn.addEventListener('click', () => { S.needleDown = !S.needleDown; needleBtn.classList.toggle('on', S.needleDown); T.beep(420, 0.03, 'square', 0.02); board.dirty = true; });
    flipBtn.addEventListener('click', () => { S.under = !S.under; flipBtn.classList.toggle('on', S.under); board.dirty = true; });
    const key = (e, down) => { if (e.code === 'Space') { S.pedal = down ? 0.55 : 0; e.preventDefault(); } if (e.code === 'KeyR') S.rev = down; };
    const kd = (e) => key(e, true), ku = (e) => key(e, false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    T.onUnmount(() => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); });

    // ---------- kumaşı yönlendirme ----------
    let drag = null;
    board.onDown = (i) => {
      // toplu iğne çıkarma
      const hitPin = S.pins.findIndex((p) => T.dist(toS(p), P(i.sx, i.sy)) < 22);
      if (hitPin >= 0) { S.pins.splice(hitPin, 1); T.beep(1400, 0.02, 'triangle', 0.02); return; }
      drag = { sx: i.sx, sy: i.sy, ang: Math.atan2(i.sy - needleS().y, i.sx - needleS().x) };
    };
    board.onMove = (i) => {
      if (!drag || S.halted) return; const dx = i.sx - drag.sx, dy = i.sy - drag.sy; const k = scale();
      if (S.foot === 'down') {
        // yönlendirme: yatay hareket kumaşı iğne etrafında hafifçe döndürür
        const lim = S.needleDown || S.pedal > 0 ? 0.004 : 0.0015;
        S.th += T.clamp(-dx * lim, -0.05, 0.05);
        if (S.pedal > 0.7 && Math.abs(dx) > 25) S.yank = (S.yank || 0) + 1;
      } else if (S.needleDown) {
        const a = Math.atan2(i.sy - needleS().y, i.sx - needleS().x); let d = a - drag.ang; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; S.th += d; drag.ang = a;
      } else {
        S.Pn = T.sub(S.Pn, T.rot(P(dx / k, dy / k), -S.th));
      }
      drag.sx = i.sx; drag.sy = i.sy; board.dirty = true;
    };
    board.onUp = () => { drag = null; };
    board.onTouch = (type, i, touches) => { if (type === 'down' && touches.size === 1 && !drag) { drag = { sx: i.sx, sy: i.sy, ang: Math.atan2(i.sy - needleS().y, i.sx - needleS().x) }; } if (type === 'move' && drag) board.onMove(i); if (type === 'up') drag = null; };

    // ---------- dikiş fiziği ----------
    const maxRate = () => (machineType === 'sanayi' ? 16 : machineType === 'overlok' ? 14 : 10);
    board.animate = true;
    const sync3d = () => {
      if (!board.s3) return; const js = J.state;
      js.wheel = S.pedal > 0 || !S.needleDown ? S.phase * 2 * Math.PI : Math.PI;
      js.foot = S.foot; js.rev = S.rev; js.tension = set.gerg; js.pattern = Math.max(0, J.PATTERNS.indexOf(set.pat)); js.len = set.ss ? 'SS' : set.boy; js.width = set.en; js.bh = set.bhLever;
      J.update(); J.refreshThread(); if (T.Atelier.pedal) T.Atelier.pedal.rotation.x = -0.12 + S.pedal * 0.2;
    };
    board.update = (dt) => {
      sync3d();
      if (S.halted || !S.running) return;
      if (S.pedal > 0 && m.power === false) { S.pedal = 0; pedal.firstChild.style.height = '0%'; L.say('Makine çalışmıyor: <b>güç kapalı</b>. Paneldeki "Gücü aç" düğmesine bas.', 'warn'); return; }
      if (S.pedal <= 0) return;
      if (S.foot === 'up') { if (!S.footWarned) { S.footWarned = true; return halt('ayak'); } return; }
      const rate = Math.pow(S.pedal, 1.4) * maxRate();
      S.phase += rate * dt;
      while (S.phase >= 1) { S.phase -= 1; stitch(rate); if (S.halted) break; }
      if (Math.random() < dt * 6) T.beep(machineType === 'sanayi' ? 140 : 110 + rate * 8, 0.02, 'sawtooth', 0.012);
    };
    const ilikAuto = () => {
      if (!op.ilik) return;
      const L_ = set.button ? geo.ilik : 3.2; S.ilikLen = L_;
      if (!set.bhLever || set.pat !== 'ilik') { S.ilikStep = 1; return; }
      const lg = S.ilikLog;
      if (S.ilikStep === 0) S.ilikStep = 2;
      else if (S.ilikStep === 2 && lg[2] >= 6) S.ilikStep = 1;
      else if (S.ilikStep === 1 && lg[1] * 0.045 >= L_) S.ilikStep = 4;
      else if (S.ilikStep === 4 && lg[4] >= 6) S.ilikStep = 3;
      else if (S.ilikStep === 3 && lg[3] * 0.045 >= L_) { S.ilikStep = 5; S.ilikDone = true; }
      else if (S.ilikStep === 5) { S.ilikOver = (S.ilikOver || 0) + 1; }
    };
    const stitch = (rate) => {
      ilikAuto();
      const len = (op.ilik ? (S.ilikStep === 2 || S.ilikStep === 4 ? 0 : 0.045) : (machineType === 'overlok' ? 0.3 : set.boy / 10)) * (fab.esnek && machineType !== 'overlok' ? 1 : 1);
      const f = fwd(); const a = S.Pn; let rev = S.rev && machineType !== 'overlok' && !op.ilik;
      let b = op.ilik && (S.ilikStep === 3 || S.ilikStep === 5) ? T.sub(a, T.mul(f, S.ilikStep === 5 ? 0 : 0.045)) : rev ? T.sub(a, T.mul(f, len)) : T.add(a, T.mul(f, len));
      // kayma
      const slip = fab.kayma * (S.pins.length ? 0.35 : 1) * (0.5 + rate / maxRate());
      S.th += T.rnd(-1, 1) * 0.006 * slip;
      S.count++;
      // arızalar
      const fl = m.faults;
      if (fl.includes('debriyaj')) return halt('debriyaj');
      if (fl.includes('kutu')) return halt('kutu');
      if (fl.includes('ipOnde') && S.count === 2) return halt('ipOnde');
      if (fl.includes('vida') && S.count > 10 + Math.random() * 12) return halt('vida');
      if (fl.includes('mekik') && S.count > 5 + Math.random() * 8) return halt('mekik');
      if (fl.includes('disk') && S.count > 4 + Math.random() * 5) return halt('disk');
      if (fl.includes('kol') && S.count > 1) return halt('kol');
      if (fl.includes('kolAlt') && S.count === 1 && Math.random() < 0.5) return halt('kol');
      if (m.overfill && S.count > 18) return halt('masura');
      if (fl.includes('kilavuz') && Math.random() < 0.004) return halt('kopma');
      if (m.bobbin <= 0) return halt('bitti');
      const nd = T.NEEDLES[m.needle] || T.NEEDLES.u80;
      if (fab.kalin >= 2.5 && nd.kalin < 100 && rate > maxRate() * 0.45 && Math.random() < 0.02) return halt('igne');
      if ((S.yank || 0) > 6 && Math.random() < 0.08) return halt('igneCek');
      const pinHit = S.pins.findIndex((p) => T.dist(p, b) < 0.3);
      if (pinHit >= 0) { S.pins.splice(pinHit, 1); if (Math.random() < 0.45) return halt('pin'); T.toast('İğne toplu iğneye sürttü!', 'warn'); }
      let skip = 0;
      if (m.needleOrient === 'hata') skip += 0.25;
      if (fab.esnek && !nd.top) skip += 0.2;
      if (m.needleWear > 80) skip += 0.08;
      if (m.lint > 50) skip += 0.05;
      if (set.basinc !== need.basinc && machineType === 'ev') { S.th += T.rnd(-1, 1) * 0.004; }
      const isSkip = Math.random() < skip;
      // dikiş tipi
      const zig = !op.ilik && (set.dikis === 'zikzak' || set.dikis === 'zikzak3' || set.dikis === 'orme') && machineType === 'ev';
      if (zig || op.ilik) {
        const w = op.ilik ? (S.ilikStep === 2 || S.ilikStep === 4 || S.ilikStep === 5 ? 0.45 : 0.2) : set.en / 10;
        const side = T.rot(P(1, 0), -S.th); const off = (S.count % 2 ? 1 : -1) * w / 2;
        const lateral = op.ilik ? (S.ilikStep === 1 ? -0.12 : S.ilikStep === 3 ? 0.12 : 0) : 0;
        const pa = T.add(a, T.mul(side, lateral)); const pb = T.add(T.add(b, T.mul(side, off + lateral)), P(0, 0));
        S.stitches.push({ a: S.lastZ || pa, b: pb, zig: true, rev, skip: isSkip, mid: b, step: S.ilikStep });
        S.lastZ = pb;
      } else S.stitches.push({ a, b, rev, skip: isSkip, ov: machineType === 'overlok', loop: fl.includes('yay') && Math.random() < 0.3 });
      if (op.ilik && S.ilikStep >= 1 && S.ilikStep <= 4) S.ilikLog[S.ilikStep]++;
      S.Pn = b;
      if (S.oilLeft > 0) S.oilLeft--;
      // tüketim
      m.bobbin = Math.max(0, m.bobbin - len * 0.0009 * 3); m.needleWear += len / 100; m.lint += len * 0.01; T.S.stats.stitches++; T.S.stats.cm += len;
      board.dirty = true;
    };

    // ---------- arızalar ve teşhis ----------
    const FAULTS = {
      debriyaj: { t: 'Volan dönüyor ama iğne hareket etmiyor', s: 'Motor çalışıyor, iğne yerinde duruyor.', opts: ['Masura sarma mili sağda kalmış (debriyaj ayrık)', 'Güç kapalı', 'İğne kırık', 'Baskı ayağı kalkık'], c: 0, fix: [], clear: 'debriyaj' },
      kutu: { t: 'Makine kilitlendi!', s: 'Çağanoz bölgesinden sert bir takırtı geldi, volan dönmüyor.', opts: ['Masura mekiğinin boynuzu yuvasına oturmamış', 'Üst gerginlik fazla', 'Dikiş boyu kısa', 'Kumaş kalın'], c: 0, fix: ['masura', 'alt'] },
      ipOnde: { t: 'Üst iplik başlarken koptu', s: 'Dikişe başlar başlamaz üst iplik koptu.', opts: ['İplikler başlarken ayağın altından arkaya alınmamış', 'Masura dolu', 'Ayak basıncı 3', 'Desen yanlış'], c: 0, fix: ['iplik', 'alt'], clear: 'ipOnde' },
      vida: { t: 'İğne düştü ve kırıldı!', s: 'Birkaç ilmekten sonra iğne kelepçeden kaydı.', opts: ['İğne kelepçe vidası gevşek', 'Üst gerginlik çok sıkı', 'Kumaş ince', 'Dikiş boyu uzun'], c: 0, fix: ['igne', 'iplik', 'alt'] },
      mekik: { t: 'Gürültülü çalışma, sonra sıkışma', s: 'Makine tıkırdadı ve kilitlendi.', opts: ['Çağanoz yanlış takılmış', 'İğne kalın', 'İplik ince', 'Ayak basıncı düşük'], c: 0, fix: ['bakim', 'masura', 'alt'] },
      ayak: { t: 'Ayak kalkıkken pedala bastın!', s: 'İğne inip kalktı ama kumaş ilerlemedi; altta iplik birikti. Baskı ayağı kalkıkken üst iplik gerginliği de devre dışıdır.', opts: null, fix: [] },
      disk: { t: 'Kumaşın altında iplik yumağı (kuş yuvası)!', s: 'Makine kilitlendi. Kumaşın altına bak.', opts: ['Üst iplik gerginlik disklerine oturmamış', 'Alt iplik bitti', 'İğne kör olmuş', 'Dikiş boyu çok kısa'], c: 0, fix: ['iplik', 'alt'], wiki: 'kusYuvasi' },
      kol: { t: 'Üst iplik iğneden çıktı!', s: 'İlk birkaç ilmekte iplik iğne deliğinden kaçtı.', opts: ['Masura ters takılmış', 'İplik kolundan geçmemiş ya da kol en üstte değilken geçirilmiş', 'Gerginlik çok yüksek', 'Kumaş kaygan'], c: 1, fix: ['iplik', 'alt'], wiki: 'ipGecir' },
      masura: { t: 'Masura yuvasında sıkışma!', s: 'Makine ağırlaştı ve durdu. Çağanoz bölgesinden takırtı geliyor.', opts: ['Masura fazla doldurulmuş', 'Üst iplik yanlış', 'İğne ters', 'Ayak basıncı düşük'], c: 0, fix: ['masura', 'alt'], wiki: 'masura' },
      kopma: { t: 'Üst iplik koptu!', s: 'İplik bir yerde sürtünüp koptu.', opts: ['Bir kılavuzdan geçmemiş, iplik sürtünüyor', 'Masura boş', 'Dikiş uzun', 'Ayak inik'], c: 0, fix: ['iplik', 'alt'] },
      bitti: { t: 'Alt iplik bitti.', s: 'Masura boşaldı; dikiş tek iplik kaldı.', opts: null, fix: ['masura', 'alt'] },
      igne: { t: 'İğne kırıldı!', s: 'Kalın kumaşta ince iğneyle hızlı diktin.', opts: ['Kumaşa göre ince iğne', 'İplik kalın', 'Gerginlik düşük', 'Masura ters'], c: 0, fix: ['igne', 'iplik', 'alt'] },
      igneCek: { t: 'İğne kırıldı!', s: 'Dikerken kumaşı sertçe çektin; iğne bükülüp plakaya çarptı.', opts: null, fix: ['igne', 'iplik', 'alt'] },
      pin: { t: 'İğne toplu iğneye çarpıp kırıldı!', s: 'Toplu iğneleri ayağa gelmeden çıkarmalısın.', opts: null, fix: ['igne', 'iplik', 'alt'] },
    };
    const halt = (code) => {
      S.halted = code; S.pedal = 0; pedal.firstChild.style.height = '0%';
      if (code === 'disk' || code === 'ayak') S.nest = true;
      T.beep(90, 0.3, 'sawtooth', 0.05); board.dirty = true;
      const F = FAULTS[code];
      const after = () => {
        if (code === 'igne' || code === 'igneCek' || code === 'pin') { m.needle = null; }
        if (F.fix.includes('iplik')) m.threaded = false;
        if (F.fix.includes('alt')) m.bobbinUp = false;
        if (code === 'masura') { m.bobbin = 0; m.overfill = false; m.bobbinIn = false; }
        if (code === 'bitti') { m.bobbinIn = false; }
        if (F.clear) m.faults = m.faults.filter((x) => x !== F.clear);
        T.save();
        resolve({ redo: true, fix: F.fix, fault: code });
      };
      setTimeout(() => {
        if (!F.opts) { T.modal({ title: F.t, body: `<p>${F.s}</p><p>Sorunu giderip bu dikişe baştan başlayacaksın. (Hatalı dikiş söküldü.)</p>`, buttons: [{ label: F.fix.length ? 'Makineye git' : 'Temizle ve baştan dik', value: 1, primary: true }] }).then(after); return; }
        S.under = true; flipBtn.classList.add('on'); board.dirty = true;
        T.modal({ title: F.t, body: `<p>${F.s}</p><p><b>Teşhis:</b> En olası sebep ne?</p>`, buttons: F.opts.map((o, i) => ({ label: o, value: i })) }).then((v) => {
          const ok = v === F.c;
          if (ok) T.gainXP('makine', 70);
          const w = F.wiki ? T.wiki(F.wiki) : null; if (F.wiki) T.learn(F.wiki);
          T.modal({ title: ok ? 'Doğru teşhis!' : 'Yanlış teşhis', body: `<p>${ok ? '' : 'Asıl sebep: <b>' + F.opts[F.c] + '</b>. '}${w ? w.m : ''}</p>`, buttons: [{ label: 'Makineye git', value: 1, primary: true }] }).then(after);
        });
      }, 350);
    };

    // ---------- değerlendirme ----------
    const evaluate = () => {
      const fw = S.stitches.filter((s) => !s.rev);
      const pts = S.stitches.map((s) => s.zig ? s.mid : s.b);
      // kapsama
      const samples = T.resample(geo.path, 0.5); let cov = 0;
      samples.forEach((p) => { if (pts.some((q) => T.dist(p, q) < (op.ilik ? 0.4 : 0.45))) cov++; });
      cov /= samples.length;
      // doğruluk
      let sum = 0, sgn = 0, n = 0, off = 0;
      fw.forEach((s) => { const p = s.zig ? s.mid : s.b; const r = T.nearest(p, geo.path); if (r.s > 0.2 && r.s < pathLen - 0.1) { if (r.d > 2.5) { off++; return; } sum += r.d; sgn += r.signed; n++; } });
      const mean = n ? sum / n : 2; const signed = n ? sgn / n : 0;
      const notes = []; let pen = 0;
      // geri dikiş
      const startRev = S.stitches.filter((s) => s.rev && T.nearest(s.b, geo.path).s < 2.2).length;
      const endRev = S.stitches.filter((s) => s.rev && T.nearest(s.b, geo.path).s > pathLen - 2.2).length;
      if ((op.geri === 'iki' || op.geri === 'bas') && startRev < 2) { pen += 12; notes.push('Başta geri dikiş yok: dikiş sökülebilir.'); }
      if (op.geri === 'iki' && endRev < 2 && !op.dugum) { pen += 12; notes.push('Sonda geri dikiş yok.'); }
      if (op.dugum) { if (endRev > 0) { pen += 15; notes.push('Pens ucunda geri dikiş yaptın: uçta sert kabarcık olur. Uçta düğüm atılır.'); } if (!S.knotted) { pen += 12; notes.push('Pens ucunda ipliği düğümlemedin.'); } }
      if (geo.stopMark) { const last = Math.max(0, ...fw.map((s) => T.nearest(s.b, geo.path).s)); if (Math.abs(last - geo.stopMark) > 0.5) { pen += 15; notes.push(`Fermuar sonu çıtında durmadın (${T.fmt(last - geo.stopMark)} cm sapma).`); } }
      if (geo.tubeMark) { const over = fw.filter((s) => { const r = T.nearest(s.b, geo.path); return r.s > geo.tubeMark + 0.8; }).length; if (over < 3) { pen += 12; notes.push('Çemberi kapatmadın: sonda başlangıcın üstüne 1-2 cm bindirmeliydin.'); } }
      // köşeler
      geo.pivots.forEach((pi) => { const cp = geo.path[pi]; const d = Math.min(...pts.map((q) => T.dist(q, cp))); if (d > 0.35) { pen += 6; notes.push(`Bir köşe ${d > 0.8 ? 'yuvarlandı' : 'tam dönülmedi'} (${T.fmt(d)} cm). İğne aşağı → ayak yukarı → çevir.`); } });
      // ayarlar
      const setNotes = [];
      if (machineType === 'ev') {
        if (set.basinc !== need.basinc) { pen += 6; setNotes.push(`Ayak basıncı ${need.basinc} olmalıydı (kılavuz: normal 3; kadife ve çok esneyen örmede 1). Kumaş kaydı.`); }
        if (m.faults.includes('masuraGerginlik')) { pen += 12; setNotes.push('Alt tarafta gevşek ilmekler: alt iplik masura mekiğinin yarığından ve gerginlik yayının altından geçmemiş.'); }
        if (m.faults.includes('kuyruk')) { pen += 4; setNotes.push('Masuranın başındaki iplik ucu kesilmemiş; uç dikişe karıştı.'); m.faults = m.faults.filter((x) => x !== 'kuyruk'); }
        if (S.bentRisk) { pen += 6; setNotes.push('Desen/en düğmesini iğne kumaştayken çevirdin: kılavuz uyarır, iğne eğilebilir.'); }
      }
      if (!op.ilik && machineType === 'ev') {
        if (set.dikis !== need.dikis) { pen += 15; setNotes.push(`Dikiş tipi ${STITCH[need.dikis]} olmalıydı${fab.esnek && need.dikis === 'zikzak' ? ' (örme kumaş esnemeli)' : ''}.`); }
        if (!set.ss && (set.boy < need.boy[0] - 0.05 || set.boy > need.boy[1] + 0.05)) { pen += 8; setNotes.push(`Dikiş boyu ${T.fmt(need.boy[0])}–${T.fmt(need.boy[1])} mm arası olmalıydı (sen ${T.fmt(set.boy)}).`); }
        if (need.dikis === 'zikzak' && (set.en < need.en[0] - 0.05 || set.en > need.en[1] + 0.05)) { pen += 6; setNotes.push(`Zikzak eni ${T.fmt(need.en[0])}–${T.fmt(need.en[1])} mm olmalıydı.`); }
      }
      if (machineType !== 'overlok') {
        const ts = tensionState(); if (ts !== 'ok') { pen += 12; setNotes.push(ts === 'high' ? 'Üst gerginlik fazla: kumaş büzüldü, alt iplik üste çıktı.' : 'Üst gerginlik düşük: alt tarafta ilmekler var.'); }
        if (need.ayak !== 'duz' && set.ayak !== need.ayak) { const z = need.ayak === 'gizliFermuar' && set.ayak === 'fermuar'; pen += z ? 10 : 18; setNotes.push(z ? 'Gizli fermuar normal fermuar ayağıyla dikildi: fermuar biraz görünecek. (Gizli fermuar ayağı dükkânda.)' : `${FOOTS[need.ayak]} kullanmalıydın; ayak dişlere çarptı, dişe yaklaşamadın.`); }
        if (need.ayak === 'duz' && set.ayak !== 'duz' && !op.ilik) { pen += 5; setNotes.push('Bu dikiş için düz ayak daha uygun.'); }
      } else {
        if (fab.esnek && set.dif < 1.3) { pen += 8; setNotes.push('Örme kumaşta diferansiyel 1,5 olmalı: kenar dalgalandı.'); }
        if (m.overlokFault) { pen += 35; setNotes.push('Overlok ilmekleri tutmuyor: lüper iplikleri yanlış sırayla geçirilmiş!'); m.overlokThreaded = false; }
      }
      if (m.bobbinDir === 'ters') { pen += 10; setNotes.push('Alt tarafta gevşek ilmekler: masura ters yerleştirilmiş olabilir.'); }
      const skips = S.stitches.filter((s) => s.skip).length / Math.max(1, S.stitches.length);
      if (skips > 0.05) { pen += skips * 60; setNotes.push(`Dikiş atlamış (%${Math.round(skips * 100)}).`); }
      if (S.oilLeft < 8 && m.faults.includes('yag')) { pen += 15; notes.push('Kumaşa yağ lekesi bulaştı! Bakımdan sonra hurda kumaşta deneme dikişi yapmalıydın.'); m.faults = m.faults.filter((x) => x !== 'yag'); }
      if (off > 3) { pen += 5; notes.push('Kumaştan çıkıp boşa dikiş yaptın.'); }
      if (S.pins.length) notes.push('Toplu iğneleri çıkarmayı unutma!');
      // ilik
      if (op.ilik) {
        const lg = S.ilikLog; const target = geo.ilik;
        if (set.pat !== 'ilik') { pen += 30; notes.push('Desen düğmesi ilik (▯) konumunda değildi.'); }
        if (set.ayak !== 'ilik') { pen += 20; notes.push('Otomatik ilik ayağı (R) takılmalıydı.'); }
        if (!set.bhLever) { pen += 35; notes.push('İlik kolunu sonuna kadar aşağı çekmedin: makine sadece tek sıra dikti.'); }
        if (!set.button) { pen += 15; notes.push(`Düğmeyi ayağın arkasındaki tutucuya koymadın: ilik boyu düğmeye göre ayarlanmadı (${T.fmt(S.ilikLen || 3.2)} cm oldu, ${T.fmt(target)} cm olmalıydı).`); }
        if (!S.ilikDone) { pen += 25; notes.push('İlik tamamlanmadı: ön punteriz → sol sıra → arka punteriz → sağ sıra.'); }
        if ((S.ilikOver || 0) > 6) { pen += 8; notes.push('Bitiş noktasında durmadın; punteriz üst üste bindi.'); }
        cov = 1; sum = 0;
      }
      let base = op.ilik ? 100 : T.scoreErr(mean, 0.12, 0.65);
      if (op.ilik && (set.boy < 0.5 || set.boy > 1.05)) { pen += 8; notes.push('İlik sıklığı için dikiş boyu 0,5–1 olmalı.'); }
      const covF = cov >= 0.97 ? 1 : cov;
      let score = T.clamp(base * covF - pen + (machineType === 'sanayi' ? 8 : 0), 0, 100);
      return { score, mean, signed, cov, notes: notes.concat(setNotes), skips };
    };

    const finish = (force) => {
      if (S.halted) return;
      const r = evaluate();
      if (r.cov < 0.85 && !force) { T.choice('Dikiş bitmedi', `<p>Dikiş çizgisinin %${Math.round(r.cov * 100)}\'i dikildi.</p>`, [{ label: 'Devam et', value: 0, primary: true }, { label: 'Yine de bitir', value: 1 }]).then((v) => { if (v === 1) finish(true); }); return; }
      if (!op.ilik) T.S.machine.tension = set.gerg;
      T.recordMastery('dikis-' + op.geo.kind, r.score); T.gainXP('makine', r.score); T.save();
      const msg = op.ilik ? '' : `<p>Ortalama sapma <b>${T.fmt(r.mean, 2)} cm</b>${Math.abs(r.signed) > 0.08 ? ` (dikiş ${r.signed > 0 ? 'içeri, pay fazla alındı' : 'kenara kaydı, pay az alındı'})` : ''} · Kapsama %${Math.round(r.cov * 100)}</p>`;
      T.modal({ title: op.ad + ' · ' + T.grade(r.score), body: `${msg}${r.notes.length ? '<ul>' + r.notes.map((x) => `<li>${x}</li>`).join('') + '</ul>' : '<p>Temiz bir dikiş.</p>'}`, buttons: [{ label: 'Devam', value: true, primary: true }] })
        .then(() => resolve({ score: r.score, signed: r.signed, mean: r.mean, notes: r.notes }));
    };

    // ---------- panel ----------
    const renderPanel = () => {
      L.setTask(`<p>${op.ders || ''}</p><p class="how"><b>Sol el:</b> pedal (yukarı kaydır = hız), GERİ tuşu, AYAK, İĞNE. <b>Kalem:</b> kumaşa dokunup yatay sürükle = kumaşı yönlendir. Ayak kalkık + iğne aşağı: kumaşı iğne etrafında çevir. Ayak kalkık + iğne yukarı: kumaşı kaydırıp yerleştir.${geo.guide ? ` Kumaş kenarını <b>${T.fmt(geo.guide)} cm</b> kılavuzunda tut.` : ''}</p>`);
      L.controls.innerHTML = '';
      const mach = [{ v: 'ev', l: 'Ev makinesi' }]; if (T.S.owned.sanayi && need.dikis === 'duz' && !isEdge) mach.push({ v: 'sanayi', l: 'Sanayi' }); if (useOv) mach.splice(0, 1, { v: 'overlok', l: 'Overlok' });
      if (mach.length > 1) L.controls.append(T.h('div', { class: 'lbl', text: 'Makine' }), T.seg(mach, machineType, (v) => { machineType = v; renderPanel(); board.dirty = true; }));
      if (machineType === 'ev') {
        const warnNeedle = () => { if (S.needleDown || (S.phase > 0.2 && S.phase < 0.8)) { S.bentRisk = true; T.toast('Dikkat: düğmeyi iğne yukarıdayken çevir!', 'warn'); } };
        const pats = [{ v: 'B/A', l: 'B/A düz' }, { v: 'C', l: 'C zikzak' }, { v: 'D', l: 'D üçlü' }, { v: 'G', l: 'G örme' }, { v: 'ilik', l: '▯ ilik' }];
        L.controls.append(T.h('div', { class: 'lbl', text: 'Desen seçme düğmesi' }), T.seg(pats, set.pat, (v) => { warnNeedle(); set.pat = v; set.dikis = PAT2D[v] || 'duz'; renderPanel(); }));
        L.controls.append(T.h('div', { class: 'muted', text: J ? J.PATTERN_INFO[set.pat] || '' : '' }));
        L.controls.append(T.slider('Dikiş boyu düğmesi', 0, 4, 0.25, set.boy, (v) => { set.boy = v; set.ss = false; }, (v) => T.fmt(v, 2)));
        const ssCb = T.h('input', { type: 'checkbox', id: 'sew-ss' }); ssCb.checked = !!set.ss; ssCb.addEventListener('change', () => { set.ss = ssCb.checked; });
        L.controls.append(T.h('label', { class: 'check' }, ssCb, T.h('span', { text: 'S.S. (streç dikiş konumu)' })));
        L.controls.append(T.slider('Dikiş eni düğmesi', 0, 5, 0.5, set.en, (v) => { warnNeedle(); set.en = v; }, (v) => T.fmt(v)));
        L.controls.append(T.h('div', { class: 'lbl', text: 'Ayak basınç düğmesi (sol yan)' }), T.seg([1, 2, 3].map((n) => ({ v: n, l: String(n) })), set.basinc, (v) => { set.basinc = v; }));
      }
      if (machineType !== 'overlok') {
        L.controls.append(T.slider('Üst gerginlik', 0, 9, 0.5, set.gerg, (v) => { set.gerg = v; board.dirty = true; }, (v) => T.fmt(v)));
        const feet = [{ v: 'duz', l: 'A zikzak' }, { v: 'fermuar', l: 'E fermuar' }, { v: 'ilik', l: 'R ilik' }]; if (T.S.owned.gizliAyak) feet.push({ v: 'gizliFermuar', l: 'Gizli fermuar' });
        L.controls.append(T.h('div', { class: 'lbl', text: 'Baskı ayağı' }), T.seg(feet, set.ayak, (v) => { if (S.foot === 'down') { T.toast('Ayak değiştirmek için önce ayağı kaldır.', 'warn'); renderPanel(); return; } set.ayak = v; board.dirty = true; }));
      } else L.controls.append(T.slider('Diferansiyel', 0.7, 2, 0.1, set.dif, (v) => { set.dif = v; }, (v) => T.fmt(v)));
      if (op.ilik) {
        L.controls.append(T.h('div', { class: 'lbl', text: 'Tek adımlı ilik' }), T.h('div', { class: 'row' },
          T.btn(set.button ? '✓ Düğme tutucuda' : 'Düğmeyi ayağın tutucusuna koy', () => { if (set.ayak !== 'ilik') { T.toast('Önce R ilik ayağını tak.', 'warn'); return; } set.button = true; renderPanel(); }, 'ghost'),
          T.btn(set.bhLever ? '✓ İlik kolu aşağıda' : 'İlik kolunu aşağı çek', () => { set.bhLever = true; renderPanel(); }, 'ghost')));
      }
      if (m.power === false) L.controls.append(T.btn('Gücü aç', () => { m.power = true; T.save(); renderPanel(); }, 'primary'));
      const row = T.h('div', { class: 'row' });
      if (!op.ilik && !S.stitches.length) row.append(T.btn(S.pins.length ? 'İğneler takılı' : 'Toplu iğne tak', () => { if (S.pins.length) return; for (let s = 6; s < pathLen - 2; s += 7) S.pins.push(T.pointAt(geo.path, s).p); renderPanel(); board.dirty = true; L.say('İğneler takıldı. Ayağa yaklaşınca dokunarak çıkar! İğneye dikersen iğne kırılabilir.'); }, 'ghost'));
      if (m.faults.includes('yag') && !S.testSeam && !S.stitches.length) row.append(T.btn('Hurdada deneme dikişi', () => { S.testSeam = true; m.faults = m.faults.filter((x) => x !== 'yag'); S.oilLeft = 0; T.toast('Fazla yağ hurdaya çekildi.', 'good'); renderPanel(); }, 'ghost'));
      if (op.dugum) row.append(T.btn(S.knotted ? '✓ Düğüm atıldı' : 'Uçta düğüm at', () => { S.knotted = true; renderPanel(); }, 'ghost'));
      row.append(T.btn('Bitir · ipliği kes', () => finish(false), 'primary'));
      L.controls.append(row);
      if (op.wiki) L.controls.append(T.btn('Usta defteri', () => { const w = T.wiki(op.wiki); T.learn(op.wiki); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); }, 'ghost'));
    };
    setTimeout(() => {
      renderPanel(); board.dirty = true;
      L.say(useOv ? 'Overlokta geri dikiş yok: kenarı bıçağın önünde düz tut, sonda zincirle kumaştan çık.' : 'Önce ayarları yap. Kumaşı yerleştir (ayak kalkık), sonra <b>AYAK</b> ile indir ve pedala bas. Başta 3-4 ilmek ileri, GERİ basılı 3-4 ilmek, sonra devam.');
      if (T.canAuto('dikis-' + op.geo.kind) && !cfg.lesson) T.choice('Ustalık kısayolu', `<p>Bu tür dikişte ustalaştın. Hızlı dikmek ister misin? (Tahmini puan ${Math.round(T.autoScore('dikis-' + op.geo.kind))})</p>`, [{ label: 'Kendim dikeyim', value: 0 }, { label: 'Hızlı dik', value: 1, primary: true }]).then((v) => { if (v === 1) { const issues = m.faults.filter((x) => ['disk', 'kol', 'kolAlt'].includes(x)); if (issues.length) { T.toast('Makinede sorun var; hızlı dikiş olmaz!', 'warn'); return; } resolve({ score: T.autoScore('dikis-' + op.geo.kind), signed: 0, mean: 0.15, auto: true }); } });
    }, 40);
  });
})();
