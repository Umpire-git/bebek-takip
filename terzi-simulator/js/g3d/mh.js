'use strict';
/* MÜŞTERİ — MakeHuman (CC0) tabanlı gerçekçi insan: ölçülere göre şekillenir, saç/kıyafet uydurulur. Birim: cm, +z ön. */
(function () {
  const T = window.T;
  const MH = (T.MH = { ready: false });
  let D = null;
  const dec = (s, Type) => { if (!s) return new Type(0); const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Type(u.buffer); };
  const cache = new Map();
  const arr = (obj, key, Type) => { const k = obj; let c = cache.get(k); if (!c) { c = {}; cache.set(k, c); } if (!c[key]) c[key] = dec(obj[key], Type); return c[key]; };

  MH.load = () => fetch('assets/mh/mh.json').then((r) => r.json()).then((d) => { D = d; D.base = dec(d.pos, Float32Array); MH.ready = true; return true; }).catch((e) => { console.warn('MakeHuman yüklenemedi', e); return false; });

  const applyT = (pos, name, w) => { if (!w) return; const t = D.targets[name]; const I = arr(t, 'i', Uint16Array), Dd = arr(t, 'd', Int16Array); const k = w / 10000; for (let j = 0; j < I.length; j++) { const o = I[j] * 3; pos[o] += Dd[j * 3] * k; pos[o + 1] += Dd[j * 3 + 1] * k; pos[o + 2] += Dd[j * 3 + 2] * k; } };
  const loopLen = (pos, ids) => { let s = 0; for (let i = 1; i < ids.length; i++) { const a = ids[i - 1] * 3, b = ids[i] * 3; s += Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]); } return s * 10; };
  const vY = (pos, i) => pos[i * 3 + 1];
  const avgY = (pos, ids) => ids.reduce((s, i) => s + pos[i * 3 + 1], 0) / ids.length;

  const SKIN_F = ['young_lightskinned_female', 'young_lightskinned_female2', 'young_darkskinned_female', 'middleage_lightskinned_female'];
  const SKIN_M = ['young_lightskinned_male', 'young_darkskinned_male', 'middleage_lightskinned_male'];
  const HAIR_F = ['bob01', 'bob02', 'ponytail01', 'long01', 'braid01', 'afro01'];
  const HAIR_M = ['short02', 'short04'];
  const HAIR_COL = ['#3b2a20', '#5a3d27', '#1f1a17', '#8a6a45', '#b89060', '#4a2f22'];
  const texCache = {};
  const ltex = (f, srgb = true) => { if (!texCache[f]) { const t = new THREE.TextureLoader().load('assets/mh/' + f, () => { if (T.G3) T.G3.dirty = true; }); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.flipY = true; texCache[f] = t; } return texCache[f]; };

  // Manken: göğüs/kalça gibi anatomik ayrıntıları Taubin yumuşatmasıyla sil (şekil korunur, ayrıntı gider)
  let ADJ = null;
  const smoothForm = (cm, B, s, pos, y0) => {
    const NB = 13380;
    if (!ADJ) { const b = D.body; const vidx = arr(b, 'vidx', Uint16Array), idx = b.idx32 ? arr(b, 'idx', Uint32Array) : arr(b, 'idx', Uint16Array); const sets = Array.from({ length: NB }, () => new Set());
      for (let t = 0; t < idx.length; t += 3) { const a = vidx[idx[t]], c = vidx[idx[t + 1]], d = vidx[idx[t + 2]]; if (a >= NB || c >= NB || d >= NB) continue; sets[a].add(c).add(d); sets[c].add(a).add(d); sets[d].add(a).add(c); }
      ADJ = sets.map((st) => Int32Array.from(st)); }
    const M = D.measures; const L = (ids) => ids.reduce((q, i) => q + (pos[i * 3 + 1] - y0) * 10 * s, 0) / ids.length;
    const bust = L(M['bust-circ']), hip = L(M['hips-circ']), waist = L(M['waist-circ']), neck = L(M['neck-circ']); const sst = (a, b, x) => { const t = T.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const w = new Float32Array(NB);
    for (let i = 0; i < NB; i++) { const x = cm[i * 3], y = cm[i * 3 + 1], z = cm[i * 3 + 2];
      const chest = Math.exp(-(((y - bust) / 9) ** 2)) * T.clamp(1 - (Math.abs(x) - 11) / 6, 0, 1) * T.clamp(z / 4, 0, 1);
      const crotch = Math.exp(-(((y - (hip - 9)) / 8) ** 2)) * T.clamp(1 - (Math.abs(x) - 6) / 5, 0, 1);
      const torso = y > hip - 20 && y < bust + 25 ? 0.25 : 0;
      const head = sst(neck + 2, neck + 8, y); // yüz hatları silinsin: soyut manken başı
      w[i] = Math.min(1, Math.max(chest, crotch, torso, head)); }
    const tmp = new Float32Array(NB * 3);
    const step = (lam) => { for (let i = 0; i < NB; i++) { const n = ADJ[i]; if (!n.length || !w[i]) { tmp[i * 3] = cm[i * 3]; tmp[i * 3 + 1] = cm[i * 3 + 1]; tmp[i * 3 + 2] = cm[i * 3 + 2]; continue; } let sx = 0, sy = 0, sz = 0; for (let k = 0; k < n.length; k++) { const j = n[k]; sx += cm[j * 3]; sy += cm[j * 3 + 1]; sz += cm[j * 3 + 2]; } const f = lam * w[i]; tmp[i * 3] = cm[i * 3] + (sx / n.length - cm[i * 3]) * f; tmp[i * 3 + 1] = cm[i * 3 + 1] + (sy / n.length - cm[i * 3 + 1]) * f; tmp[i * 3 + 2] = cm[i * 3 + 2] + (sz / n.length - cm[i * 3 + 2]) * f; } cm.set(tmp.subarray(0, NB * 3), 0); };
    // göğüs: önden derinlik alanını Gauss ile bulanıklaştır (meme ucu gibi küçük ayrıntı gider, büyük form kalır)
    { const zone = []; for (let i = 0; i < NB; i++) { const x = cm[i * 3], y = cm[i * 3 + 1], z = cm[i * 3 + 2]; if (z > 0 && y > bust - 24 && y < bust + 16 && Math.abs(x) < 24) zone.push(i); }
      const sg = 3.2, nz = new Float32Array(zone.length);
      zone.forEach((i, a) => { const x = cm[i * 3], y = cm[i * 3 + 1]; let sw = 0, sz = 0; for (const j of zone) { const dx = cm[j * 3] - x, dy = cm[j * 3 + 1] - y; const d2 = dx * dx + dy * dy; if (d2 > 9 * sg * sg) continue; const ww = Math.exp(-d2 / (2 * sg * sg)); sw += ww; sz += ww * cm[j * 3 + 2]; } nz[a] = sz / sw; });
      zone.forEach((i, a) => { const x = Math.abs(cm[i * 3]), y = cm[i * 3 + 1]; const wb = T.clamp((22 - x) / 5, 0, 1) * Math.exp(-(((y - (bust - 4)) / 11) ** 4)) * T.clamp(cm[i * 3 + 2] / 4, 0, 1); cm[i * 3 + 2] += (nz[a] - cm[i * 3 + 2]) * wb; }); }
    for (let it = 0; it < 40; it++) { step(0.6); step(-0.62); }
    void waist;
  };

  // opts: { female, seed, outfit: 'sport'|'jeans', hair, skin }
  MH.build = (B, opts = {}) => {
    if (!MH.ready) return null;
    const female = opts.female !== false; const g = female ? 'female' : 'male';
    let seed = Math.abs(Math.round((B.s.gogus * 13.7 + B.s.boy * 7.1 + B.s.bel * 3.3 + (opts.seed || 0)) * 1000)); const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const skinName = opts.skin || (female ? SKIN_F : SKIN_M)[Math.floor(rnd() * (female ? SKIN_F : SKIN_M).length)];
    const dark = /dark/.test(skinName);
    const pos = new Float32Array(D.base);
    // makro: etnik + cinsiyet + kilo
    if (dark) applyT(pos, `african-${g}-young`, 1); else { const a = rnd() * 0.35; applyT(pos, `caucasian-${g}-young`, 1 - a); applyT(pos, `asian-${g}-young`, a); }
    const wf = T.clamp(((B.s.basen + B.s.bel) / 2 - (female ? 84 : 90)) / 22, -1, 1);
    applyT(pos, `universal-${g}-young-averagemuscle-averageweight`, 1 - Math.abs(wf));
    applyT(pos, `universal-${g}-young-averagemuscle-${wf > 0 ? 'maxweight' : 'minweight'}`, Math.abs(wf));
    if (B.s.karin) applyT(pos, 'stomach-pregnant-incr', 0.35);
    // boy: tekdüze ölçek (dm -> cm)
    let minY = 1e9, maxY = -1e9; for (let i = 0; i < D.nOrig; i++) { if (i > 13379) break; const y = pos[i * 3 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    const s = B.s.boy / ((maxY - minY) * 10);
    // ölçü çözümü (MakeHuman ölçü halkaları)
    const M = D.measures; const goals = [
      ['hips-circ', B.s.basen], ['waist-circ', B.s.bel], ['bust-circ', B.s.gogus], ['underbust-circ', B.s.gogus - (female ? 11 : 5)], ['neck-circ', B.s.boyun],
      ['napetowaist-dist', B.s.sirtBoyu], ['waisttohip-dist', B.s.belBasen], ['shoulder-dist', B.s.omuz],
    ];
    const W = {};
    for (let pass = 0; pass < 3; pass++) {
      goals.forEach(([m, goal]) => {
        const ids = M[m]; if (!ids) return; const tgt = goal / s; const cur = loopLen(pos, ids);
        const dir = tgt > cur ? 'incr' : 'decr'; const name = `${m}-${dir}`; const prev = W[name] || 0;
        applyT(pos, name, 0.2); const probe = loopLen(pos, ids); applyT(pos, name, -0.2);
        const slope = (probe - cur) / 0.2; if (Math.abs(slope) < 1e-4) return;
        let w = T.clamp(prev + (tgt - cur) / slope, 0, 1.6); applyT(pos, name, w - prev); W[name] = w;
      });
    }
    // cm'ye çevir, ayaklar zemine
    const cm = new Float32Array(pos.length); const y0 = minY;
    for (let i = 0; i < D.nOrig; i++) { cm[i * 3] = pos[i * 3] * 10 * s; cm[i * 3 + 1] = (pos[i * 3 + 1] - y0) * 10 * s; cm[i * 3 + 2] = pos[i * 3 + 2] * 10 * s; }
    if (opts.mannequin) smoothForm(cm, B, s, pos, y0);
    const grp = new THREE.Group(); const meshes = [];
    const outfit = opts.outfit || (female ? 'sport' : 'jeans');
    const mq = !!opts.mannequin; // terzi mankeni: mat plastik, saçsız, yüzsüz
    const clothes = mq ? (outfit === 'jeans' ? [female ? 'female_casualsuit01' : 'male_casualsuit01'] : []) : outfit === 'sport' ? ['female_sportsuit01', 'shoes01'] : [female ? 'female_casualsuit01' : 'male_casualsuit01', 'shoes01'];
    // giysi altında kalan gövde köşelerini gizle
    const noTopY = opts.noTop ? (pos[1491 * 3 + 1] - y0) * 10 * s - (B.s.sirtBoyu || 40) + 2 : null; // bel civarı (cm)
    const hidden = new Uint8Array(D.nOrig); clothes.forEach((c) => { const del = arr(D.proxies[c], 'del', Uint16Array); for (let k = 0; k < del.length; k++) { const i = del[k]; if (noTopY != null && (pos[i * 3 + 1] - y0) * 10 * s > noTopY) continue; hidden[i] = 1; } });
    // gövde
    { const b = D.body; const vidx = arr(b, 'vidx', Uint16Array), uv = arr(b, 'uv', Float32Array), idx = b.idx32 ? arr(b, 'idx', Uint32Array) : arr(b, 'idx', Uint16Array);
      const p = new Float32Array(vidx.length * 3); for (let i = 0; i < vidx.length; i++) { const o = vidx[i] * 3; p[i * 3] = cm[o]; p[i * 3 + 1] = cm[o + 1]; p[i * 3 + 2] = cm[o + 2]; }
      const keep = []; for (let t = 0; t < idx.length; t += 3) { if (hidden[vidx[idx[t]]] && hidden[vidx[idx[t + 1]]] && hidden[vidx[idx[t + 2]]]) continue; keep.push(idx[t], idx[t + 1], idx[t + 2]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(keep); geo.computeVertexNormals();
      const mat = mq ? new THREE.MeshPhysicalMaterial({ color: '#ece6dc', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }) : new THREE.MeshPhysicalMaterial({ map: ltex(D.skins[skinName]), roughness: 0.58, sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffd8c4') });
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); meshes.push(m);
      // gizlenmemiş tüm gövde (çarpışma tablosu için)
      grp.userData.fullPos = cm; }
    // vekil (proxy) uydurma
    const outer = [];
    const fitProxy = (name, matOpts) => {
      const P = D.proxies[name]; const refs = arr(P, 'refs', Uint16Array), w = arr(P, 'w', Float32Array), off = arr(P, 'off', Float32Array);
      const sc = { x: 1, y: 1, z: 1 }; ['x', 'y', 'z'].forEach((ax, k) => { const r = P.scale[ax]; if (r) sc[ax] = Math.abs(pos[r[0] * 3 + k] - pos[r[1] * 3 + k]) / r[2]; });
      const n = refs.length / 3; const pv = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { let v = 0; for (let r = 0; r < 3; r++) v += w[j * 3 + r] * pos[refs[j * 3 + r] * 3 + k]; v += off[j * 3 + k] * sc['xyz'[k]]; pv[j * 3 + k] = v; }
      const vidx = arr(P, 'vidx', Uint16Array), uv = arr(P, 'uv', Float32Array), idx = P.idx32 ? arr(P, 'idx', Uint32Array) : arr(P, 'idx', Uint16Array);
      const p = new Float32Array(vidx.length * 3); for (let i = 0; i < vidx.length; i++) { const o = vidx[i] * 3; p[i * 3] = pv[o] * 10 * s; p[i * 3 + 1] = (pv[o + 1] - y0) * 10 * s; p[i * 3 + 2] = pv[o + 2] * 10 * s; }
      let index = idx;
      if (P.kind === 'clothes' && noTopY != null) { const k2 = []; for (let t = 0; t < idx.length; t += 3) { if (p[idx[t] * 3 + 1] > noTopY && p[idx[t + 1] * 3 + 1] > noTopY && p[idx[t + 2] * 3 + 1] > noTopY) continue; k2.push(idx[t], idx[t + 1], idx[t + 2]); } index = k2; }
      if (P.kind === 'clothes' && name !== 'shoes01') { for (let i = 0; i < p.length; i += 3) if (noTopY == null || p[i + 1] <= noTopY) outer.push(p[i], p[i + 1], p[i + 2]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (Array.isArray(index)) geo.setIndex(index); else geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial(Object.assign({ map: P.tex ? ltex(P.tex) : null, roughness: 0.8, side: THREE.DoubleSide }, matOpts || {}));
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); return m;
    };
    clothes.forEach((c) => meshes.push(fitProxy(c)));
    const hair = opts.hair || (female ? HAIR_F : HAIR_M)[Math.floor(rnd() * (female ? HAIR_F : HAIR_M).length)];
    const hc = HAIR_COL[Math.floor(rnd() * HAIR_COL.length)];
    if (!mq) {
    fitProxy(hair, { alphaTest: 0.35, transparent: false, roughness: 0.6, color: new THREE.Color(hc).lerp(new THREE.Color('#ffffff'), 0.35) });
    fitProxy('eyebrow001', { alphaTest: 0.3, transparent: true, depthWrite: false, color: new THREE.Color(hc) });
    fitProxy('eyelashes01', { alphaTest: 0.3, transparent: true, depthWrite: false, color: new THREE.Color('#111') });
    fitProxy('low-poly', { roughness: 0.2 });
    } else fitProxy('low-poly', { map: null, color: new THREE.Color('#ece6dc'), roughness: 0.42 });
    // --- gövde ölçü verileri: yer işaretleri, kesit ve açısal dış hat tabloları ---
    const L = (ids) => avgY(cm, ids);
    B.bustH = L(M['bust-circ']); B.underH = L(M['underbust-circ']); B.waistH = L(M['waist-circ']); B.hipH = L(M['hips-circ']); B.neckH = L(M['neck-circ']);
    B.kneeH = L(M['knee-circ']); B.ankleH = L(M['ankle-circ']); B.napeH = vY(cm, 1491);
    const sh = 8274, ns = 7478; B.shTip = T.P(Math.abs(cm[sh * 3]), cm[sh * 3 + 1]); B.neckSide = T.P(Math.abs(cm[ns * 3]), cm[ns * 3 + 1]);
    B.backWidthH = B.napeH - 11; B.chestWidthH = B.napeH - 8.5;
    // bantlara ayır (1 cm), kolları boşluk yöntemiyle ayıkla
    const NB = 13380; const bands = new Map();
    const PX = new Float32Array(NB * 3 + outer.length); PX.set(cm.subarray(0, NB * 3)); PX.set(outer, NB * 3); const NP = PX.length / 3;
    for (let i = 0; i < NP; i++) { const y = Math.round(PX[i * 3 + 1]); let b = bands.get(y); if (!b) { b = []; bands.set(y, b); } b.push(i); }
    let crotch = B.hipH - 8; for (let y = Math.round(B.hipH); y > B.kneeH; y--) { const b = bands.get(y); if (!b) continue; if (b.some((i) => Math.abs(PX[i * 3]) < 0.8)) crotch = y; else break; }
    B.crotchH = crotch;
    let armpit = B.bustH + 6; const torsoExt = new Map();
    bands.forEach((b, y) => {
      const xs = [].concat(b, bands.get(y - 1) || [], bands.get(y + 1) || []).map((i) => Math.abs(PX[i * 3])).sort((a, c) => a - c); let ext = xs[xs.length - 1];
      if (y > B.crotchH && y < B.neckH) { const mx = xs[xs.length - 1]; for (let k = 1; k < xs.length; k++) if (xs[k] > 6 && xs[k] - xs[k - 1] > 3 && mx - xs[k] < 16) { ext = xs[k - 1]; if (y > armpit) armpit = y; break; } }
      torsoExt.set(y, ext);
    });
    B.armpitH = Math.min(armpit, B.shTip.y - 2);
    const NA = 96; const rad = new Map(); const secT = new Map();
    bands.forEach((b, y) => {
      const ext = torsoExt.get(y) + 0.3; let zmax = -1e9, zmin = 1e9, hw = 0;
      b.forEach((i) => { const x = PX[i * 3]; if (Math.abs(x) > ext) return; const z = PX[i * 3 + 2]; hw = Math.max(hw, Math.abs(x)); zmax = Math.max(zmax, z); zmin = Math.min(zmin, z); });
      if (!hw) return; const cz = (zmax + zmin) / 2; secT.set(y, { hw, dF: zmax - cz, dB: cz - zmin, cz });
      const row = new Float32Array(NA); b.forEach((i) => { const x = PX[i * 3]; if (Math.abs(x) > ext) return; const z = PX[i * 3 + 2] - cz; const r = Math.hypot(x, z); const ai = Math.round(((Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * NA) % NA; if (r > row[ai]) row[ai] = r; });
      for (let pass = 0; pass < 4; pass++) for (let k = 0; k < NA; k++) if (!row[k]) { const a1 = row[(k + NA - 1) % NA], a2 = row[(k + 1) % NA]; if (a1 || a2) row[k] = Math.max(a1, a2); }
      rad.set(y, row);
    });
    const secAt = (h) => { let a = { hw: 0, dF: 0, dB: 0, cz: 0 }, w = 0; for (let d = -1; d <= 1; d++) { const e = secT.get(Math.round(h) + d); if (e) { a.hw += e.hw; a.dF += e.dF; a.dB += e.dB; a.cz += e.cz; w++; } } return w ? { hw: a.hw / w, dF: a.dF / w, dB: a.dB / w, cz: a.cz / w } : null; };
    grp.userData.section = secAt;
    grp.userData.radius = (h, a) => { const y0_ = Math.floor(h); const r0 = rad.get(y0_) || rad.get(y0_ - 1) || rad.get(y0_ + 1); const r1 = rad.get(y0_ + 1) || r0; if (!r0) return null; const t = h - y0_; const ai = (((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * NA; const k0 = Math.floor(ai) % NA, k1 = (k0 + 1) % NA, u = ai - Math.floor(ai); return (r0[k0] * (1 - u) + r0[k1] * u) * (1 - t) + (r1[k0] * (1 - u) + r1[k1] * u) * t; };
    // mezura okuması = gerçek gövdenin dış çevresi (bant konveks gibi sarılır)
    const perim = (h) => { const r = grp.userData.radius; if (!rad.get(Math.round(h))) return null; let s2 = 0, prev = null, first = null; for (let k = 0; k <= 72; k++) { const a = k / 72 * Math.PI * 2; const rr = r(h, a); const p = [Math.cos(a) * rr, Math.sin(a) * rr]; if (prev) s2 += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; } return s2; };
    const oldCirc = B.circ; B.circ = (h) => { const v = perim(h); return v != null && h > B.crotchH && h < B.neckH ? v : oldCirc(h); };
    B.halfW = (h) => { const e = secAt(h); return e ? e.hw : 10; };
    // kabuk giysi: gövde yüzeyinin bir bölgesini normal boyunca dışarı it (bluz/üst giysi)
    grp.userData.shell = ({ yMin, yMax, neckDrop = 6, armGap = 1.5, offset, mat }) => {
      const b = D.body; const vidx = arr(b, 'vidx', Uint16Array), uv = arr(b, 'uv', Float32Array), idx = b.idx32 ? arr(b, 'idx', Uint32Array) : arr(b, 'idx', Uint16Array);
      const g0 = meshes[0].geometry; const P0 = g0.attributes.position;
      const full = new THREE.BufferGeometry(); full.setAttribute('position', P0); full.setIndex(new THREE.BufferAttribute(idx, 1)); full.computeVertexNormals(); const nor = full.attributes.normal;
      const ok = new Uint8Array(vidx.length);
      for (let i = 0; i < vidx.length; i++) { const x = P0.getX(i), y = P0.getY(i), z = P0.getZ(i); if (y < yMin || y > yMax) continue; const e = torsoExt.get(Math.round(y)); if (e != null && Math.abs(x) > e + 0.2 && y < B.shTip.y - 1) continue; if (Math.abs(x) > B.shTip.x - armGap) continue; if (y > B.neckH - neckDrop && z > 0 && Math.abs(x) < B.neckHalf + 3) continue; if (y > B.neckH - 2) continue; ok[i] = 1; }
      const keep = []; for (let t = 0; t < idx.length; t += 3) { const a = idx[t], c = idx[t + 1], d = idx[t + 2]; if (ok[a] && ok[c] && ok[d]) keep.push(a, c, d); }
      const pp = new Float32Array(vidx.length * 3); for (let i = 0; i < vidx.length; i++) { const o = offset(P0.getX(i), P0.getY(i), P0.getZ(i)); pp[i * 3] = P0.getX(i) + nor.getX(i) * o; pp[i * 3 + 1] = P0.getY(i) + nor.getY(i) * o * 0.3; pp[i * 3 + 2] = P0.getZ(i) + nor.getZ(i) * o; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(keep); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m;
    };
    grp.userData.torsoExt = (y) => torsoExt.get(Math.round(y));
    // tayt yardımcı ağı (MakeHuman helper-tights): vücudu saran temiz topoloji — üst giysiler buradan kesilir
    grp.userData.tights = () => { const tr = arr(D, 'tights', Uint16Array); const map = new Map(); const P2 = []; const I2 = [];
      const O2 = []; for (let k = 0; k < tr.length; k++) { const v = tr[k]; let j = map.get(v); if (j == null) { j = P2.length / 3; map.set(v, j); P2.push(cm[v * 3], cm[v * 3 + 1], cm[v * 3 + 2]); O2.push(v); } I2.push(j); }
      return { pos: new Float32Array(P2), idx: I2, orig: O2 }; };
    // temel (biçimlenmemiş) MakeHuman konumu, dm: kol/gövde ayrımı biçimden bağımsız yapılır
    grp.userData.base = D.base;
    grp.userData.meshes = meshes; grp.userData.mh = true;
    return grp;
  };
})();
