'use strict';
/* PROVA GİYSİLERİ — mankenin gerçek yüzeyinden türetilen etek ve bluz.
   Etek: mankenin "sarkma zarfı" (belden aşağı biriken dış bükey kabuk) + bolluk + kıvrımlar.
   Bluz: MakeHuman tayt yardımcı ağı, bollukla dışarı itilir, yaka/kol oyuntusu/etek ucundan temiz kesilir, kenarlara biye. */
(function () {
  const T = window.T;
  const GR = (T.Garment3D = {});
  const TAU = Math.PI * 2;

  // --- 2B yardımcılar ---
  const hull = (pts) => { // [[x,z],...] -> dış bükey kabuk (CCW)
    if (pts.length < 3) return pts.slice();
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    const up = []; for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop(); return lo.concat(up);
  };
  const rayHull = (H, cx, cz, a) => { // merkezden a yönündeki ışının kabukla kesiştiği uzaklık
    const dx = Math.cos(a), dz = Math.sin(a); let best = 0;
    for (let i = 0; i < H.length; i++) {
      const p = H[i], q = H[(i + 1) % H.length]; const ex = q[0] - p[0], ez = q[1] - p[1];
      const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const wx = p[0] - cx, wz = p[1] - cz; const t = (wx * ez - wz * ex) / den, u = (wx * dz - wz * dx) / den;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t > best) best = t;
    }
    return best;
  };
  const yb2 = (y) => Math.round(y);
  // temel MH pozunda (dm) kol oyuntusu sınırı: altında gövde ≤1.6, kollar ≥1.75
  const ARM_XB = (yb) => yb < 5.15 ? 1.64 : T.lerp(1.64, 1.5, T.clamp((yb - 5.15) / 0.35, 0, 1));
  const sstep = (a, b, x) => { const t = T.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // mankenin gövde noktaları (kollar ayıklanmış), 1 cm bantlarda
  const torsoBands = (body3, B) => {
    const ud = body3.userData; if (ud._bands) return ud._bands;
    const cm = ud.fullPos; const bands = new Map();
    const hipHW = (ud.section(B.hipH) || { hw: 18 }).hw; const chestHW = Math.max((ud.section(B.bustH) || { hw: 15 }).hw, (ud.section(B.waistH) || { hw: 13 }).hw) + 1.2;
    for (let i = 0; i < 13380; i++) {
      const x = cm[i * 3], y = cm[i * 3 + 1], z = cm[i * 3 + 2]; const yb = Math.round(y);
      const ext = y > B.crotchH && ud.torsoExt ? ud.torsoExt(yb) : null;
      if (ud.base && y > B.waistH - 2) { const xb = Math.abs(ud.base[i * 3]), yb = ud.base[i * 3 + 1]; if (yb > 1.2 && xb > ARM_XB(yb)) continue; else { let b = bands.get(yb2(y)); if (!b) { b = []; bands.set(yb2(y), b); } b.push([x, z]); continue; } }
      const lim = ext != null ? (y > B.waistH ? Math.min(ext + 0.6, chestHW) : ext + 0.6) : hipHW + 3; if (Math.abs(x) > lim) continue; // kollar dışarıda
      let b = bands.get(yb); if (!b) { b = []; bands.set(yb, b); } b.push([x, z]);
    }
    ud._bands = bands; return bands;
  };

  // köşe renkleri: gerilim (pembe-kırmızı) ve bolluk (soğuk) ipuçları için çarpan
  const tint = (col, k, kind) => { if (k <= 0) return; const c = kind === 'dar' ? [1, 0.72, 0.7] : [0.86, 0.9, 1]; col[0] *= T.lerp(1, c[0], k); col[1] *= T.lerp(1, c[1], k); col[2] *= T.lerp(1, c[2], k); };

  const tubeAlong = (pts, r, mat, closed) => { if (pts.length < 3) return null; const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); const m = new THREE.Mesh(new THREE.TubeGeometry(c, Math.min(600, pts.length * 3), r, 6, closed), mat); m.castShadow = true; return m; };

  // ===================== ETEK =====================
  // o: { wG, hG, len, lastik, frontShorten, st: {bel, basen}, mat }
  GR.skirt = (body3, B, o) => {
    const ud = body3.userData; const bands = torsoBands(body3, B);
    const sec = (y) => ud.section(y) || ud.section(B.hipH) || { cz: 0, hw: 16 };
    const cz = sec(B.hipH).cz, cx = 0; const NA = 160;
    const bandH = o.lastik ? 3.2 : 3.6; const yTop = B.waistH + 1.2; const yBand = yTop - bandH;
    const len = o.len; const yHem = yTop - len; const fs = o.frontShorten || 0;
    // sarkma zarfı tablosu (1 cm): belden aşağı biriken kabuk
    const tab = new Map(); let acc = [];
    for (let y = Math.round(yTop + 1); y >= Math.floor(yHem - fs * len - 2); y--) {
      const b = [].concat(bands.get(y) || [], bands.get(y - 1) || [], bands.get(y + 1) || []); if (b.length) { acc = hull(acc.concat(b)); }
      const local = b.length > 2 ? hull(b) : null;
      if (acc.length < 3) continue;
      const rr = new Float32Array(NA), rl = new Float32Array(NA); let per = 0, px = null, pz = null, fx = 0, fz = 0;
      for (let k = 0; k < NA; k++) { const a = k / NA * TAU; rr[k] = rayHull(acc, cx, cz, a); rl[k] = local ? rayHull(local, cx, cz, a) : rr[k]; const x = Math.cos(a) * rr[k], z = Math.sin(a) * rr[k]; if (px != null) per += Math.hypot(x - px, z - pz); else { fx = x; fz = z; } px = x; pz = z; }
      per += Math.hypot(fx - px, fz - pz); tab.set(y, { rr, rl, per });
    }
    const at = (y, k, local) => { const y0 = Math.floor(y); const A = tab.get(y0) || tab.get(y0 + 1) || tab.get(y0 - 1); const Bb = tab.get(y0 + 1) || A; if (!A) return 12; const t = y - y0; const kk = ((k % NA) + NA) % NA; return local ? T.lerp(A.rl[kk], Bb.rl[kk], t) : T.lerp(A.rr[kk], Bb.rr[kk], t); };
    const perAt = (y) => { const e = tab.get(Math.round(y)); return e ? e.per : 2 * Math.PI * 14; };
    const st = o.st || {};
    // kıvrım deseni (sabit tohum: aynı müşteri aynı kıvrımlar)
    let seed = Math.round(B.s.basen * 31 + B.s.bel * 7); const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const waves = (o.lastik ? [[22, 1], [13, 0.55], [7, 0.35]] : [[5, 1], [9, 0.6], [3, 0.5]]).map(([n, w]) => [n, w, rnd() * TAU, 0.6 + rnd() * 0.8]);
    const fold = (a, depth) => { let s = 0, ws = 0; waves.forEach(([n, w, ph, sp]) => { s += w * Math.sin(n * a + ph + depth * 0.02 * sp); ws += w; }); return s / ws; };

    const C = (y) => { // giysi çevresi (kumaş)
      if (o.lastik) return o.hG;
      if (y >= B.hipH) { const t = T.clamp((yBand - y) / Math.max(1, yBand - B.hipH), 0, 1); return T.lerp(o.wG, o.hG, Math.sin(t * Math.PI / 2)); }
      return o.hG;
    };
    const NR = Math.max(12, Math.round(len - bandH) + 1);
    const pos = [], uv = [], col = [], idx = [];
    const hemY = (k) => { const a = k / NA * TAU; const s = Math.max(0, Math.sin(a)); return yHem + fs * len * s * s; };
    const ring = []; // son satır (etek ucu)
    const fabCirc = o.hG * (o.lastik ? 1 : 1);
    for (let r = 0; r < NR; r++) {
      const t = r / (NR - 1);
      for (let k = 0; k <= NA; k++) {
        const a = (k % NA) / NA * TAU; const y = T.lerp(yBand + 0.4, hemY(k), t); const depth = yBand - y;
        const rh = at(y, k, false); const ph = perAt(y);
        let off; const c = [1, 1, 1];
        if (o.lastik) {
          const full = Math.max(0, (fabCirc - ph) / TAU); const grow = sstep(0, 9, depth);
          off = 0.25 + full * 0.42 * grow + depth * 0.05 * grow;
          off += fold(a, depth) * (0.25 + 1.6 * grow) * Math.min(1, full / 6 + 0.3);
        } else {
          const e = C(y) - ph; off = Math.max(0.4, e / TAU * 0.95);
          if (y < B.hipH) off += fold(a, depth) * T.clamp((B.hipH - y) / 25, 0, 1) * (0.22 + Math.max(0, e - 4) * 0.05);
          // basen dar: kalçada yatay çekme çizgileri
          if (st.basen === 'dar') { const m = Math.exp(-(((y - B.hipH - 2) / 7) ** 2)) * (0.6 + 0.4 * Math.abs(Math.sin(a))); off = 0.4 + 0.32 * m * Math.max(0, Math.sin((y - B.hipH) * 1.35)); tint(c, 0.55 * m, 'dar'); }
          if (st.basen === 'bol') { const m = sstep(B.waistH, B.hipH, y) ; off += Math.max(0, Math.sin(a * 11 + 0.7)) * 0.9 * m; tint(c, 0.25 * m, 'bol'); }
          // bel dar: bel bandının altında yatay çekmeler
          if (st.bel === 'dar') { const m = Math.exp(-(((y - (yBand - 3)) / 3.5) ** 2)); off = Math.max(0.4, off - 0.2 * m) + 0.25 * m * Math.max(0, Math.sin(y * 2.2)); tint(c, 0.6 * m, 'dar'); }
          if (st.bel === 'bol') { const m = Math.exp(-(((y - (yBand - 2)) / 4) ** 2)); off += 0.7 * m * Math.max(0, Math.sin(a * 7)); tint(c, 0.3 * m, 'bol'); }
        }
        // karın: önde çapraz çekme
        if (fs > 0) { const m = Math.exp(-(((y - (B.waistH - 9)) / 7) ** 2)) * Math.max(0, Math.sin(a)) ** 3; off += 0.28 * m * Math.max(0, Math.sin(a * 9 + y * 0.9)); tint(c, 0.45 * m, 'dar'); }
        const rr = rh + off; const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
        pos.push(x, y, z); uv.push((k / NA) * fabCirc / 100, y / 100); col.push(c[0], c[1], c[2]);
        if (r === NR - 1 && k < NA) ring.push(new THREE.Vector3(x, y, z));
      }
    }
    const W = NA + 1; for (let r = 0; r < NR - 1; r++) for (let k = 0; k < NA; k++) { const a = r * W + k, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    seamNormals(g, NR, W);
    const mat = o.mat.clone(); mat.vertexColors = true;
    const grp = new THREE.Group(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    // bel bandı
    { const NB = 7, bp = [], bu = [], bc = [], bi = [];
      for (let r = 0; r < NB; r++) { const y = T.lerp(yTop, yBand - 0.3, r / (NB - 1));
        for (let k = 0; k <= NA; k++) { const a = (k % NA) / NA * TAU; let rr = at(y, k, true) * 0.35 + at(y, k, false) * 0.65 + 0.45; const c = [1, 1, 1];
          if (o.lastik) { rr += 0.22 * Math.abs(Math.sin(a * 46)) + (st.bel === 'dar' ? -0.15 : 0); if (st.bel === 'bol') { rr += 1.1 + 0.6 * Math.max(0, Math.sin(a * 5)); tint(c, 0.3, 'bol'); } if (st.bel === 'dar') tint(c, 0.5, 'dar'); }
          else { if (st.bel === 'bol') { rr += 1.2 + 0.5 * Math.max(0, Math.sin(a * 4 + 1)); tint(c, 0.3, 'bol'); } if (st.bel === 'dar') { rr -= 0.15; tint(c, 0.5, 'dar'); } }
          if (r === 0 || r === NB - 1) rr += 0.12;
          bp.push(Math.cos(a) * rr, y, cz + Math.sin(a) * rr); bu.push(k / NA * o.wG / 100, y / 100); bc.push(c[0], c[1], c[2]); } }
      for (let r = 0; r < NB - 1; r++) for (let k = 0; k < NA; k++) { const a = r * W + k, b = a + 1, c = a + W, d = c + 1; bi.push(a, c, b, b, c, d); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bg.setIndex(bi); bg.computeVertexNormals(); seamNormals(bg, NB, W);
      const bm = new THREE.Mesh(bg, mat); bm.castShadow = true; grp.add(bm);
      const top = []; for (let k = 0; k < NA; k++) top.push(new THREE.Vector3(bp[k * 3], bp[k * 3 + 1] + 0.1, bp[k * 3 + 2])); const tt = tubeAlong(top, 0.32, mat, true); if (tt) grp.add(tt); }
    // etek ucu kıvrımı
    const he = tubeAlong(ring, 0.3, mat, true); if (he) grp.add(he);
    // dikiş izleri: yanlar ve (düz etekte) pensler
    const seamMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.mat.color || '#888').multiplyScalar(0.55), roughness: 0.9 });
    const lineAt = (k, y0, y1, out) => { const pts = []; for (let i = 0; i <= 16; i++) { const y = T.lerp(y0, y1, i / 16); const r = Math.round(T.clamp((yBand + 0.4 - y) / Math.max(1, yBand + 0.4 - hemY(k)), 0, 1) * (NR - 1)); const j = (r * W + k) * 3; const a = k / NA * TAU; const rr = Math.hypot(pos[j] - cx, pos[j + 2] - cz) + out; pts.push(new THREE.Vector3(Math.cos(a) * rr, pos[j + 1], cz + Math.sin(a) * rr)); } return pts; };
    [0, NA / 2].forEach((k) => { const tb = tubeAlong(lineAt(k, yBand, hemY(k) + 0.5, 0.05), 0.07, seamMat, false); if (tb) grp.add(tb); });
    if (!o.lastik) [Math.round(NA * 0.18), Math.round(NA * 0.32), Math.round(NA * 0.68), Math.round(NA * 0.82)].forEach((k) => { const back = k > NA / 2; const tb = tubeAlong(lineAt(k, yBand, yBand - (back ? 13 : 9), 0.04), 0.06, seamMat, false); if (tb) grp.add(tb); });
    grp.userData.hemY = yHem; return grp;
  };

  // ızgara geometride k=0 ile k=NA sütunlarının normallerini eşitle (dikiş görünmesin)
  const seamNormals = (g, NR, W) => { const n = g.attributes.normal; for (let r = 0; r < NR; r++) { const a = r * W, b = r * W + W - 1; const x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2; const l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } };

  // ===================== BLUZ (kolsuz, arka fermuarlı) =====================
  // o: { bG, wG, hemY, st: {gogus, bel, omuz}, mat }
  GR.top = (body3, B, o) => {
    const ud = body3.userData; const TT = ud.tights(); const P0 = TT.pos, I0 = TT.idx; const n = P0.length / 3; const BS = ud.base; const OR = TT.orig;
    const armF = (i) => { const v = OR[i]; const yb = BS[v * 3 + 1]; return (ARM_XB(yb) - Math.abs(BS[v * 3])) * 10; }; // >0: gövde
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(P0, 3)); g0.setIndex(I0); g0.computeVertexNormals(); const N0 = g0.attributes.normal.array;
    const bands = torsoBands(body3, B); const st = o.st || {};
    const eB = o.bG - B.s.gogus, eW = o.wG - B.s.bel;
    const sec = (y) => ud.section(y) || { cz: 0, hw: 15 };
    // göğüsten aşağı biriken kabuk (kumaş göğüs uçlarından aşağı köprü kurar)
    const cum = new Map(); let acc = [];
    for (let y = Math.round(B.bustH + 1); y >= Math.floor(o.hemY - 3); y--) { const b = bands.get(y); if (b) acc = hull(acc.concat(b)); if (acc.length > 2) cum.set(y, acc); }
    const loc = new Map(); for (let y = Math.round(B.bustH); y <= Math.round(B.armpitH); y++) { const b = bands.get(y); if (b && b.length > 2) loc.set(y, hull(b)); }
    const ext = (y) => (ud.torsoExt && ud.torsoExt(Math.round(y))) || 18;
    // kol kökü çizgisi (|x|, y): koltuk altından omuz ucuna; dışı = kol
    const ay = Math.min(B.armpitH, B.bustH + 7) - 2.5; const ax = Math.max(sec(B.bustH).hw || 15, Math.min(ext(ay - 5), (sec(B.bustH).hw || 15) + 3)) + 0.6; const bx = B.shTip.x - 2.5, by = B.shTip.y;
    const capX = Math.max(ax, (sec(B.waistH).hw || 13) + 3); const xLim = (y) => y < ay ? Math.min(ext(y) + 0.6, capX) : y < by ? T.lerp(ax, bx, Math.sin(Math.PI / 2 * (y - ay) / Math.max(1, by - ay))) : bx; // kol oyuntusu sınırı

    const offAt = (y) => { const t = T.clamp((y - B.waistH) / Math.max(1, B.bustH - B.waistH), 0, 1); const e = T.lerp(eW, eB, t); let off = 0.3 + Math.max(0, e) / TAU * 0.85; if (y > B.bustH) off = T.lerp(off, 0.3, T.clamp((y - B.bustH) / Math.max(1, B.shTip.y - B.bustH), 0, 1)); return off; };
    // 1) yer değiştirme alanı
    const D = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2]; let off = offAt(y);
      let dx = N0[i * 3] * off, dy = N0[i * 3 + 1] * off * 0.25, dz = N0[i * 3 + 2] * off;
      if (armF(i) > 0 && y < ay) { // radyal köprü: göğüs altı ve göğüsler arası
        const s = sec(y); const a = Math.atan2(z - s.cz, x); const r0 = Math.hypot(x, z - s.cz);
        const H = y < B.bustH ? cum.get(Math.round(y)) : loc.get(Math.round(y)); if (H) {
          const hang = y < B.bustH ? T.lerp(0.55, 1, T.clamp((eW - 3) / 8, 0, 1)) : 0.85; const rh = rayHull(H, 0, s.cz, a);
          const tgt = T.lerp(r0, Math.max(r0, rh), hang) + off; const cur = Math.hypot(x + dx, z + dz - s.cz);
          if (tgt > cur) { dx += Math.cos(a) * (tgt - cur); dz += Math.sin(a) * (tgt - cur); } }
      }
      D[i * 3] = dx; D[i * 3 + 1] = dy; D[i * 3 + 2] = dz;
    }
    // 2) yer değiştirmeyi yumuşat (kumaş sertliği)
    const nb = Array.from({ length: n }, () => []); for (let t = 0; t < I0.length; t += 3) { const a = I0[t], b = I0[t + 1], c = I0[t + 2]; nb[a].push(b, c); nb[b].push(a, c); nb[c].push(a, b); }
    for (let it = 0; it < 6; it++) { const C2 = D.slice(); for (let i = 0; i < n; i++) { const L = nb[i]; if (!L.length) continue; let sx = 0, sy = 0, sz = 0; for (const j of L) { sx += C2[j * 3]; sy += C2[j * 3 + 1]; sz += C2[j * 3 + 2]; } const k = 0.55; D[i * 3] = T.lerp(C2[i * 3], sx / L.length, k); D[i * 3 + 1] = T.lerp(C2[i * 3 + 1], sy / L.length, k); D[i * 3 + 2] = T.lerp(C2[i * 3 + 2], sz / L.length, k); } }
    // 3) konum + uyum ipuçları
    const Pp = new Float32Array(n * 3), Cc = new Float32Array(n * 3).fill(1);
    const ripple = (i, amp) => { Pp[i * 3] += N0[i * 3] * amp; Pp[i * 3 + 2] += N0[i * 3 + 2] * amp; };
    for (let i = 0; i < n; i++) {
      Pp[i * 3] = P0[i * 3] + D[i * 3]; Pp[i * 3 + 1] = P0[i * 3 + 1] + D[i * 3 + 1]; Pp[i * 3 + 2] = P0[i * 3 + 2] + D[i * 3 + 2];
      const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2]; const s = sec(y); const front = z > s.cz; const c = [1, 1, 1];
      if (st.gogus === 'dar' && front) { const m = Math.exp(-(((y - B.bustH) / 6) ** 2)) * T.clamp(1 - Math.abs(x) / 16, 0, 1); ripple(i, 0.3 * m * Math.max(0, Math.sin(y * 1.6))); tint(c, 0.6 * m, 'dar'); }
      if (st.gogus === 'bol') { const m = Math.exp(-(((y - (B.bustH - 4)) / 8) ** 2)); ripple(i, 0.55 * m * Math.max(0, Math.sin(Math.atan2(z - s.cz, x) * 9))); tint(c, 0.25 * m, 'bol'); }
      if (st.bel === 'dar') { const m = Math.exp(-(((y - B.waistH) / 5) ** 2)); ripple(i, 0.28 * m * Math.max(0, Math.sin(y * 1.9))); tint(c, 0.55 * m, 'dar'); }
      if (st.bel === 'bol') { const m = Math.exp(-(((y - B.waistH) / 7) ** 2)); ripple(i, 0.7 * m * Math.max(0, Math.sin(Math.atan2(z - s.cz, x) * 8 + 0.5))); tint(c, 0.25 * m, 'bol'); }
      if (st.omuz === 'cekme') { // omuz ucundan koltuk altına çapraz kırışık
        const u = (B.shTip.y - y) / Math.max(1, B.shTip.y - B.armpitH); const v = Math.abs(x) - T.lerp(B.shTip.x - 4, ext(B.armpitH) - 3, u);
        if (u > 0 && u < 1.1 && v > -9 && v < 1) { const m = Math.sin(Math.PI * T.clamp(u, 0, 1)) * sstep(-9, -4, v); ripple(i, 0.45 * m * Math.max(0, Math.sin((Math.abs(x) * 0.9 + y * 0.9)))); tint(c, 0.45 * m, 'dar'); } }
      Cc[i * 3] = c[0]; Cc[i * 3 + 1] = c[1]; Cc[i * 3 + 2] = c[2];
    }
    // 4) kesim alanı: f >= 0 kalır
    const neckY = B.neckSide.y - 1.2; const frontDrop = 7, backDrop = 2; const neckW = B.neckSide.x + 2.2;
    const F = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2]; const s = sec(Math.min(y, B.armpitH)); const front = z > s.cz;
      let f = y - o.hemY;
      f = Math.min(f, armF(i) - 0.4);
      // yaka oyuntusu: önde U, arkada sığ
      const q = T.clamp(Math.abs(x) / neckW, 0, 1); const yl = neckY - (front ? frontDrop : backDrop) * Math.sqrt(Math.max(0, 1 - q * q));
      f = Math.min(f, yl - y);
      F[i] = f;
    }
    // 5) üçgen kırpma (temiz kenar)
    const outP = [], outC = [], outN = [], tri = []; const vmap = new Map();
    const addV = (i) => { let j = vmap.get(i); if (j == null) { j = outP.length / 3; vmap.set(i, j); outP.push(Pp[i * 3], Pp[i * 3 + 1], Pp[i * 3 + 2]); outC.push(Cc[i * 3], Cc[i * 3 + 1], Cc[i * 3 + 2]); } return j; };
    const addE = (i, j) => { const key = i < j ? i * 65536 + j : j * 65536 + i; let k = vmap.get(-1 - key); if (k == null) { const t = F[i] / (F[i] - F[j]); k = outP.length / 3; vmap.set(-1 - key, k); for (let d = 0; d < 3; d++) { outP.push(T.lerp(Pp[i * 3 + d], Pp[j * 3 + d], t)); outC.push(T.lerp(Cc[i * 3 + d], Cc[j * 3 + d], t)); } } return k; };
    for (let t = 0; t < I0.length; t += 3) {
      const v = [I0[t], I0[t + 1], I0[t + 2]]; const ins = v.map((i) => F[i] >= 0); const cnt = ins.filter(Boolean).length;
      if (cnt === 0) continue; if (cnt === 3) { tri.push(addV(v[0]), addV(v[1]), addV(v[2])); continue; }
      const poly = []; for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3]; if (F[a] >= 0) poly.push(addV(a)); if ((F[a] >= 0) !== (F[b] >= 0)) poly.push(addE(a, b)); }
      for (let k = 1; k < poly.length - 1; k++) tri.push(poly[0], poly[k], poly[k + 1]);
    }
    let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(outC, 3)); geo.setIndex(tri); geo.computeVertexNormals();
    // 6) sınır halkaları -> biye/kıvırma tüpleri
    const ec = new Map(); for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e], b = tri[t + (e + 1) % 3]; const k = a < b ? a + ',' + b : b + ',' + a; ec.set(k, (ec.get(k) || 0) + 1); }
    const adj = new Map(); ec.forEach((c, k) => { if (c !== 1) return; const [a, b] = k.split(',').map(Number); (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); });
    const seen = new Set(); const loops = [];
    adj.forEach((_, s0) => { if (seen.has(s0)) return; const loop = [s0]; seen.add(s0); let prev = -1, cur = s0; for (;;) { const nx = (adj.get(cur) || []).find((q) => q !== prev && !seen.has(q)); if (nx == null) break; loop.push(nx); seen.add(nx); prev = cur; cur = nx; } if (loop.length > 10) loops.push(loop); });
    // 7) UV: silindirik, dikiş arka ortada (fermuar zaten orada)
    const nonI = geo.toNonIndexed(); const pa = nonI.attributes.position; const uvs = new Float32Array(pa.count * 2); const Rref = B.s.gogus / TAU;
    for (let t = 0; t < pa.count; t += 3) { const us = []; for (let e = 0; e < 3; e++) { const x = pa.getX(t + e), z = pa.getZ(t + e), y = pa.getY(t + e); const s = sec(Math.min(y, B.armpitH)); let a = Math.atan2(x, z - s.cz); us.push(a); uvs[(t + e) * 2 + 1] = y / 100; }
      const mn = Math.min(...us), mx = Math.max(...us); if (mx - mn > Math.PI) for (let e = 0; e < 3; e++) if (us[e] < 0) us[e] += TAU; for (let e = 0; e < 3; e++) uvs[(t + e) * 2] = us[e] * Rref / 100; }
    nonI.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const mat = o.mat.clone(); mat.vertexColors = true; mat.side = THREE.DoubleSide;
    const grp = new THREE.Group(); const m = new THREE.Mesh(nonI, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    const np = geo.attributes.normal;
    loops.forEach((L) => { const pts = L.map((j) => new THREE.Vector3(outP[j * 3] + np.getX(j) * 0.08, outP[j * 3 + 1], outP[j * 3 + 2] + np.getZ(j) * 0.08)); const step = Math.max(1, Math.floor(pts.length / 220)); const sp = pts.filter((_, i) => i % step === 0); const tb = tubeAlong(sp, 0.28, o.mat, true); if (tb) grp.add(tb); });
    // arka fermuar
    { const s = sec(B.waistH); const zp = []; const yA = neckY - backDrop - 0.3, yB = Math.max(o.hemY + 0.5, B.waistH - 2);
      for (let i = 0; i <= 20; i++) { const y = T.lerp(yA, yB, i / 20); let best = null, bd = 1e9; for (let j = 0; j < outP.length / 3; j++) { const dy = Math.abs(outP[j * 3 + 1] - y); if (dy > 1.2 || outP[j * 3 + 2] > sec(y).cz) continue; const d = Math.abs(outP[j * 3]) + dy * 0.3; if (d < bd) { bd = d; best = j; } } if (best != null) zp.push(new THREE.Vector3(0, y, outP[best * 3 + 2] - 0.12)); }
      const zm = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.mat.color || '#888').multiplyScalar(0.5), roughness: 0.6 }); const zt = tubeAlong(zp, 0.14, zm, false); if (zt) grp.add(zt);
      if (zp.length) { const pull = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.25), new THREE.MeshStandardMaterial({ color: '#b9b4aa', metalness: 0.8, roughness: 0.3 })); pull.position.copy(zp[0]).add(new THREE.Vector3(0, -1, -0.25)); grp.add(pull); } void s; }
    return grp;
  };
})();
