'use strict';
/* 3D MÜŞTERİ — T.makeBody ölçülerinden parametrik vücut; mezura ve kumaş simülasyonu yardımcıları */
(function () {
  const T = window.T;
  const BD = (T.Body3D = {});
  const SKINS = ['#e3c3a5', '#d7b393', '#c69d7a', '#ad8160', '#8d6247'];

  // Kesit: yükseklik h'de yarım genişlik ve ön/arka derinlik
  BD.section = (B, h) => {
    if (B._sec) { const r = B._sec(h); if (r) return r; }
    let hw = B.halfW(h), dF = B.depth(h), dB = B.depth(h) * 0.95;
    const bt = Math.exp(-Math.pow((h - (B.hipH + 1)) / 7, 2)); dB += 3 * bt;
    const sw = Math.exp(-Math.pow((h - B.waistH) / 6, 2)); dB -= 1.2 * sw;
    if (h > B.bustH - 7 && h < B.bustH + 7) dF += 2.6 * Math.cos((h - B.bustH) / 7 * Math.PI / 2);
    if (h > B.armpitH) { // omuz kuşağı
      const t = T.clamp((h - B.armpitH) / Math.max(1, B.shTip.y - B.armpitH), 0, 1);
      hw = T.lerp(B.halfW(B.armpitH), B.shTip.x - 1, Math.sin(t * Math.PI / 2));
      dF = T.lerp(dF, 7.5, t); dB = T.lerp(dB, 8, t);
      if (h > B.shTip.y) { const u = T.clamp((h - B.shTip.y) / Math.max(1, B.neckSide.y - B.shTip.y), 0, 1); hw = T.lerp(B.shTip.x - 1, B.neckHalf + 0.5, u); dF = T.lerp(7.5, B.neckHalf * 0.9, u); dB = T.lerp(8, B.neckHalf, u); }
    }
    return { hw, dF, dB };
  };
  BD.surf = (B, h, t, scale = 1, add = 0) => { if (B._rad) { const r = B._rad(h, t); const sec = BD.section(B, h); if (r) return new THREE.Vector3(Math.cos(t) * (r * scale + add), 0, (sec.cz || 0) + Math.sin(t) * (r * scale + add)); } const p = BD.ringPoint(BD.section(B, h), t, scale); if (add) { const d = Math.hypot(p.x, p.z); } return p; };
  BD.ringPoint = (sec, t, scale = 1) => new THREE.Vector3(Math.cos(t) * sec.hw * scale, 0, (sec.cz || 0) + Math.sin(t) * (Math.sin(t) >= 0 ? sec.dF : sec.dB) * scale);

  // Genel süpürme (tüp) geometrisi: noktalar ve yarıçaplar
  const sweep = (pts, radii, seg = 20, zScale = 1) => {
    const curve = new THREE.CatmullRomCurve3(pts); const n = Math.max(12, pts.length * 10);
    const pos = [], idx = [], frames = curve.computeFrenetFrames(n, false);
    for (let i = 0; i <= n; i++) {
      const u = i / n; const p = curve.getPointAt(u); const r = radii(u);
      const N = frames.normals[i], Bn = frames.binormals[i];
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(p.x + (N.x * Math.cos(a) + Bn.x * Math.sin(a) * zScale) * r, p.y + (N.y * Math.cos(a) + Bn.y * Math.sin(a) * zScale) * r, p.z + (N.z * Math.cos(a) + Bn.z * Math.sin(a) * zScale) * r); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };

  BD.build = (B, opts = {}) => {
    const grp = new THREE.Group();
    const skinCol = opts.skin || SKINS[Math.abs(Math.round(B.s.gogus * 7 + B.s.boy)) % SKINS.length];
    const skin = new THREE.MeshPhysicalMaterial({ color: skinCol, roughness: 0.6, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd9c0'), side: THREE.DoubleSide });
    const suit = new THREE.MeshStandardMaterial({ color: opts.suitColor || '#3b4350', roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const meshes = [];
    const addM = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); meshes.push(m); return m; };
    // gövde
    const N = 56; const h0 = B.crotchH - 1, h1 = B.neckSide.y + 0.2; const rows = [];
    for (let h = h0; h <= h1 + 0.01; h += 1) rows.push(h);
    const pos = [], idx = [];
    rows.forEach((h) => { const sec = BD.section(B, h); for (let j = 0; j <= N; j++) { const t = j / N * Math.PI * 2; const p = BD.ringPoint(sec, t); pos.push(p.x, h, p.z); } });
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
    BD.torso = addM(tg, skin);
    // alt kapak
    const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 40), suit); cap.rotation.x = Math.PI / 2; const s0 = BD.section(B, h0); cap.scale.set(s0.hw, (s0.dF + s0.dB) / 2, 1); cap.position.y = h0; grp.add(cap);
    // mayo / astar
    if (!opts.pants) {
      const sp = [], si = []; const sRows = rows.filter((h) => h < B.bustH + 4);
      sRows.forEach((h) => { const sec = BD.section(B, h); for (let j = 0; j <= N; j++) { const t = j / N * Math.PI * 2; const p = BD.ringPoint(sec, t, 1.02); sp.push(p.x, h, p.z); } });
      for (let i = 0; i < sRows.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; si.push(a, a + 1, b, b, a + 1, b + 1); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
      addM(sg, suit);
    }
    // boyun ve baş
    addM(sweep([new THREE.Vector3(0, B.neckSide.y - 1, -0.5), new THREE.Vector3(0, B.chinH - 1, 0.3)], () => B.neckHalf * 0.95, 20, 1.05), skin);
    const head = addM(new THREE.SphereGeometry(1, 40, 30), skin); head.scale.set(8.2, 11, 9.4); head.position.set(0, B.s.boy - 11, 0.6);
    const hair = addM(new THREE.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: opts.hair || '#3a2a20', roughness: 0.7 })); hair.scale.set(8.7, 11.6, 10); hair.position.set(0, B.s.boy - 10.2, -0.3); hair.rotation.x = -0.35;
    // bacaklar
    const legMat = opts.pants ? new THREE.MeshStandardMaterial({ color: '#4b5262', roughness: 0.8, map: T.G3.tex('poly_wool_herringbone_d.jpg', { repeat: 3 }) }) : skin;
    [-1, 1].forEach((sg) => {
      const cx = sg * B.halfW(B.hipH) * 0.5; const tw = B.halfW(B.hipH) * 0.52;
      const ankle = opts.pants ? 1.5 : B.ankleH;
      const pts = [new THREE.Vector3(cx, B.crotchH + 7, -1), new THREE.Vector3(cx * 0.97, B.kneeH + 14, 0), new THREE.Vector3(cx * 0.92, B.kneeH, 0.6), new THREE.Vector3(cx * 0.9, B.kneeH - 14, -0.8), new THREE.Vector3(cx * 0.88, ankle + 2, -0.5)];
      const rad = (u) => opts.pants ? T.lerp(tw, 8.5, Math.min(1, u * 1.4)) : (u < 0.45 ? T.lerp(tw, 5.6, u / 0.45) : u < 0.7 ? T.lerp(5.6, 5.4, (u - 0.45) / 0.25) : T.lerp(5.4, 3.3, (u - 0.7) / 0.3));
      addM(sweep(pts, rad, 22, 1.05), legMat);
      if (!opts.pants) { const ft = addM(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: '#3a2d25', roughness: 0.5 })); ft.scale.set(4.2, 3.2, 12); ft.position.set(cx * 0.88, 2.6, 4); }
      else { const ft = addM(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.3 })); ft.scale.set(4.6, 3.4, 13); ft.position.set(cx * 0.88, 2.4, 6); }
    });
    // kollar
    [-1, 1].forEach((sg) => {
      const pts = [new THREE.Vector3(sg * (B.shTip.x - 2.5), B.shTip.y - 1.5, 0), new THREE.Vector3(sg * (B.halfW(B.waistH) + 6.5), B.waistH + 3, -1), new THREE.Vector3(sg * (B.halfW(B.hipH) + 6.5), B.hipH - 2, 1.2)];
      addM(sweep(pts, (u) => (u < 0.5 ? T.lerp(4.6, 3.5, u / 0.5) : T.lerp(3.5, 2.7, (u - 0.5) / 0.5)), 18, 1.05), skin);
      const hand = addM(new THREE.SphereGeometry(1, 18, 14), skin); hand.scale.set(2.4, 9, 4.2); hand.position.set(sg * (B.halfW(B.hipH) + 6.8), B.hipH - 9, 1.5);
    });
    grp.userData.meshes = meshes;
    return grp;
  };

  // mezura bandı (h yüksekliğinde, gerginlik t)
  let tapeTex = null;
  BD.tapeTexture = () => {
    if (tapeTex) return tapeTex;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 32; const x = c.getContext('2d');
    x.fillStyle = '#f2c230'; x.fillRect(0, 0, 1024, 32); x.fillStyle = '#2a2118';
    for (let i = 0; i < 100; i++) { const xx = i * 10.24; x.fillRect(xx, 0, 1, i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6); if (i % 10 === 0) { x.font = '700 12px Arial'; x.fillText(String(i), xx + 2, 28); } }
    tapeTex = new THREE.CanvasTexture(c); tapeTex.encoding = THREE.sRGBEncoding; tapeTex.wrapS = THREE.RepeatWrapping; return tapeTex;
  };
  BD.band = (B, h, t, { width = 1.6, color = null, neck = false } = {}) => {
    const N = 64; const pos = [], uv = [], idx = [];
    const loose = Math.max(0, 0.38 - t), tight = Math.max(0, t - 0.62);
    let circ = 0; let prev = null;
    for (let j = 0; j <= N; j++) {
      const a = j / N * Math.PI * 2; let sec = BD.section(B, h);
      if (neck) { const r = B.neckCirc(h) / (2 * Math.PI); sec = { hw: r * 1.05, dF: r, dB: r }; }
      const sc = 1.012 + loose * 0.09 - tight * 0.03;
      const p = neck ? BD.ringPoint(sec, a, sc) : BD.surf(B, h, a, sc, 0.3);
      const sag = loose * 10 * Math.max(0, -Math.sin(a)); // arkada sarkma
      if (prev) circ += p.distanceTo(prev); prev = p;
      pos.push(p.x, h - width / 2 - sag, p.z, p.x, h + width / 2 - sag, p.z); uv.push(circ / 100, 0, circ / 100, 1);
    }
    for (let j = 0; j < N; j++) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tex = BD.tapeTexture().clone(); tex.needsUpdate = true; tex.repeat.set(1, 1);
    const m = new THREE.Mesh(g, color ? new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: BD.tapeTexture(), roughness: 0.5, side: THREE.DoubleSide }));
    m.castShadow = true; return m;
  };
  BD.ribbon = (a, b, width = 1.4) => {
    const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); const n = new THREE.Vector3(0, 0, 1);
    const side = new THREE.Vector3().crossVectors(d, n).normalize().multiplyScalar(width / 2); const lift = new THREE.Vector3(0, 0, 0.6);
    const pos = [a.x - side.x, a.y - side.y, a.z + lift.z, a.x + side.x, a.y + side.y, a.z + lift.z, b.x - side.x, b.y - side.y, b.z + lift.z, b.x + side.x, b.y + side.y, b.z + lift.z];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, L / 100, 0, L / 100, 1], 2)); g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: BD.tapeTexture(), roughness: 0.5, side: THREE.DoubleSide }));
  };

  // ---------- Kumaş simülasyonu (Verlet) ----------
  // rings: [{h, C (hedef çevre)}] yukarıdan aşağı; pin: üst halka vücuda sabit
  BD.cloth = (B, rings, { N = 64, mat, frontShorten = 0, iters = 14, steps = 140 } = {}) => {
    const R = rings.length; const P = [], Pp = [], rest = [];
    const perimAt = (h) => { let sm = 0, pv = null; for (let k = 0; k <= 64; k++) { const q = BD.surf(B, h, k / 64 * Math.PI * 2, 1, 0); if (pv) sm += Math.hypot(q.x - pv.x, q.z - pv.z); pv = q; } return sm; };
    rings.forEach((r, i) => { const sec = BD.section(B, Math.max(r.h, B.crotchH)); const kr = r.C / (2 * Math.PI); const avg = B._rad ? perimAt(Math.max(r.h, B.crotchH)) / (2 * Math.PI) : (sec.hw + (sec.dF + sec.dB) / 2) / 2;
      for (let j = 0; j < N; j++) { const a = j / N * Math.PI * 2; const sc = Math.max(B._rad ? 1.0 : 1.02, kr / Math.max(1, avg)); const p = BD.surf(B, Math.max(r.h, B.crotchH), a, sc * (1 + (i ? (Math.random() - 0.5) * 0.03 : 0)), 0.5); p.y = r.h; P.push(p); Pp.push(p.clone()); } });
    const cons = [];
    const add = (a, b, L, k = 1, type = 0) => cons.push([a, b, L, k, type]);
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < N; j++) {
        const a = i * N + j, b = i * N + (j + 1) % N;
        add(a, b, rings[i].C / N, 1, 1);
        if (i < R - 1) { const dh = rings[i].h - rings[i + 1].h; const fr = Math.sin(j / N * Math.PI * 2) > 0.4 ? 1 - frontShorten : 1; add(a, a + N, dh * fr, 1, 2); add(a, (i + 1) * N + (j + 1) % N, Math.hypot(dh, rings[i].C / N), 0.5, 3); }
        if (i < R - 2) add(a, a + 2 * N, rings[i].h - rings[i + 2].h, 0.15, 4);
      }
    }
    const pinned = (i) => i < N;
    const collide = (p) => {
      if (B._rad && B._rad(p.y, 0)) {
        const sec = BD.section(B, p.y); const zz = p.z - (sec.cz || 0); const a = Math.atan2(zz, p.x); const r = B._rad(p.y, a); const d = Math.hypot(p.x, zz);
        if (r && d < r + 1.3) { const k = (r + 1.3) / Math.max(0.01, d); p.x *= k; p.z = (sec.cz || 0) + zz * k; }
      } else if (p.y > B.crotchH + 2) {
        const sec = BD.section(B, p.y); const zz = p.z - (sec.cz || 0); const a = Math.atan2(zz / (zz >= 0 ? sec.dF : sec.dB), p.x / sec.hw);
        const surf = BD.ringPoint(sec, a, 1.025); const rr = Math.hypot(p.x / sec.hw, zz / (zz >= 0 ? sec.dF : sec.dB));
        if (rr < 1.025) { p.x = surf.x; p.z = surf.z; }
      } else { // bacaklar arası: iki silindir
        [-1, 1].forEach((sg) => { const cx = sg * B.halfW(B.hipH) * 0.5; const r = B.halfW(B.hipH) * 0.5 + 0.4; const dx = p.x - cx, dz = p.z; const d = Math.hypot(dx, dz); if (d < r) { p.x = cx + dx / d * r; p.z = dz / d * r; } });
      }
    };
    const g = -0.06;
    for (let s = 0; s < steps; s++) {
      for (let i = N; i < P.length; i++) { const p = P[i], q = Pp[i]; const vx = (p.x - q.x) * 0.96, vy = (p.y - q.y) * 0.96, vz = (p.z - q.z) * 0.96; q.copy(p); p.x += vx; p.y += vy + g; p.z += vz; }
      for (let it = 0; it < iters; it++) {
        for (const [a, b, L, k] of cons) {
          const p = P[a], q = P[b]; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d = Math.hypot(dx, dy, dz) || 1e-6; const diff = (d - L) / d * 0.5 * k;
          if (!pinned(a)) { p.x += dx * diff; p.y += dy * diff; p.z += dz * diff; }
          if (!pinned(b)) { q.x -= dx * diff; q.y -= dy * diff; q.z -= dz * diff; }
        }
        for (let i = N; i < P.length; i++) collide(P[i]);
      }
    }
    // geometri + gerilim rengi
    const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i < R; i++) for (let j = 0; j <= N; j++) {
      const p = P[i * N + (j % N)]; pos.push(p.x, p.y, p.z); uv.push(j / N * rings[0].C / 100, -(rings[0].h - rings[i].h) / 100);
      const q = P[i * N + ((j + 1) % N)]; const st = p.distanceTo(q) / (rings[i].C / N);
      const red = T.clamp((st - 1.03) * 10, 0, 1); col.push(1, 1 - red * 0.3, 1 - red * 0.34);
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = mat.clone(); m.vertexColors = true; m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true;
    const strain = []; for (let i = 0; i < R; i++) { let mx = 0; for (let j = 0; j < N; j++) { const p = P[i * N + j], q = P[i * N + (j + 1) % N]; mx = Math.max(mx, p.distanceTo(q) / (rings[i].C / N)); } strain.push(mx); }
    mesh.userData.strain = strain;
    mesh.userData.topRing = P.slice(0, N).map((p) => p.clone()); mesh.userData.botRing = P.slice((R - 1) * N).map((p) => p.clone());
    return mesh;
  };
})();
