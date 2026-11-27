'use strict';
/* MANKEN MÜŞTERİ — Mixamo X Bot tabanlı statik gövde; müşterinin ölçülerine göre biçimlendirilir (cm, +z ön). */
(function () {
  const T = window.T;
  const H = (T.Human = { ready: false });
  const SKINS = ['#d9b79a', '#cfa889', '#bb9373', '#9c7458', '#7e5a43', '#e6c6aa'];
  let base = null;

  H.load = () => new Promise((resolve) => {
    if (!window.THREE || !THREE.GLTFLoader) return resolve(false);
    T.G3.blobURL('assets/models/xbot.glb').then((url) => new THREE.GLTFLoader().load(url, (g) => {
      try {
        g.scene.updateMatrixWorld(true);
        const bones = {}; g.scene.traverse((o) => { if (o.isBone) bones[o.name] = o; });
        const bpos = (n) => { const v = bones['mixamorig' + n].getWorldPosition(new THREE.Vector3()); return new THREE.Vector3(v.x * 100, v.y * 100, v.z * 100); };
        const take = (name) => {
          const m = g.scene.getObjectByName(name); const geo = m.geometry.index ? m.geometry : m.geometry;
          const pa = geo.attributes.position; const n = pa.count; const pos = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { pos[i * 3] = pa.getX(i) * 100; pos[i * 3 + 1] = pa.getY(i) * 100; pos[i * 3 + 2] = pa.getZ(i) * 100; }
          const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight; const boneNames = m.skeleton.bones.map((b) => b.name.replace('mixamorig', ''));
          const armL = new Float32Array(n), armR = new Float32Array(n), head = new Float32Array(n), legL = new Float32Array(n), legR = new Float32Array(n);
          for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
            const w = sw.getComponent ? sw.getComponent(i, k) : sw.array[i * 4 + k]; if (!w) continue; const bn = boneNames[si.getComponent ? si.getComponent(i, k) : si.array[i * 4 + k]] || '';
            if (/^LeftArm|^LeftForeArm|^LeftHand/.test(bn)) armL[i] += w; else if (/^LeftShoulder/.test(bn)) armL[i] += w * 0.35;
            if (/^RightArm|^RightForeArm|^RightHand/.test(bn)) armR[i] += w; else if (/^RightShoulder/.test(bn)) armR[i] += w * 0.35;
            if (/^Head|^Neck|Eye/.test(bn)) head[i] += w;
            if (/^LeftUpLeg|^LeftLeg|^LeftFoot|^LeftToe/.test(bn)) legL[i] += w; if (/^RightUpLeg|^RightLeg|^RightFoot|^RightToe/.test(bn)) legR[i] += w;
          }
          return { pos, index: geo.index ? geo.index.array.slice() : null, n, armL, armR, head, legL, legR };
        };
        // modelde sol/sağ: x çevrildiği için (önü +z) isimler ayna olur; kollar x işaretine göre ayrılacak
        base = { surf: take('Beta_Surface'), joint: take('Beta_Joints'), J: { armL: bpos('LeftArm'), armR: bpos('RightArm'), hips: bpos('Hips'), neck: bpos('Neck'), head: bpos('HeadTop_End'), upL: bpos('LeftUpLeg'), upR: bpos('RightUpLeg'), kneeL: bpos('LeftLeg'), kneeR: bpos('RightLeg') } };
        H.ready = true; resolve(true);
      } catch (e) { console.error(e); resolve(false); }
    }, undefined, () => resolve(false))).catch(() => resolve(false));
  });

  // ---------- biçimlendirme ----------
  const deform = (src, B, ctx) => {
    const { n } = src; const p = src.pos.slice(); const J = base.J;
    const s = ctx.s; // tekdüze ölçek
    // 1) kolları indir (T-poz -> kollar yanlarda)
    const down = 1.2; // radyan
    for (let i = 0; i < n; i++) {
      for (const side of ['L', 'R']) {
        const w = side === 'L' ? src.armL[i] : src.armR[i]; if (w < 0.01) continue;
        const Jp = side === 'L' ? J.armL : J.armR; const sg = Jp.x > 0 ? -1 : 1;
        const x = p[i * 3] - Jp.x, y = p[i * 3 + 1] - Jp.y; const a = sg * down; const c = Math.cos(a), sn = Math.sin(a);
        const nx = Jp.x + x * c - y * sn, ny = Jp.y + x * sn + y * c;
        p[i * 3] = T.lerp(p[i * 3], nx, Math.min(1, w)); p[i * 3 + 1] = T.lerp(p[i * 3 + 1], ny, Math.min(1, w));
      }
    }
    // 2) tekdüze ölçek + dikey yer işaretlerine göre yeniden eşleme
    for (let i = 0; i < n * 3; i++) p[i] *= s;
    const remapY = ctx.remapY;
    for (let i = 0; i < n; i++) p[i * 3 + 1] = remapY(p[i * 3 + 1]);
    // 3) gövde kesitlerini ölçülere uydur
    const bandScale = ctx.bandScale;
    for (let i = 0; i < n; i++) {
      const arm = Math.min(1, src.armL[i] + src.armR[i]); const hd = src.head[i]; const leg = Math.min(1, src.legL[i] + src.legR[i]);
      const y = p[i * 3 + 1]; let x = p[i * 3], z = p[i * 3 + 2];
      const bs = bandScale(y); if (!bs) continue;
      const wTorso = (1 - arm) * (1 - hd);
      if (wTorso > 0) {
        const kx = T.lerp(1, bs.sx, wTorso), kz = T.lerp(1, z >= bs.cz ? bs.szF : bs.szB, wTorso);
        let lx = x; if (leg > 0.3 && y < B.crotchH + 4) { lx = x; }
        x = lx * kx; z = bs.cz + (z - bs.cz) * kz;
      }
      if (arm > 0.2) { x += Math.sign(x) * ctx.armShift * Math.min(1, arm); }
      p[i * 3] = x; p[i * 3 + 2] = z;
    }
    return p;
  };

  // model bölgesinden kesit istatistikleri (bant: 1 cm)
  const bandsOf = (src, p, filter) => {
    const st = new Map();
    for (let i = 0; i < src.n; i++) {
      if (!filter(i)) continue; const y = Math.round(p[i * 3 + 1]); const x = p[i * 3], z = p[i * 3 + 2];
      let b = st.get(y); if (!b) { b = { hw: 0, zmax: -1e9, zmin: 1e9 }; st.set(y, b); }
      b.hw = Math.max(b.hw, Math.abs(x)); b.zmax = Math.max(b.zmax, z); b.zmin = Math.min(b.zmin, z);
    }
    return st;
  };

  H.build = (B, opts = {}) => {
    if (!H.ready) return null;
    const S = base.surf; const J = base.J;
    const modelH = J.head.y + 1.5; const s = B.s.boy / modelH;
    // kolsuz gövde filtresi
    const torsoF = (i) => S.armL[i] + S.armR[i] < 0.05 && S.head[i] < 0.5 && S.legL[i] + S.legR[i] < 0.5;
    // ön hesap: kolları indir + ölçekle (dikey eşleme yokken) -> model yer işaretleri
    const JN = base.joint;
    const torsoJ = (i) => JN.armL[i] + JN.armR[i] < 0.05 && JN.head[i] < 0.5 && JN.legL[i] + JN.legR[i] < 0.5;
    const both = (cfgX) => { const a = deform(S, B, cfgX), b = deform(JN, B, cfgX); const st1 = bandsOf(S, a, torsoF), st2 = bandsOf(JN, b, torsoJ); st2.forEach((v, k) => { const u = st1.get(k); if (!u) st1.set(k, v); else { u.hw = Math.max(u.hw, v.hw); u.zmax = Math.max(u.zmax, v.zmax); u.zmin = Math.min(u.zmin, v.zmin); } }); return st1; };
    const st0 = both({ s, remapY: (y) => y, bandScale: () => null, armShift: 0 });
    const ys = [...st0.keys()].sort((a, b) => a - b);
    const hipsY = J.hips.y * s, neckY = J.neck.y * s;
    const crotchM = Math.min(J.upL.y, J.upR.y) * s - 6;
    let waistM = hipsY + 15, hipM = hipsY - 4, bustM = hipsY + 35, mn = 1e9, mx = 0, mf = -1e9;
    ys.forEach((y) => { const b = st0.get(y); if (y > hipsY + 4 && y < hipsY + 30 && b.hw < mn) { mn = b.hw; waistM = y; } });
    ys.forEach((y) => { const b = st0.get(y); if (y > crotchM && y < waistM - 6 && b.hw > mx) { mx = b.hw; hipM = y; } });
    ys.forEach((y) => { const b = st0.get(y); if (y > waistM + 8 && y < neckY - 12 && b.zmax > mf) { mf = b.zmax; bustM = y; } });
    const pairs = [[-10, -10], [crotchM, B.crotchH], [hipM, B.hipH], [waistM, B.waistH], [bustM, B.bustH], [neckY, B.neckH - 0.5], [modelH * s, B.s.boy], [modelH * s + 50, B.s.boy + 50]];
    const remapY = (y) => { for (let k = 1; k < pairs.length; k++) { if (y <= pairs[k][0]) { const [a0, b0] = pairs[k - 1], [a1, b1] = pairs[k]; return b0 + (y - a0) / (a1 - a0) * (b1 - b0); } } return y; };
    // eşleme sonrası model kesitleri
    const st = both({ s, remapY, bandScale: () => null, armShift: 0 });
    // anahtar yükseklikler: göğüs, bel, basen -> hedef/model oranı (genişlik ve derinlik ayrı)
    const keyR = (y) => { let b = null; for (let d = 0; d <= 3 && !b; d++) b = st.get(Math.round(y) + d) || st.get(Math.round(y) - d); if (!b) return { sx: 1, szF: 1, szB: 1, cz: 0 };
      const cz = (b.zmax + b.zmin) / 2; const sec = T.Body3D.section(B, y);
      return { sx: T.clamp(sec.hw / b.hw, 0.78, 1.35), szF: T.clamp(sec.dF / Math.max(1, b.zmax - cz), 0.78, 1.45), szB: T.clamp(sec.dB / Math.max(1, cz - b.zmin), 0.78, 1.45), cz }; };
    const K = [[B.crotchH - 6, null], [B.hipH, keyR(B.hipH)], [B.waistH, keyR(B.waistH)], [B.bustH, keyR(B.bustH)], [B.armpitH + 4, null]];
    K[0][1] = { sx: T.lerp(1, K[1][1].sx, 0.6), szF: T.lerp(1, K[1][1].szF, 0.6), szB: T.lerp(1, K[1][1].szB, 0.6), cz: K[1][1].cz };
    K[4][1] = { sx: T.lerp(1, K[3][1].sx, 0.4), szF: 1, szB: 1, cz: K[3][1].cz };
    const keyAt = (y) => {
      if (y <= K[0][0]) return K[0][1]; if (y >= K[4][0]) return K[4][1];
      for (let k = 1; k < K.length; k++) if (y <= K[k][0]) { const [y0, a0] = K[k - 1], [y1, a1] = K[k]; const t = (1 - Math.cos(Math.PI * (y - y0) / (y1 - y0))) / 2; return { sx: T.lerp(a0.sx, a1.sx, t), szF: T.lerp(a0.szF, a1.szF, t), szB: T.lerp(a0.szB, a1.szB, t), cz: T.lerp(a0.cz, a1.cz, t) }; }
      return K[4][1];
    };
    const hipR = K[0][1];
    const bandScale = (y) => { if (y >= B.crotchH - 6) return keyAt(y); const t = T.clamp((B.crotchH - 6 - y) / Math.max(1, B.crotchH - B.kneeH), 0, 1); return { sx: T.lerp(hipR.sx, 1, t), szF: T.lerp(hipR.szF, 1, t), szB: T.lerp(hipR.szB, 1, t), cz: hipR.cz }; };
    const arm0 = st.get(Math.round(B.armpitH - 2)); const armShift = arm0 ? (T.Body3D.section(B, B.armpitH - 2).hw - arm0.hw) : 0;
    const ctx = { s, remapY, bandScale, armShift };
    const pS = deform(base.surf, B, ctx), pJ = deform(base.joint, B, ctx);
    // basen altı genişlik sınırı: uyluk üstü basenden geniş olmasın (etek oturuşu için)
    { const lim = new Map(); const scan = (pp, src) => { for (let i = 0; i < src.n; i++) { if (src.armL[i] + src.armR[i] > 0.05) continue; const y = Math.round(pp[i * 3 + 1]); if (y > B.hipH || y < B.kneeH) continue; lim.set(y, Math.max(lim.get(y) || 0, Math.abs(pp[i * 3]))); } };
      scan(pS, base.surf); scan(pJ, base.joint);
      let hipW = 0; for (let d = -2; d <= 2; d++) hipW = Math.max(hipW, lim.get(Math.round(B.hipH) + d) || 0);
      const kOf = (y) => { let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, lim.get(Math.round(y) + d) || 0); if (!m || !hipW) return 1; const allow = hipW * (y > B.crotchH ? 0.99 : T.lerp(0.99, 0.8, T.clamp((B.crotchH - y) / 20, 0, 1))); return Math.min(1, allow / m); };
      const apply = (pp, src) => { for (let i = 0; i < src.n; i++) { if (src.armL[i] + src.armR[i] > 0.05) continue; const y = pp[i * 3 + 1]; if (y > B.hipH || y < B.kneeH - 4) continue; pp[i * 3] *= kOf(y); } };
      apply(pS, base.surf); apply(pJ, base.joint); }
    const mk = (src, mat) => {
      const p = src === base.surf ? pS : pJ; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (src.index) g.setIndex(new THREE.BufferAttribute(src.index, 1));
      g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return { m, p };
    };
    const skinCol = opts.skin || SKINS[Math.abs(Math.round(B.s.gogus * 7 + B.s.boy * 3)) % SKINS.length];
    const skin = new THREE.MeshPhysicalMaterial({ color: skinCol, roughness: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.2, sheenColor: new THREE.Color('#ffe6d6') });
    const jointM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(skinCol).multiplyScalar(0.86), roughness: 0.5, clearcoat: 0.2 });
    const grp = new THREE.Group();
    const surf = mk(base.surf, skin), joint = mk(base.joint, jointM);
    grp.add(surf.m, joint.m);
    const meshes = [surf.m, joint.m];
    if (opts.pants) { // bacaklar pantolon renginde (köşe rengi)
      const g0 = surf.m.geometry; const n = g0.attributes.position.count; const col = new Float32Array(n * 3); const sk = new THREE.Color(skinCol), pc = new THREE.Color('#3f4655');
      for (let i = 0; i < n; i++) { const c = surf.p[i * 3 + 1] < B.waistH + 1 && base.surf.armL[i] + base.surf.armR[i] < 0.3 ? pc : sk; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g0.setAttribute('color', new THREE.BufferAttribute(col, 3)); skin.vertexColors = true; skin.color.set('#ffffff');
    }
    // görünen gövdeden kesit tablosu: mezura ve kumaş bu gövdeye otursun
    const secT = new Map(); const addSec = (pp, src) => { for (let i = 0; i < src.n; i++) { if (src.armL[i] + src.armR[i] > 0.05 || src.head[i] > 0.5) continue; const y = Math.round(pp[i * 3 + 1]); let e = secT.get(y); if (!e) { e = { hw: 0, zmax: -1e9, zmin: 1e9 }; secT.set(y, e); } e.hw = Math.max(e.hw, Math.abs(pp[i * 3])); e.zmax = Math.max(e.zmax, pp[i * 3 + 2]); e.zmin = Math.min(e.zmin, pp[i * 3 + 2]); } };
    addSec(surf.p, base.surf); addSec(joint.p, base.joint);
    grp.userData.section = (h) => { let a = null, w = 0; const acc = { hw: 0, zmax: 0, zmin: 0 }; for (let d = -2; d <= 2; d++) { const e = secT.get(Math.round(h) + d); if (e && e.hw > 1) { acc.hw += e.hw; acc.zmax += e.zmax; acc.zmin += e.zmin; w++; } } if (!w) return null; const cz = (acc.zmax + acc.zmin) / 2 / w; return { hw: acc.hw / w, dF: acc.zmax / w - cz, dB: cz - acc.zmin / w, cz }; };
    // açısal dış hat tablosu (her 1 cm, 72 açı): kumaş ve mezura gerçek gövdeye otursun
    const NA = 96; const rad = new Map();
    const addRad = (pp, src) => { for (let i = 0; i < src.n; i++) { if (src.armL[i] + src.armR[i] > 0.05 || src.head[i] > 0.5) continue; const y = Math.round(pp[i * 3 + 1]); const sec = grp.userData.section(y); if (!sec) continue; const x = pp[i * 3], z = pp[i * 3 + 2] - sec.cz; const r = Math.hypot(x, z); let ai = Math.round(((Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * NA) % NA; let row = rad.get(y); if (!row) { row = new Float32Array(NA); rad.set(y, row); } if (r > row[ai]) row[ai] = r; } };
    addRad(surf.p, base.surf); addRad(joint.p, base.joint);
    rad.forEach((row) => { for (let pass = 0; pass < 3; pass++) for (let k = 0; k < NA; k++) if (!row[k]) { const a1 = row[(k + NA - 1) % NA], a2 = row[(k + 1) % NA]; if (a1 || a2) row[k] = Math.max(a1, a2); } const cp = row.slice(); for (let k = 0; k < NA; k++) row[k] = Math.max(cp[k], (cp[(k + NA - 1) % NA] + cp[(k + 1) % NA]) / 2); });
    grp.userData.radius = (h, a) => { const y0 = Math.floor(h); let r0 = null; for (let d = 0; d < 3 && !r0; d++) r0 = rad.get(y0 - d) || rad.get(y0 + 1 + d); const r1 = rad.get(y0 + 1) || r0; if (!r0) return null; const t = h - y0; const ai = (((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * NA; const k0 = Math.floor(ai) % NA, k1 = (k0 + 1) % NA, u = ai - Math.floor(ai); const v0 = r0[k0] * (1 - u) + r0[k1] * u, v1 = r1[k0] * (1 - u) + r1[k1] * u; return v0 * (1 - t) + v1 * t; };
    grp.userData.meshes = meshes;
    return grp;
  };
})();
