'use strict';
/* ÖLÇÜ İSTASYONU — müşteriden ölçü alma */
(function () {
  const T = window.T; const P = T.P;

  T.stations = T.stations || {};
  T.stations.measure = (cfg) => new Promise((resolve) => {
    // cfg: { body: B (T.makeBody), keys: [...], job, obs: bool, lesson }
    const B = cfg.body; const job = cfg.job || {};
    const L = T.layout({ title: 'Ölçü alma', station: 'İstasyon 1 · Ölçü', sub: cfg.sub || (job.musteri ? job.musteri.ad : '') });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: true, minS: 2, maxS: 40 });
    const isObj = cfg.keys.some((k) => T.MEAS[k].view === 'obj');
    const isPaca = cfg.keys.includes('pacaIsaret');
    let view = isObj ? 'obj' : 'front';
    const rec = {}; const notes = {}; let idx = 0; let tieH = null;
    let cur = null; // aktif ölçüm durumu
    const W = (x, h) => P(x, -h);
    const pacaHem = isPaca ? -T.rnd(3, 7) : 0;
    const pacaReq = isPaca && job.paca ? T.PACA_REQ.find((r) => r.ad === job.paca.ad) : null;
    const pacaTarget = isPaca ? (pacaReq ? pacaReq.h(B) : 5) : 0;
    const objW = cfg.obj ? cfg.obj.w : 45, objH = cfg.obj ? cfg.obj.h : 45;

    // ---- 3D müşteri ----
    const use3d = T.G3 && T.G3.on() && T.Body3D && !isObj;
    let body3 = null, deco3 = null, az = 0;
    if (use3d) {
      const G = T.G3, A = T.Atelier; G.attach(L.canvasWrap);
      board.cv.style.pointerEvents = 'none';
      body3 = (T.MH && T.MH.ready && T.MH.build(B, { female: !(job.musteri && job.musteri.female === false), outfit: isPaca ? 'jeans' : 'sport', mannequin: true })) || T.Body3D.build(B, { pants: isPaca }); B._sec = body3.userData.section || null; B._rad = body3.userData.radius || null; G.onCleanup(() => { B._sec = null; B._rad = null; }); body3.position.set(A.FIT.x, 8, A.FIT.z); G.scene.add(body3);
      deco3 = new THREE.Group(); body3.add(deco3);
      G.onCleanup(() => { G.scene.remove(body3); });
    }
    const cam3 = (v, ms = 800) => {
      const G = T.G3, A = T.Atelier; const cy = 8 + B.s.boy * 0.52; const d = 250;
      az = v === 'back' ? Math.PI : v === 'side' ? Math.PI / 2 : 0;
      G.view([A.FIT.x + Math.sin(az) * d, cy + 12, A.FIT.z + Math.cos(az) * d], [A.FIT.x, cy, A.FIT.z], ms, 38);
    };
    const fitView = () => {
      if (use3d) { cam3(view); return; }
      if (view === 'obj') board.fit({ x: -objW / 2 - 12, y: -objH - 16, w: objW + 24, h: objH + 30 }, 20);
      else board.fit({ x: -55, y: -B.s.boy - 6, w: 110, h: B.s.boy + 12 }, 16);
    };
    board.onResize = fitView;

    const task = () => cfg.keys[idx];
    const def = () => T.MEAS[task()];

    // ---- gerçek değerler ----
    const truth = (k) => {
      const d = T.MEAS[k];
      if (d.tip === 'circ') return d.neck ? B.s.boyun : B.circ(d.h(B));
      if (d.tip === 'len') return T.dist(d.a(B, job), d.b(B, job));
      if (d.tip === 'width') return d.w(B);
      if (d.tip === 'tie') return B.waistH;
      if (d.tip === 'level') return pacaTarget - pacaHem;
      if (d.tip === 'objW') return objW;
      if (d.tip === 'objH') return objH;
      return 0;
    };

    // ---- okuma ----
    const reading = () => {
      if (!cur) return null; const d = def();
      if (d.tip === 'circ' && cur.h != null) {
        const base = d.neck ? B.neckCirc(cur.h) : B.circ(cur.h);
        return base + (0.5 - cur.t) * 5.5;
      }
      if ((d.tip === 'len' || d.tip === 'width' || d.tip === 'objW' || d.tip === 'objH') && cur.a && cur.b) return T.dist(cur.a, cur.b);
      if (d.tip === 'level' && cur.h != null) return cur.h - pacaHem;
      return null;
    };

    // ---- çizim ----
    const skin = '#dcc3a6', skinLine = '#7d6148', suit = '#5f6b7a';
    const drawFront = (c, back) => {
      const s = board.view.s; const toS = (x, h) => board.toS(W(x, h));
      c.lineJoin = 'round'; c.lineCap = 'round';
      // kollar
      const arm = (sg) => {
        const sh = toS(sg * (B.shTip.x - 1.5), B.shTip.y - 2);
        const el = toS(sg * (B.halfW(B.waistH) + 7), B.waistH + 2);
        const wr = toS(sg * (B.halfW(B.hipH) + 7), B.hipH - 2);
        c.strokeStyle = skinLine; c.lineWidth = 9.5 * s; T.path(c, [sh, el, wr]); c.stroke();
        c.strokeStyle = skin; c.lineWidth = 8.5 * s; T.path(c, [sh, el, wr]); c.stroke();
        const hand = toS(sg * (B.halfW(B.hipH) + 7.5), B.hipH - 8); c.fillStyle = skin; c.beginPath(); c.ellipse(hand.x, hand.y, 4 * s, 6.5 * s, 0, 0, 7); c.fill(); c.strokeStyle = skinLine; c.lineWidth = 1; c.stroke();
      };
      arm(-1); arm(1);
      // bacaklar
      const leg = (sg) => {
        const cx = sg * B.halfW(B.hipH) * 0.5; const tw = B.halfW(B.hipH) * 0.5;
        const pts = [[B.crotchH + 6, tw], [B.kneeH + 12, tw * 0.72], [B.kneeH, 5.6], [B.kneeH - 12, 5.4], [B.ankleH + 2, 3.4], [0, 3.6]];
        const left = pts.map(([h, w]) => toS(cx - w, h)), right = pts.map(([h, w]) => toS(cx + w, h)).reverse();
        c.fillStyle = isPaca ? suit : skin; T.path(c, [...left, ...right], true); c.fill(); c.strokeStyle = skinLine; c.lineWidth = 1.2; c.stroke();
        if (!isPaca) { const k = toS(cx, B.kneeH + 1); c.strokeStyle = 'rgba(90,60,40,0.45)'; c.beginPath(); c.ellipse(k.x, k.y, 3 * s, 3.6 * s, 0, 0, 7); c.stroke(); }
        // ayak
        const f = toS(cx + sg * 2, 0); c.fillStyle = '#3a2d25'; c.beginPath(); c.ellipse(f.x, f.y - 1.6 * s, 6 * s, 2.2 * s, 0, 0, 7); c.fill();
        if (isPaca) {
          // paça fazlası yerde katlanıyor
          c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1;
          for (let i = 0; i < 3; i++) { const yy = toS(0, 2 + i * 2.5).y; c.beginPath(); c.moveTo(toS(cx - 4.5, 0).x, yy); c.quadraticCurveTo(toS(cx, 0).x, yy + 3, toS(cx + 4.5, 0).x, yy); c.stroke(); }
          const ak = toS(cx + sg * 4.2, B.ankleH); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(ak.x, ak.y, 1.2 * s, 0, 7); c.fill();
        }
      };
      leg(-1); leg(1);
      // gövde
      const hs = []; for (let h = B.hipH - 10; h <= B.armpitH; h += 1) hs.push(h);
      const L_ = hs.map((h) => toS(-B.halfW(h), h)), R_ = hs.map((h) => toS(B.halfW(h), h)).reverse();
      const top = [toS(-B.shTip.x, B.shTip.y), toS(-B.neckHalf, B.neckSide.y), toS(-B.neckHalf * 0.9, B.chinH - 2), toS(B.neckHalf * 0.9, B.chinH - 2), toS(B.neckHalf, B.neckSide.y), toS(B.shTip.x, B.shTip.y)];
      c.fillStyle = skin; T.path(c, [...L_, ...top, ...R_], true); c.fill(); c.strokeStyle = skinLine; c.lineWidth = 1.4; c.stroke();
      // mayo / astar
      c.fillStyle = isPaca ? '#e9e4dc' : 'rgba(70,80,95,0.85)';
      const swL = hs.filter((h) => h < B.hipH - 2).map((h) => toS(-B.halfW(h), h));
      const swR = hs.filter((h) => h < B.hipH - 2).map((h) => toS(B.halfW(h), h)).reverse();
      if (!isPaca) { T.path(c, [...swL, toS(-B.halfW(B.hipH - 2), B.hipH - 2), toS(0, B.crotchH + 3), toS(B.halfW(B.hipH - 2), B.hipH - 2), ...swR], true); c.fill(); }
      // kafa
      const hd = toS(0, B.s.boy - 11); c.fillStyle = skin; c.beginPath(); c.ellipse(hd.x, hd.y, 8.5 * s, 11 * s, 0, 0, 7); c.fill(); c.strokeStyle = skinLine; c.stroke();
      c.fillStyle = '#4a372a'; c.beginPath(); c.ellipse(hd.x, hd.y - 4 * s, 9 * s, 8 * s, 0, Math.PI, 0); c.fill();
      // anatomik ipuçları
      c.strokeStyle = 'rgba(90,60,40,0.5)'; c.lineWidth = 1.2;
      if (!back) {
        // göğüs kavisleri
        [-1, 1].forEach((sg) => { const b = toS(sg * B.halfW(B.bustH) * 0.45, B.bustH); c.beginPath(); c.arc(b.x, b.y - 3 * s, 6 * s, 0.3, Math.PI - 0.3); c.stroke(); });
        // kol kökü katları (ön)
        [-1, 1].forEach((sg) => { const a = toS(sg * B.s.gogusGen / 2, B.chestWidthH + 5), b = toS(sg * B.s.gogusGen / 2, B.chestWidthH - 4); c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(a.x + sg * 1.5 * s, (a.y + b.y) / 2, b.x, b.y); c.stroke(); });
        // köprücük
        c.beginPath(); const k1 = toS(-B.neckHalf - 7, B.neckSide.y - 3), k2 = toS(0, B.neckSide.y - 4.5), k3 = toS(B.neckHalf + 7, B.neckSide.y - 3); c.moveTo(k1.x, k1.y); c.quadraticCurveTo(k2.x, k2.y + 2 * s, k3.x, k3.y); c.stroke();
        const nv = toS(0, B.neckSide.y - 3.5); c.beginPath(); c.arc(nv.x, nv.y, 0.8 * s, 0, 7); c.stroke();
      } else {
        // ense omuru (C7)
        const c7 = toS(0, B.napeH); c.fillStyle = 'rgba(120,80,50,0.55)'; c.beginPath(); c.arc(c7.x, c7.y, 0.9 * s, 0, 7); c.fill();
        // omurga
        c.setLineDash([3, 4]); T.path(c, [toS(0, B.napeH - 2), toS(0, B.waistH)]); c.stroke(); c.setLineDash([]);
        // kürek kemikleri
        [-1, 1].forEach((sg) => { const b = toS(sg * 7, B.backWidthH); c.beginPath(); c.ellipse(b.x, b.y, 5 * s, 7 * s, sg * 0.25, 0, 7); c.stroke(); });
        [-1, 1].forEach((sg) => { const a = toS(sg * B.s.sirtGen / 2, B.backWidthH + 5), b = toS(sg * B.s.sirtGen / 2, B.backWidthH - 5); c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(a.x + sg * 1.5 * s, (a.y + b.y) / 2, b.x, b.y); c.stroke(); });
        // omuz başı
        [-1, 1].forEach((sg) => { const t = toS(sg * B.shTip.x, B.shTip.y); c.fillStyle = 'rgba(120,80,50,0.4)'; c.beginPath(); c.arc(t.x, t.y + 0.6 * s, 0.8 * s, 0, 7); c.fill(); });
      }
    };
    const drawSide = (c) => {
      const s = board.view.s; const toS = (x, h) => board.toS(W(x, h));
      const hs = []; for (let h = B.crotchH; h <= B.napeH; h += 1) hs.push(h);
      const front = hs.map((h) => toS(B.depth(h) + (h > B.bustH - 6 && h < B.bustH + 6 ? 2.5 * Math.cos((h - B.bustH) / 6 * Math.PI / 2) : 0), h));
      const backC = hs.map((h) => { let d = B.depth(h) * 0.95; const bt = Math.exp(-Math.pow((h - (B.hipH + 1)) / 7, 2)); d += 3 * bt; const sw = Math.exp(-Math.pow((h - B.waistH) / 6, 2)); d -= 1.5 * sw; return toS(-d, h); }).reverse();
      c.fillStyle = skin; T.path(c, [toS(0, B.crotchH - 2), ...front, toS(3, B.napeH + 3), toS(2, B.chinH - 2), toS(-3, B.chinH - 1), toS(-4, B.napeH + 1), ...backC], true); c.fill(); c.strokeStyle = skinLine; c.lineWidth = 1.4; c.stroke();
      // bacak
      const lg = [[B.crotchH + 2, 7, -8], [B.kneeH, 5, -5], [B.ankleH, 3, -3], [0, 3, -3]];
      c.fillStyle = skin; T.path(c, [...lg.map(([h, f]) => toS(f, h)), ...lg.reverse().map(([h, f, b]) => toS(b, h))], true); c.fill(); c.stroke();
      const hd = toS(0, B.s.boy - 11); c.fillStyle = skin; c.beginPath(); c.ellipse(hd.x, hd.y, 9.5 * s, 11 * s, 0, 0, 7); c.fill(); c.strokeStyle = skinLine; c.stroke();
      c.fillStyle = '#4a372a'; c.beginPath(); c.ellipse(hd.x - 2 * s, hd.y - 3 * s, 9 * s, 9 * s, 0, Math.PI * 0.8, Math.PI * 2.1); c.fill();
      // kol
      c.strokeStyle = skinLine; c.lineWidth = 8.5 * s; T.path(c, [toS(-1, B.shTip.y - 2), toS(-2, B.waistH), toS(1, B.hipH - 4)]); c.stroke();
      c.strokeStyle = skin; c.lineWidth = 7.5 * s; c.stroke();
    };
    const drawObj = (c) => {
      const s = board.view.s; const a = board.toS(P(-objW / 2, -objH)), b = board.toS(P(objW / 2, 0));
      const fab = '#b78a5b';
      c.fillStyle = fab; c.beginPath();
      const px = (b.x - a.x), py = (b.y - a.y); const bulge = 2 * s;
      c.moveTo(a.x, a.y); c.quadraticCurveTo(a.x + px / 2, a.y - bulge, b.x, a.y); c.quadraticCurveTo(b.x + bulge, a.y + py / 2, b.x, b.y); c.quadraticCurveTo(a.x + px / 2, b.y + bulge, a.x, b.y); c.quadraticCurveTo(a.x - bulge, a.y + py / 2, a.x, a.y); c.fill();
      c.strokeStyle = '#6d4c2c'; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.12)'; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(a.x + px * i / 8, a.y + 4); c.lineTo(a.x + px * i / 8, b.y - 4); c.stroke(); }
      c.fillStyle = '#e8dcc8'; c.font = T.font(13, 600); c.fillText('İç yastık', a.x + 10, a.y + 20);
    };

    const drawTape = (c) => {
      const d = def(); if (!cur) return;
      const s = board.view.s;
      c.lineCap = 'round';
      if (d.tip === 'tie' || d.tip === 'level') {
        if (cur.h == null) return;
        const hw = d.tip === 'level' ? 30 : B.halfW(cur.h) + 0.5;
        const a = board.toS(W(-hw, cur.h)), b = board.toS(W(hw, cur.h));
        c.strokeStyle = d.tip === 'tie' ? '#c8343a' : '#2b9be0'; c.lineWidth = d.tip === 'tie' ? 2.5 : 2; c.setLineDash(d.tip === 'level' ? [6, 4] : []);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y + 0.8 * s, b.x, b.y); c.stroke(); c.setLineDash([]);
        return;
      }
      if (d.tip === 'circ') {
        if (cur.h == null) return;
        const hw = (d.neck ? B.neckCirc(cur.h) / (1.75 * Math.PI) : B.halfW(cur.h)) * (1 - (cur.t - 0.5) * 0.03);
        const a = board.toS(W(-hw, cur.h)), b = board.toS(W(hw, cur.h));
        const sag = cur.t < 0.35 ? (0.35 - cur.t) * 18 * s : 0;
        // arka kısım (kesik)
        c.strokeStyle = 'rgba(242,194,48,0.6)'; c.lineWidth = 1.6 * s; c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y - 1.6 * s + sag, b.x, b.y); c.stroke(); c.setLineDash([]);
        c.strokeStyle = '#f2c230'; c.lineWidth = 1.8 * s;
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y + 1.8 * s + sag * 0.6, b.x, b.y); c.stroke();
        c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1;
        for (let i = 1; i < 12; i++) { const x = a.x + (b.x - a.x) * i / 12; c.beginPath(); c.moveTo(x, a.y + 1.2 * s * Math.sin(Math.PI * i / 12) + sag * 0.6 * Math.sin(Math.PI * i / 12)); c.lineTo(x, a.y + 2.2 * s * Math.sin(Math.PI * i / 12) + sag * 0.6 * Math.sin(Math.PI * i / 12)); c.stroke(); }
        if (cur.t > 0.65) { // sıkı: et taşması
          c.strokeStyle = 'rgba(160,90,70,0.7)'; c.lineWidth = 1.2;
          [-1, 1].forEach((sg) => { const p = sg < 0 ? a : b; for (let k = -1; k <= 1; k += 2) { c.beginPath(); c.arc(p.x - sg * 1.2 * s, p.y + k * 1.6 * s, (cur.t - 0.6) * 4 * s + 1, 0, 7); c.stroke(); } });
        }
        if (cur.t < 0.35) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.font = T.font(11); c.fillText('boşluk', (a.x + b.x) / 2 - 18, a.y + 3 * s + sag); }
        return;
      }
      // iki noktalı
      const pts = [cur.a, cur.b].filter(Boolean);
      pts.forEach((p) => { const q = board.toS(p); c.fillStyle = '#f2c230'; c.strokeStyle = '#3a2d10'; c.lineWidth = 1.5; c.beginPath(); c.arc(q.x, q.y, 6, 0, 7); c.fill(); c.stroke(); });
      if (cur.a && cur.b) {
        const a = board.toS(cur.a), b = board.toS(cur.b);
        c.strokeStyle = '#f2c230'; c.lineWidth = Math.max(5, 1.6 * s); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 1; const L_ = T.dist(cur.a, cur.b); const dir = T.norm(T.sub(b, a)); const nrm = P(-dir.y, dir.x);
        for (let i = 1; i < L_; i++) { const q = T.add(a, T.mul(dir, i * s)); const k = i % 5 === 0 ? 4 : 2; c.beginPath(); c.moveTo(q.x + nrm.x * -k, q.y + nrm.y * -k); c.lineTo(q.x + nrm.x * k, q.y + nrm.y * k); c.stroke(); }
      }
    };

    const drawReadout = (c) => {
      const r = reading(); if (r == null) return;
      const w = 260, h = 64, x = board.w - w - 14, y = 14;
      c.fillStyle = 'rgba(20,24,22,0.85)'; c.fillRect(x - 6, y - 6, w + 12, h + 30);
      c.fillStyle = '#f2c230'; c.fillRect(x, y, w, h);
      // mm ölçekli mezura yakın çekim
      const center = r; const pxPerCm = 40;
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      for (let v = Math.floor(center - 4); v <= center + 4; v += 0.1) {
        const vx = x + w / 2 + (v - center) * pxPerCm; const isCm = Math.abs(v - Math.round(v)) < 0.01; const isHalf = Math.abs(v * 2 - Math.round(v * 2)) < 0.01;
        c.strokeStyle = '#2a2118'; c.lineWidth = isCm ? 1.6 : 0.8; c.beginPath(); c.moveTo(vx, y); c.lineTo(vx, y + (isCm ? 26 : isHalf ? 18 : 10)); c.stroke();
        if (isCm) { c.fillStyle = '#2a2118'; c.font = T.font(15, 700, 'Mono'); c.fillText(String(Math.round(v)), vx - 10, y + 46); }
      }
      c.restore();
      c.strokeStyle = '#c8343a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, y - 4); c.lineTo(x + w / 2, y + h + 4); c.stroke();
      c.fillStyle = '#fff'; c.font = T.font(13, 600); c.fillText('Mezura okuma: ' + T.fmt(r) + ' cm', x, y + h + 18);
    };

    let deco3Key = '';
    const sync3 = () => {
      if (!use3d) return; const d = def(); const k = JSON.stringify([tieH, cur, idx, view]); if (k === deco3Key) return; deco3Key = k;
      while (deco3.children.length) { const o = deco3.children.pop(); o.geometry && o.geometry.dispose(); }
      if (tieH != null) deco3.add(T.Body3D.band(B, tieH, 0.5, { width: 0.45, color: '#c8343a' }));
      if (cur && d) {
        if (d.tip === 'circ' && cur.h != null) deco3.add(T.Body3D.band(B, cur.h, cur.t, { neck: !!d.neck }));
        if ((d.tip === 'tie' || d.tip === 'level') && cur.h != null) { const r = new THREE.Mesh(new THREE.RingGeometry(d.tip === 'level' ? 2 : 18, d.tip === 'level' ? 32 : 19, 64), new THREE.MeshBasicMaterial({ color: d.tip === 'level' ? '#2b9be0' : '#c8343a', transparent: true, opacity: 0.55, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = cur.h; deco3.add(r); }
        if (cur.a3 && cur.b3) deco3.add(T.Body3D.ribbon(cur.a3, cur.b3));
        [cur.a3, cur.b3].forEach((p) => { if (!p) return; const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.4 })); m.position.copy(p); deco3.add(m); });
      }
      T.G3.dirty = true;
    };
    board.draw = (c) => {
      if (use3d) { sync3(); drawReadout(c); return; }
      c.fillStyle = '#efe6d8'; c.fillRect(0, 0, board.w, board.h);
      // ölçü cetveli (duvar)
      if (view !== 'obj') {
        c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1; c.fillStyle = 'rgba(0,0,0,0.35)'; c.font = T.font(10, 500, 'Mono');
        for (let h = 0; h <= B.s.boy + 5; h += 10) { const q = board.toS(W(-52, h)); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + 10, q.y); c.stroke(); c.fillText(String(h), q.x + 12, q.y + 3); }
        const fl = board.toS(W(-60, 0)), fr = board.toS(W(60, 0)); c.strokeStyle = '#8a7a66'; c.lineWidth = 2; c.beginPath(); c.moveTo(fl.x, fl.y); c.lineTo(fr.x, fr.y); c.stroke();
      }
      if (view === 'front') drawFront(c, false); else if (view === 'back') drawFront(c, true); else if (view === 'side') drawSide(c); else drawObj(c);
      if (tieH != null && (view === 'front' || view === 'back' || view === 'side')) {
        const hw = view === 'side' ? B.depth(tieH) + 0.5 : B.halfW(tieH) + 0.4; const a = board.toS(W(view === 'side' ? -hw * 0.95 : -hw, tieH)), b = board.toS(W(hw, tieH));
        c.strokeStyle = '#c8343a'; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
      if (isPaca && view === 'front') { const a = board.toS(W(-30, pacaHem)), b = board.toS(W(30, pacaHem)); c.fillStyle = 'rgba(0,0,0,0.6)'; c.font = T.font(11); c.fillText('Paçanın gerçek ucu ~' + T.fmt(-pacaHem) + ' cm yerde katlanıyor', a.x, Math.min(b.y + 16, board.h - 6)); }
      if (cur && def() && def().view !== 'obj' && view !== def().view && !(def().view === 'front' && view === 'side')) {
        c.fillStyle = 'rgba(0,0,0,0.6)'; c.font = T.font(14, 600); c.fillText('Bu ölçü için görünümü değiştir: ' + ({ front: 'Ön', back: 'Arka', side: 'Yan' })[def().view], 16, board.h - 16);
      }
      if (cur && def() && (view === def().view || (def().view === 'front' && view === 'side' && def().tip === 'tie'))) drawTape(c);
      drawReadout(c);
    };

    // ---- giriş ----
    let pressing = false;
    board.onDown = (i) => {
      if (!cur) return; const d = def(); const h = -i.y;
      if (d.view !== 'obj' && view !== d.view && !(d.tip === 'tie' && view === 'side')) { T.toast('Önce doğru görünüme geç.', 'warn'); return; }
      pressing = true;
      if (d.tip === 'tie' || d.tip === 'level') { cur.h = h; }
      else if (d.tip === 'circ') {
        if (cur.h != null && Math.abs(h - cur.h) < 2.5 && i.type === 'pen') { cur.adj = true; cur.t = T.clamp(0.1 + i.p * 0.95, 0, 1); tSlider && (tSlider.querySelector('input').value = cur.t); }
        else { cur.h = h; cur.adj = false; }
      } else {
        let p = P(i.x, i.y);
        if (tieH != null && Math.abs(-i.y - tieH) < 2.5 && ['sirtBoyu', 'belBasen', 'etekBoyu'].includes(task())) p = P(i.x, -tieH);
        if (!cur.a) { cur.a = p; cur.drag = 'a'; }
        else if (!cur.b) { cur.b = p; cur.drag = 'b'; }
        else { cur.drag = T.dist(p, cur.a) < T.dist(p, cur.b) ? 'a' : 'b'; cur[cur.drag] = p; }
      }
      updatePanel();
    };
    board.onMove = (i) => {
      if (!cur || !pressing) return; const d = def(); const h = -i.y;
      if (d.tip === 'tie' || d.tip === 'level') cur.h = h;
      else if (d.tip === 'circ') { if (cur.adj) { cur.t = T.clamp(0.1 + i.p * 0.95, 0, 1); if (tSlider) tSlider.querySelector('input').value = cur.t; } else cur.h = h; }
      else { let p = P(i.x, i.y); if (tieH != null && Math.abs(-i.y - tieH) < 2.5 && ['sirtBoyu', 'belBasen', 'etekBoyu'].includes(task())) p = P(i.x, -tieH); cur[cur.drag || 'b'] = p; }
      updateReadOnly();
    };
    board.onUp = () => { pressing = false; updatePanel(); };

    // ---- panel ----
    let tSlider = null;
    const listEl = T.h('div', { class: 'mlist' });
    const viewSeg = T.h('div');
    const actions = T.h('div', { class: 'row' });
    const readEl = T.h('div', { class: 'bigread' });
    const updateReadOnly = () => { const r = reading(); readEl.textContent = r == null ? '—' : T.fmt(r) + ' cm'; };
    const renderViews = () => {
      viewSeg.innerHTML = '';
      if (isObj) return;
      viewSeg.append(T.h('div', { class: 'lbl', text: 'Görünüm' }), T.seg([{ v: 'front', l: 'Ön' }, { v: 'back', l: 'Arka' }, { v: 'side', l: 'Yan' }], view, (v) => { view = v; board.dirty = true; if (use3d) cam3(v); }));
    };
    const renderList = () => {
      listEl.innerHTML = '';
      cfg.keys.forEach((k, i) => {
        const d = T.MEAS[k];
        listEl.append(T.h('div', { class: 'mrow' + (i === idx ? ' on' : '') + (rec[k] != null ? ' done' : '') },
          T.h('span', { text: d.ad }), T.h('b', { text: rec[k] != null ? (d.tip === 'tie' ? '✓' : T.fmt(rec[k]) + ' cm') : '' })));
      });
    };
    const updatePanel = () => {
      renderList(); updateReadOnly(); board.dirty = true;
      L.controls.innerHTML = '';
      if (idx >= cfg.keys.length) { renderObs(); return; }
      const d = def();
      let extra = '';
      if (task() === 'etekBoyu' && job.hem) extra = `<div class="req">Müşteri isteği: etek ucu <b>${job.hem.ad}</b></div>`;
      if (task() === 'pacaIsaret' && job.paca) extra = `<div class="req">Müşteri isteği: <b>${job.paca.ad}</b></div>`;
      let how = '';
      if (d.tip === 'circ') how = 'Ölçü hizasına dokun. Sonra mezurayı <b>gerginlik</b> ile ayarla: kalemle mezuranın üstüne bastırırsan basınç gerginliği belirler.';
      else if (d.tip === 'tie') how = 'Belin en ince yerine dokun; kırmızı bel ipi oraya bağlanacak.';
      else if (d.tip === 'level') how = 'İstenen paça hizasına dokun.';
      else how = 'Başlangıç noktasına, sonra bitiş noktasına dokun. Noktaları sürükleyerek düzeltebilirsin. Hassas iş için iki parmakla yakınlaştır.';
      L.setTask(`<div class="step">${idx + 1} / ${cfg.keys.length}</div><h3>${d.ad}</h3>${extra}<p>${d.ipucu}</p><p class="how">${how}</p>`);
      L.controls.append(viewSeg, T.h('div', { class: 'lbl', text: 'Okuma' }), readEl);
      if (d.tip === 'circ') {
        tSlider = T.slider('Gerginlik', 0, 1, 0.01, cur.t, (v) => { cur.t = v; updateReadOnly(); board.dirty = true; }, (v) => (v < 0.33 ? 'gevşek' : v > 0.67 ? 'sıkı' : 'orta'));
        L.controls.append(tSlider);
      } else tSlider = null;
      const can = reading() != null || (d.tip === 'tie' && cur.h != null);
      actions.innerHTML = '';
      actions.append(T.btn('Kaydet', () => save(), 'primary' + (can ? '' : ' disabled')));
      if (d.wiki) actions.append(T.btn('Usta defteri', () => showWiki(d.wiki), 'ghost'));
      L.controls.append(actions, T.h('div', { class: 'lbl', text: 'Ölçü föyü' }), listEl);
    };
    const showWiki = (id) => { const w = T.wiki(id); if (w) { T.learn(id); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); } };
    const save = () => {
      const d = def();
      if (d.tip === 'tie') { if (cur.h == null) return; tieH = cur.h; rec[task()] = cur.h; }
      else { const r = reading(); if (r == null) { T.toast('Önce ölç.', 'warn'); return; } rec[task()] = T.round(r, 1); }
      T.beep(880, 0.04, 'sine', 0.04);
      idx++; startTask();
    };
    const startTask = () => {
      if (idx < cfg.keys.length) {
        const d = def(); cur = { t: 0.5 };
        if (d.view === 'obj') view = 'obj'; else if (view !== d.view && d.tip !== 'tie') { view = d.view; renderViews(); }
        fitView();
      } else cur = null;
      renderViews(); updatePanel();
    };
    const renderObs = () => {
      if (!cfg.obs) { finish(); return; }
      L.setTask('<h3>Gözlem notları</h3><p>Müşteriyi önden, arkadan ve <b>yandan</b> incele. Kalıbı etkileyecek duruş özelliklerini işaretle. Yanlış not da kalıbı bozar.</p>');
      const boxes = T.OBS.map((o) => { const cb = T.h('input', { type: 'checkbox', id: 'obs-' + o.id }); cb.checked = !!notes[o.id]; cb.addEventListener('change', () => { notes[o.id] = cb.checked; }); return T.h('label', { class: 'check' }, cb, T.h('span', { text: o.ad })); });
      L.controls.append(viewSeg, T.h('div', { class: 'checks' }, boxes), T.h('div', { class: 'row' }, T.btn('Ölçüleri tamamla', () => finish(), 'primary')), T.h('div', { class: 'lbl', text: 'Ölçü föyü' }), listEl);
    };
    const finish = () => {
      // puanlama
      const rows = []; let sum = 0, n = 0;
      cfg.keys.forEach((k) => {
        const d = T.MEAS[k]; const tv = truth(k); const v = rec[k]; const err = Math.abs(v - tv);
        const tol = d.tip === 'tie' ? 1 : (d.tol || 1);
        const sc = T.scoreErr(err, tol * 0.5, tol * 4);
        sum += sc; n++;
        rows.push(`<tr><td>${d.ad}</td><td>${d.tip === 'tie' ? 'hiza' : T.fmt(v)}</td><td>${d.tip === 'tie' ? '' : T.fmt(tv)}</td><td class="${sc > 75 ? 'g' : sc > 45 ? 'w' : 'b'}">${err < 0.05 ? '±0' : (d.tip === 'tie' ? T.fmt(err) + ' cm sapma' : (v > tv ? '+' : '−') + T.fmt(err))}</td></tr>`);
      });
      let obsTxt = '';
      if (cfg.obs) {
        let ok = 0, tot = 0;
        T.OBS.forEach((o) => { const truthv = !o.never && !!B.s[o.id]; const mine = !!notes[o.id]; tot++; if (truthv === mine) ok++; if (truthv !== mine) obsTxt += `<li>${o.ad}: ${truthv ? 'vardı, gözden kaçtı' : 'yoktu, yanlış not'}</li>`; });
        const osc = (ok / tot) * 100; sum += osc; n++;
        obsTxt = obsTxt ? `<p>Gözlem hataları:</p><ul>${obsTxt}</ul>` : '<p>Gözlemlerin doğru. 👍</p>';
      }
      const score = n ? sum / n : 100;
      const M = Object.assign({}, rec, { notes: Object.assign({}, notes) });
      T.modal({ title: 'Ölçü sonucu · ' + T.grade(score), wide: true,
        body: `<table class="tbl"><tr><th>Ölçü</th><th>Senin</th><th>Gerçek</th><th>Fark</th></tr>${rows.join('')}</table>${obsTxt}<p class="muted">Ölçü hataları kalıba, oradan da provaya taşınır.</p>`,
        buttons: [{ label: 'Devam', value: true, primary: true }] }).then(() => resolve({ M, score, trueVals: Object.fromEntries(cfg.keys.map((k) => [k, truth(k)])) }));
    };

    L.say(cfg.intro || 'Ölçüye başlamadan: müşteri rahat dursun, mezura bastırmasın, sarkmasın. Bir parmak sığacak kadar.');
    // 3D giriş: kalem/fare vücuda dokunur, parmak döndürür/yakınlaştırır
    if (use3d) {
      const G = T.G3, A = T.Atelier, el = G.renderer.domElement; let tool = null; const touches = new Map();
      const hit = (e) => { const h = G.pick(e.clientX, e.clientY, body3.userData.meshes, false); if (!h) return null; const l = body3.worldToLocal(h.point.clone()); return l; };
      const info = (e, l) => ({ x: l.x, y: -l.y, sx: 0, sy: 0, p: e.pointerType === 'pen' ? (e.pressure || 0.01) : 0.5, type: e.pointerType, t: performance.now(), e });
      const set3 = (l) => { if (cur && cur.drag) cur[cur.drag + '3'] = l.clone(); };
      const isTool = (e) => e.pointerType === 'pen' || e.pointerType === 'mouse' || (T.S.settings.finger && touches.size === 0) || (!T.penSeen && e.pointerType === 'touch' && touches.size === 0);
      const dn = (e) => {
        if (e.target !== el) return; e.preventDefault(); if (e.pointerType === 'pen') T.penSeen = true;
        if (isTool(e) && tool == null) { const l = hit(e); if (!l) { if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); } return; } tool = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {} board.onDown(info(e, l)); set3(l); board.dirty = true; return; }
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      };
      const mv = (e) => {
        if (e.pointerId === tool) { const l = hit(e); if (l) { board.onMove(info(e, l)); set3(l); board.dirty = true; } return; }
        if (touches.has(e.pointerId)) {
          const pr = touches.get(e.pointerId); const dx = e.clientX - pr.x, dy = e.clientY - pr.y; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const cam = G.camera, tg = G.target; const off = cam.position.clone().sub(tg);
          if (touches.size === 1) { const r = Math.hypot(off.x, off.z); az -= dx * 0.008; cam.position.set(tg.x + Math.sin(az) * r, cam.position.y - dy * 0.3, tg.z + Math.cos(az) * r); tg.y -= dy * 0.3; }
          else if (touches.size === 2) { const o = [...touches.entries()].find(([k]) => k !== e.pointerId)[1]; const d0 = Math.hypot(pr.x - o.x, pr.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (d0 > 10) { const k = d0 / d1; cam.position.copy(tg.clone().add(off.multiplyScalar(T.clamp(k, 0.9, 1.1)))); } }
          cam.lookAt(tg); G.dirty = true;
          const a = ((az % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); view = a < 0.8 || a > 5.5 ? 'front' : a > 2.3 && a < 4 ? 'back' : 'side';
        }
      };
      const up = (e) => { if (e.pointerId === tool) { tool = null; board.onUp(); } touches.delete(e.pointerId); };
      el.addEventListener('pointerdown', dn); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      G.onCleanup(() => { el.removeEventListener('pointerdown', dn); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); });
    }
    setTimeout(() => { fitView(); startTask(); }, 30);
  });
})();
