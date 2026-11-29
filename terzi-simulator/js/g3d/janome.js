'use strict';
/* JANOME 1522 — prosedürel 3D model (kılavuzdaki parça yerleşimine göre). Yerel birim cm; orijin taban ortası, +z kullanıcıya doğru. */
(function () {
  const T = window.T;
  const J = (T.Janome = {});
  J.COLORS = { RD: '#a3121f', GN: '#24703f', BL: '#1d3a73', DG: '#3f4348', PG: '#d06d94', LG: '#6fa77e' };
  J.PATTERNS = ['B/A', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'ilik'];
  J.PATTERN_INFO = { 'B/A': 'Düz dikiş (A: sol iğne, B: orta)', C: 'Zikzak', D: 'Üç adımlı zikzak (trikot)', E: 'Gizli baskı (kalın)', F: 'Gizli baskı (ince)', G: 'Örme dikişi', H: 'Dekoratif', I: 'Dekoratif', J: 'Dekoratif', K: 'Dekoratif', L: 'Dekoratif', ilik: 'Tek adımlı ilik' };
  // iğne düşüş noktası (yerel)
  J.NEEDLE = { x: -15, z: 4.2, bed: 7.05 };

  const dialTex = (labels, { bg = '#e9e6df', fg = '#2a2a2a', ring = true, big = false } = {}) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = bg; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill();
    if (ring) { x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.stroke(); }
    x.fillStyle = fg; x.font = `700 ${big ? 30 : 34}px "IBM Plex Sans", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    labels.forEach((l, i) => { const a = -Math.PI / 2 + i / labels.length * Math.PI * 2; x.fillText(l === 'ilik' ? '▯' : l, 128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); });
    x.fillStyle = 'rgba(0,0,0,0.15)'; x.beginPath(); x.arc(128, 128, 44, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  };
  const plateTex = () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 340; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 512, 340); g.addColorStop(0, '#d9dde1'); g.addColorStop(1, '#aeb4ba'); x.fillStyle = g; x.fillRect(0, 0, 512, 340);
    // 1 cm = 56 px; iğne x=170 (sol), yüz 1:1 plaka 9.1x6 cm
    const ppc = 56, nx = 170, ny = 170;
    x.fillStyle = '#2b2f33'; x.fillRect(nx - 28, ny - 10, 56, 20); // iğne yarığı
    x.fillStyle = '#111'; for (let i = -2; i <= 2; i++) { x.fillRect(nx - 40 + i * 18, ny + 30, 8, 60); x.fillRect(nx - 40 + i * 18, ny - 90, 8, 60); }
    x.strokeStyle = '#3a3f44'; x.fillStyle = '#3a3f44'; x.font = '600 18px Arial'; x.textAlign = 'center';
    [[1, '10'], [1.5, '15'], [2, '20']].forEach(([d, l]) => { const xx = nx + d * ppc; x.lineWidth = 2; x.beginPath(); x.moveTo(xx, 175); x.lineTo(xx, 340); x.stroke(); x.fillText(l, xx, 330); });
    [[0.95, '3/8'], [1.27, '4/8'], [1.59, '5/8'], [1.9, '6/8']].forEach(([d, l]) => { const xx = nx + d * ppc; x.lineWidth = 1.5; x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx, 160); x.stroke(); x.font = '600 14px Arial'; x.fillText(l, xx, 18); });
    x.beginPath(); x.moveTo(nx + 1.6 * ppc - 24, 300); x.lineTo(nx + 1.6 * ppc + 60, 300); x.stroke(); // köşe kılavuzu
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  };
  const tensionTex = () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#e8e4dc'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#222'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= 9; i++) x.fillText(String(i), 25 + i * 51, 34);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; return t;
  };

  J.build = () => {
    const grp = new THREE.Group(); grp.name = 'janome';
    const col = J.COLORS[(T.S.settings && T.S.settings.renk) || 'RD'] || J.COLORS.RD;
    const white = new THREE.MeshPhysicalMaterial({ color: '#e9e6e0', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 });
    const accent = (J.accentMat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
    const grey = new THREE.MeshStandardMaterial({ color: '#c9c6bf', roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.5 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#e6e9ec', metalness: 1, roughness: 0.12 });
    const steel = new THREE.MeshStandardMaterial({ color: '#b8bec4', metalness: 1, roughness: 0.28 });
    const hot = (J.hot = {});
    const add = (m, name, parent = grp) => { m.castShadow = true; m.receiveShadow = true; if (name) { m.userData.hot = name; hot[name] = m; } parent.add(m); return m; };
    const rb = (w, h, d, r, mat, x, y, z, name, parent) => { const m = new THREE.Mesh(new THREE.RoundedBoxGeometry(w, h, d, 4, r), mat); m.position.set(x, y, z); return add(m, name, parent); };
    const cy = (r, h, mat, x, y, z, axis = 'y', name, seg = 32, parent) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return add(m, name, parent); };

    // gövde
    const shell = (J.shellParts = []); const sh = (m) => { shell.push(m); return m; };
    sh(rb(18, 7, 17, 1.6, white, 12.5, 3.5, 0));                    // sağ taban
    sh(rb(24, 6.4, 9, 1.8, white, -9, 3.6, 0.5, 'serbestKol'));      // serbest kol
    sh(rb(12.5, 20, 16, 2.2, white, 15, 16, 0));                    // sütun
    sh(rb(42, 9.5, 12.5, 3.2, white, 0, 23.5, -0.5));               // üst kol
    sh(rb(12, 11.5, 14.5, 2.4, white, -15, 22.75, 0.2));            // kafa
    // renkli ön panel
    sh(rb(27.5, 7.4, 0.6, 0.3, accent, 4.2, 23.5, 5.95));
    sh(rb(11, 12, 0.6, 0.3, accent, 15, 12.5, 8.05));
    // uzatma tablası (aksesuar kutusu)
    const ext = (J.ext = new THREE.Group()); grp.add(ext);
    rb(25, 6.9, 18.5, 1.6, white, -9, 3.45, 0, 'uzatmaTablasi', ext);
    rb(24.6, 0.4, 2, 0.2, accent, -9, 5.2, 9.25, null, ext);
    // çağanoz bölgesi: serbest kolun önünde açıklık, çağanoz halkası, masura mekiği (önden takılır)
    const hk = (J.hookArea = new THREE.Group()); hk.position.set(-15, 3.4, 5.0); grp.add(hk);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(2.35, 40), new THREE.MeshStandardMaterial({ color: '#0e0f11', roughness: 0.9 })); hole.position.z = 0.02; hk.add(hole);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.12, 8, 40), grey); rim.position.z = 0.04; hk.add(rim);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.2, 10, 40, Math.PI * 1.7), steel); hook.position.z = 0.25; hook.rotation.z = 0.9; add(hook, 'cagnoz', hk);
    const race = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.1, 8, 40), steel); race.position.z = 0.15; hk.add(race);
    // masura mekiği: açık tarafı içeride, kapalı yüzünde mandal; üstte boynuz
    const bc = (J.bobbinCase = new THREE.Group()); hk.add(bc); J.bcHome = new THREE.Vector3(0, 0, 0.55);
    cy(1.2, 0.9, steel, 0, 0, 0, 'z', 'masuraKutusu', 32, bc);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshStandardMaterial({ color: '#9aa1a8', metalness: 1, roughness: 0.35 })); face.position.z = 0.46; add(face, 'masuraKutusu', bc);
    rb(0.55, 1.7, 0.25, 0.1, dark, 0, -0.05, 0.6, 'masuraKutusu', bc);              // mandal
    cy(0.22, 0.5, chrome, 0, 0, 0.55, 'z', null, 16, bc);                            // orta pim
    const horn = rb(0.45, 1.3, 0.35, 0.12, steel, 0.35, 1.55, -0.15, 'masuraKutusu', bc); horn.rotation.z = -0.35; // boynuz
    rb(0.18, 1.6, 0.7, 0.05, chrome, 1.22, -0.2, 0, null, bc);                     // gerginlik yayı
    J.bobbinInCase = cy(1.0, 0.75, new THREE.MeshStandardMaterial({ color: '#c8343a', roughness: 0.75 }), 0, 0, -0.12, 'z', null, 28, bc);
    J.caseTail = cy(0.03, 3, new THREE.MeshStandardMaterial({ color: '#c8343a' }), 1.3, -1.6, 0.2, 'y', null, 6, bc);
    // çağanoz kapağı: kapalıyken bölgeyi örter, alttan menteşeli öne açılır
    const hc = (J.hookCover = new THREE.Group()); hc.position.set(-15, 0.5, 6.25); grp.add(hc);
    rb(7, 5.4, 0.5, 0.4, grey, 0, 2.7, 0, 'mekikKapagi', hc);
    rb(1.6, 0.4, 0.4, 0.15, dark, 0, 5.1, 0.25, 'mekikKapagi', hc);
    // iğne plakası + besleme dişleri
    const plate = new THREE.Mesh(new THREE.BoxGeometry(512 / 56, 0.14, 340 / 56), [steel, steel, new THREE.MeshStandardMaterial({ map: plateTex(), metalness: 0.85, roughness: 0.3 }), steel, steel, steel]);
    plate.position.set(J.NEEDLE.x + (512 / 56) / 2 - 170 / 56, J.NEEDLE.bed - 0.07, J.NEEDLE.z); add(plate, 'ignePlakasi');
    J.plate = plate;
    // gerginlik tekerleği (kafanın üst önü)
    const tw = (J.tensionWheel = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.3, 40), [new THREE.MeshStandardMaterial({ map: tensionTex(), roughness: 0.5 }), grey, grey]));
    tw.rotation.z = Math.PI / 2; tw.position.set(-11.2, 28.0, 4.3); add(tw, 'gerginlik');
    // iplik kolu yuvası ve kanallar
    [rb(1.2, 8, 0.4, 0.2, dark, -12.2, 23, 7.45), rb(0.9, 9, 0.4, 0.2, dark, -9.6, 22.5, 7.45), rb(0.9, 6, 0.4, 0.2, dark, -14.6, 20.5, 7.45)].forEach((m) => { m.userData.slot = true; });
    const tl = (J.takeUp = new THREE.Group()); grp.add(tl);
    rb(1.6, 0.9, 1.6, 0.3, steel, 0, 0, 0, 'iplikKolu', tl); cy(0.25, 0.4, dark, -0.4, 0, 0.6, 'z', null, 12, tl);
    tl.position.set(-12.2, 23, 7.8);
    // gerginlik yayı tutucusu (U dönüşü)
    const cs = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.15, 8, 16, Math.PI), steel); cs.rotation.z = Math.PI; cs.position.set(-10.1, 18.3, 7.6); add(cs, 'yayTutucu');
    // ön kapak altı LED
    const led = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ color: '#fff7e0' })); led.rotation.x = Math.PI / 2; led.position.set(-15, 16.9, 2.5); grp.add(led); J.led = led;
    const ledL = new THREE.SpotLight('#fff3dd', 0.9, 40, 0.8, 0.6, 1.5); ledL.position.set(-15, 16.8, 3); ledL.target.position.set(-15, 0, 4); grp.add(ledL, ledL.target);
    // iğne mili, iğne kelepçesi, iğne
    const nb = (J.needleBar = new THREE.Group()); grp.add(nb);
    cy(0.32, 8, chrome, 0, 4, 0, 'y', 'igneMili', 16, nb);
    rb(1, 0.9, 0.9, 0.2, steel, 0, 0, 0, null, nb);
    cy(0.35, 0.9, steel, 0.9, 0.1, 0, 'x', 'igneVidasi', 16, nb);
    J.needleMesh = cy(0.055, 3.6, chrome, 0, -2.1, 0, 'y', 'igne', 10, nb);
    const ig = rb(0.6, 0.5, 0.3, 0.1, steel, -0.3, 1.1, 0.5, 'igneMiliKilavuzu', nb);
    nb.position.set(J.NEEDLE.x, 12, J.NEEDLE.z);
    // baskı ayağı mili + ayak (zikzak ayağı A)
    const pf = (J.foot = new THREE.Group()); grp.add(pf);
    cy(0.3, 12, chrome, 0.6, 6.5, -0.6, 'y', null, 12, pf);
    rb(1.2, 1.6, 1.0, 0.25, steel, 0.6, 1.2, -0.3, null, pf);
    const sole = new THREE.Shape(); sole.moveTo(-1, -1.4); sole.lineTo(1.3, -1.4); sole.lineTo(1.3, 1.6); sole.quadraticCurveTo(1.3, 2.3, 0.6, 2.3); sole.lineTo(-0.7, 2.3); sole.quadraticCurveTo(-1, 2.3, -1, 1.6); sole.lineTo(-1, -1.4);
    const footM = new THREE.Mesh(new THREE.ExtrudeGeometry(sole, { depth: 0.28, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }), steel); footM.rotation.x = Math.PI / 2; footM.position.set(0, 0.32, 0); add(footM, 'baskiAyagi', pf);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.3), dark); slot.position.set(0, 0.06, 0); pf.add(slot);
    pf.position.set(J.NEEDLE.x, J.NEEDLE.bed, J.NEEDLE.z);
    // ayak kaldırma kolu (arkada)
    const lifter = (J.lifter = new THREE.Group()); lifter.position.set(-15, 18.5, -7.2); grp.add(lifter);
    rb(0.8, 4, 0.8, 0.3, dark, 0, -1.8, -0.4, 'ayakKaldirici', lifter);
    // iplik geçirici ve ilik kolu (iğnenin solunda)
    const th = (J.threader = new THREE.Group()); th.position.set(-16.6, 17.5, 5.2); grp.add(th);
    rb(0.5, 3, 0.5, 0.2, steel, 0, -1.5, 0, null, th); rb(1.2, 0.8, 0.8, 0.3, dark, 0, -3, 0.2, 'iplikGecirici', th);
    const bh = (J.bhLever = new THREE.Group()); bh.position.set(-18.4, 17.2, 4.6); grp.add(bh);
    rb(0.6, 3.5, 0.6, 0.2, dark, 0, -1.7, 0, 'ilikKolu', bh); rb(1.4, 0.7, 0.9, 0.3, accent, 0, -3.5, 0.2, null, bh);
    // sol yan: ayak basınç düğmesi, iplik kesici
    cy(1.3, 0.9, grey, -21.4, 25.5, 0, 'x', 'basincDugmesi', 24);
    rb(0.4, 1.4, 1.6, 0.15, steel, -21.2, 18.2, 3.5, 'iplikKesici');
    // sütun önü düğmeler
    const mkDial = (r, labels, x, y, z, name, big) => { const g = new THREE.Group(); g.position.set(x, y, z); grp.add(g); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 1.6, 48), [grey, new THREE.MeshStandardMaterial({ map: dialTex(labels, { big }), roughness: 0.45 }), grey]); m.rotation.x = Math.PI / 2; add(m, name, g); const knob = rb(r * 0.45, r * 1.3, 0.8, 0.3, grey, 0, 0, 1.1, null, g); knob.userData.hot = name; return g; };
    J.dialPattern = mkDial(3.6, J.PATTERNS, 15, 12.5, 9.2, 'desenDugmesi', true);
    J.dialLen = mkDial(2.2, ['0', '1', '2', '3', '4', 'S.S.'], 11.8, 22.4, 7.1, 'boyDugmesi');
    J.dialWidth = mkDial(2.2, ['0', '1', '2', '3', '4', '5'], 17.4, 22.4, 7.1, 'enDugmesi');
    // ayar işaretleri
    [[15, 16.6, 9.2], [11.8, 25, 7.1], [17.4, 25, 7.1]].forEach(([x, y, z]) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), dark); d.position.set(x, y, z); grp.add(d); });
    // geri dikiş kolu
    const rev = (J.revLever = new THREE.Group()); rev.position.set(19.2, 7.5, 8.2); grp.add(rev);
    rb(1.4, 2.6, 1.2, 0.4, grey, 0, 1.3, 0, 'geriKolu', rev);
    // volan
    const hw = (J.wheel = new THREE.Group()); hw.position.set(22.6, 21.5, 0); grp.add(hw);
    cy(6.2, 2.4, white, 0, 0, 0, 'x', 'volan', 48, hw); cy(6.35, 1.6, new THREE.MeshStandardMaterial({ color: '#d8d4cc', roughness: 0.6 }), 0.4, 0, 0, 'x', null, 48, hw);
    rb(0.8, 1.4, 3.8, 0.3, grey, 1.3, 3.2, 0, null, hw);
    // üst: iplik kılavuzu, masura sarıcı, makara pimi, sap
    rb(1.6, 0.9, 1.0, 0.3, dark, -6, 28.6, -1, 'iplikKilavuzu');
    rb(1.2, 0.8, 0.8, 0.3, dark, 2, 28.6, -3.4, 'sariciKilavuzu');
    J.spindle = cy(0.35, 1.6, steel, 8.8, 29.2, -3.4, 'y', 'sariciMili', 12);
    J.stopper = rb(1.8, 0.8, 1.1, 0.3, grey, 12.2, 28.7, -3.4, 'sariciDurdurucu');
    J.spoolPin = cy(0.35, 5, grey, 16.5, 30.6, -3.2, 'y', 'makaraPimi', 12);
    J.spool = cy(1.9, 5.2, new THREE.MeshStandardMaterial({ color: '#7a1f2b', roughness: 0.75 }), 16.5, 31.3, -3.2, 'y', 'makara', 24);
    J.bobbinTop = cy(1.05, 1.1, new THREE.MeshStandardMaterial({ color: '#d6d0c4', roughness: 0.5, metalness: 0.4 }), 8.8, 29.4, -3.4, 'y', null, 24);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(8, 0.7, 10, 32, Math.PI), dark); handle.rotation.set(-Math.PI / 2 + 1.4, 0, 0); handle.position.set(3, 28.2, -1.5); handle.scale.set(1, 1, 0.35); add(handle); sh(handle);
    // sağ yan: güç düğmesi
    rb(1.8, 1.2, 0.5, 0.2, dark, 21.3, 4.5, 3, 'gucDugmesi');
    // iplik (görsel)
    J.threadMat = new THREE.MeshStandardMaterial({ color: '#7a1f2b', roughness: 0.8 });
    J.thread = null;

    J.group = grp; J.loadShell(); J.state = { wheel: 0, foot: 'down', rev: false, pattern: 0, len: 2.5, width: 0, tension: 4, ext: true, hook: false, threader: false, bh: false, spool: true, bobbinTop: false, spindleRight: false, caseIn: true };
    J.update();
    return J;
  };

  // Gerçek gövde: Sketchfab "AstraLux sewing machine" (slagperch3d, CC-BY 4.0). İğne bu modelin iğnesine hizalanır;
  // modelin sabit iğne/ayağı küçük bir kutuda gizlenir, Janome'nin hareketli parçaları ve düğmeleri gövde yüzeylerine taşınır.
  J.SHELL_OFF = { x: -3.5, y: -3.24, z: 3.85 };
  J.loadShell = () => {
    if (!T.Atelier || !T.Atelier.model) return;
    const grp = J.group; const O = J.SHELL_OFF;
    T.Atelier.model('sf/astralux', { w: 40, rot: -Math.PI / 2, x: O.x, y: O.y, z: O.z, parent: grp }).then((g) => {
      if (!g) return;
      // modelin iğne-ayak bölgesini gizleyen kırpma kutusu (Janome yerel koordinatı)
      const inv = { value: new THREE.Matrix4() }, bmin = { value: new THREE.Vector3(-16.7, 7.12, 1.6) }, bmax = { value: new THREE.Vector3(-13.3, 13.3, 6.9) };
      const on2 = (J.hookClipOn = { value: 0 }), min2 = { value: new THREE.Vector3(-17.7, 1.7, 11.5) }, max2 = { value: new THREE.Vector3(-12.3, 6.5, 18) };
      g.traverse((o) => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material]; mats.forEach((m) => {
        m.onBeforeCompile = (sh) => { sh.uniforms.uInv = inv; sh.uniforms.uMin = bmin; sh.uniforms.uMax = bmax; sh.uniforms.uOn2 = on2; sh.uniforms.uMin2 = min2; sh.uniforms.uMax2 = max2;
          sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          sh.fragmentShader = 'varying vec3 vWP; uniform mat4 uInv; uniform vec3 uMin; uniform vec3 uMax; uniform float uOn2; uniform vec3 uMin2; uniform vec3 uMax2;\n' + sh.fragmentShader.replace('void main() {', 'void main() { vec3 lp = (uInv * vec4(vWP, 1.0)).xyz; if (all(greaterThan(lp, uMin)) && all(lessThan(lp, uMax))) discard; if (uOn2 > 0.5) { vec2 d = (lp.xy - vec2(-15.0, 4.1)) / vec2(2.55, 2.55); if (dot(d, d) < 1.0 && lp.z > 11.5) discard; }'); };
        m.needsUpdate = true; });
        o.onBeforeRender = () => { inv.value.copy(grp.matrixWorld).invert(); }; });
      J.shellParts.forEach((m) => { m.material = m.material.clone(); m.material.visible = false; }); // gizli ama dokunulabilir
      grp.position.y -= O.y; // model tabanı masaya
      // parçaları gerçek gövdeye taşı
      const mv = (o, x, y, z) => { if (o) o.position.set(x, y, z); };
      mv(J.wheel, 17.4, 19.8, 3.85); J.wheel.scale.setScalar(0.5); J.wheel.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.visible = false; } });
      mv(J.hot.gucDugmesi, 14.75, 3, -0.2); J.hot.gucDugmesi.rotation.y = Math.PI / 2;
      mv(J.dialPattern, 10.2, 13.6, 9.0); J.dialPattern.scale.setScalar(0.8);
      mv(J.dialLen, 3.2, 21.6, 9.55); J.dialLen.scale.setScalar(0.8);
      mv(J.dialWidth, 8.2, 21.6, 9.55); J.dialWidth.scale.setScalar(0.8);
      mv(J.revLever, 12.6, 9.4, 9.2);
      const top = 26.75;
      mv(J.hot.iplikKilavuzu, -6, top - 0.15, 1.5);
      { // masura sarma kılavuzu: üstte, gerginlik diskli metal direk
        const old = J.hot.sariciKilavuzu; old.visible = false; old.userData.hot = null;
        const sg = new THREE.Group(); sg.position.set(2, top, -5.6); grp.add(sg);
        const chr = new THREE.MeshStandardMaterial({ color: '#dfe3e7', metalness: 1, roughness: 0.18 });
        const mk = (geo, y) => { const m = new THREE.Mesh(geo, chr); m.position.y = y; m.userData.hot = 'sariciKilavuzu'; m.castShadow = true; sg.add(m); return m; };
        mk(new THREE.CylinderGeometry(0.75, 0.9, 0.4, 24), 0.2); mk(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 12), 1.3);
        mk(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 24), 1.9); mk(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 24), 2.15);
        J.hot.sariciKilavuzu = sg.children[0];
        J.anchors = J.anchors || {}; J.anchors.sariciKilavuzu = new THREE.Vector3(2, top + 2.0, -5.6);
      }
      mv(J.spindle, 11.3, top + 1.6, -6.25); mv(J.stopper, 12.9, top - 0.3, -6.25); mv(J.bobbinTop, 11.3, top + 1.8, -6.25);
      mv(J.spoolPin, 6.3, top + 2.4, -6.25); mv(J.spool, 6.3, top + 3.0, -6.25);
      mv(J.tensionWheel, -8.4, 26.4, 6.6);
      J.takeUpZ = 9.75; J.takeUp.position.z = J.takeUpZ;
      grp.children.forEach((o) => { if (o.isMesh && o.userData.slot) o.position.z = 9.45; });
      if (J.hot.yayTutucu) J.hot.yayTutucu.position.set(-10.1, 18.3, 9.7);
      mv(J.lifter, -15, 17.6, -3.9);
      mv(J.hot.basincDugmesi, -19.9, 22.5, 0); mv(J.hot.iplikKesici, -19.8, 15.6, 3.5);
      mv(J.led, -15, 13.25, 3); 
      J.hookArea.position.set(-15, 4.1, 13.7); J.hookCover.position.set(-15, 1.1, 15.6);
      J.hookCover.children.forEach((m, i) => { if (i === 0) { m.scale.set(0.86, 0.85, 0.5); m.material = new THREE.MeshPhysicalMaterial({ color: '#e8e5e0', roughness: 0.4, clearcoat: 0.4 }); } else m.position.y = 4.55; });
      // uzatma tablası (aksesuar kutusu): serbest kolun önünü ve sol ucunu saran beyaz kapak; çıkarılınca çağanoz kapağı açığa çıkar
      J.ext.clear();
      const ew = new THREE.MeshPhysicalMaterial({ color: '#efede8', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.35 });
      const er = (w, h, d, r, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.RoundedBoxGeometry(w, h, d, 4, r), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.hot = 'uzatmaTablasi'; J.ext.add(m); return m; };
      er(18, 9.8, 1.5, 0.6, ew, -14.6, 1.75, 16.6);        // ön kapak
      er(1.6, 10.6, 14, 0.6, ew, -23.6, 2.1, 10.2);        // sol uç
      er(5.2, 0.6, 14, 0.25, ew, -21, 7.25, 10.2);         // üst şerit (plakanın solu)
      er(17.4, 0.35, 0.2, 0.1, J.accentMat, -14.6, 4.2, 17.4); // renk şeridi
      er(2.6, 0.5, 0.4, 0.2, new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.6 }), -9.5, 6.1, 17.3); // tutma girintisi
      J.hot.uzatmaTablasi = J.ext.children[0];
      J.extOff = { x: -22, z: 11 };
      J.bcOut = new THREE.Vector3(9, -6.85, 9); // çıkarılan masura mekiği: makinenin önünde masada
      J.spX = 11.3; J.pinY = top + 2.4;
      if (J.plate) J.plate.position.y += 0.06;
      J.shellLoaded = true; J.update(); J.refreshThread && J.refreshThread(); if (T.G3) T.G3.dirty = true;
    });
  };

  // durum -> dönüşümler
  J.update = () => {
    const s = J.state; if (!J.group) return;
    const k = (1 - Math.cos(s.wheel)) / 2; // 0 = iğne yukarıda
    J.needleBar.position.y = 13.2 - k * 3.1;
    J.takeUp.position.y = 25 - (1 - Math.cos(s.wheel + 0.5)) / 2 * 5.5;
    J.wheel.rotation.x = -s.wheel;
    J.foot.position.y = J.NEEDLE.bed + (s.foot === 'down' ? 0 : s.foot === 'up' ? 0.6 : 1.2);
    J.lifter.rotation.x = s.foot === 'down' ? 0 : s.foot === 'up' ? -0.6 : -1.0;
    J.revLever.position.y = s.rev ? 6.2 : 7.5;
    J.dialPattern.children[0].rotation.y = 0; J.dialPattern.rotation.z = (s.pattern / J.PATTERNS.length) * Math.PI * 2;
    const li = s.len === 'SS' ? 5 : s.len; J.dialLen.rotation.z = (li / 6) * Math.PI * 2;
    J.dialWidth.rotation.z = (s.width / 6) * Math.PI * 2;
    J.tensionWheel.rotation.x = -s.tension * 0.62;
    const eo = J.extOff || { x: -36, z: 14 }; J.ext.position.x = s.ext ? 0 : eo.x; J.ext.position.z = s.ext ? 0 : eo.z; J.ext.visible = s.extVisible !== false;
    J.hookCover.rotation.x = s.hook ? 1.45 : 0;
    if (J.hookClipOn) J.hookClipOn.value = s.hook ? 1 : 0;
    // masura mekiği: takılıyken yuvada; çıkarılınca öne alınır ve açık tarafı (masura) görünecek şekilde çevrilir
    if (s.caseIn !== false) { J.bobbinCase.position.copy(J.bcHome); J.bobbinCase.rotation.set(0, 0, 0); }
    else { J.bobbinCase.position.copy(J.bcOut || new THREE.Vector3(7, -2.9, 3.4)); J.bobbinCase.rotation.set(Math.PI / 2, 0, 0.5); } // masada, masura yukarı bakıyor
    J.caseTail.visible = s.caseIn !== false;
    J.threader.position.y = s.threader ? 16 : 17.5;
    J.bhLever.position.y = s.bh ? 15.8 : 17.2;
    J.spool.visible = !!s.spool; J.spoolPin.position.y = J.pinY != null ? J.pinY - (s.spool ? 0 : 1.2) : (s.spool ? 30.6 : 29);
    J.bobbinTop.visible = !!s.bobbinTop; const sx = J.spX != null ? J.spX : 8.8; J.bobbinTop.position.x = s.spindleRight ? sx + 1 : sx; J.spindle.position.x = s.spindleRight ? sx + 1 : sx;
    if (J.bobbinTop.visible) J.bobbinTop.scale.set(0.6 + 0.4 * (s.bobbinFill || 0), 1, 0.6 + 0.4 * (s.bobbinFill || 0));
    if (T.G3) T.G3.dirty = true;
  };
  J.setColor = (code) => { if (J.accentMat) { J.accentMat.color.set(J.COLORS[code] || J.COLORS.RD); if (T.G3) T.G3.dirty = true; } };

  // iplik yolu çapaları (yerel), anlık konumlara göre
  J.anchor = (name) => {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    switch (name) {
      case 'makara': { const p = J.spool.position; return V(p.x, p.y + 1.4, p.z); }
      case 'iplikKilavuzu': { const p = J.hot.iplikKilavuzu.position; return V(p.x, p.y + 0.5, p.z); }
      case 'disk': { const p = J.tensionWheel.position; return V(p.x + 1.6, p.y - 1.8, p.z + 1.2); }
      case 'yay': { const p = J.hot.yayTutucu.position; return V(p.x, p.y - 0.5, p.z + 0.2); }
      case 'kol': return V(-12.6, J.takeUp.position.y, J.takeUp.position.z + 0.6);
      case 'kilavuz2': return V(J.NEEDLE.x - 0.3, J.needleBar.position.y + 1.1, J.NEEDLE.z + 0.8);
      case 'igne': return V(J.NEEDLE.x, J.needleBar.position.y - 3.4, J.NEEDLE.z + 0.2);
      case 'uc': return V(J.NEEDLE.x + 0.4, J.NEEDLE.bed + 0.1, J.NEEDLE.z - 4);
      case 'sariciKilavuzu': { if (J.anchors && J.anchors.sariciKilavuzu) return J.anchors.sariciKilavuzu.clone(); const p = J.hot.sariciKilavuzu.position; return V(p.x, p.y + 0.5, p.z); }
      case 'bobin': { const p = J.bobbinTop.position; return V(p.x, p.y, p.z); }
      default: return null;
    }
  };
  J.setThread = (names) => {
    if (J.thread) { J.group.remove(J.thread); J.thread.geometry.dispose(); J.thread = null; }
    const pts = names.map((n) => J.anchor(n)).filter(Boolean);
    if (pts.length < 2) { if (T.G3) T.G3.dirty = true; return; }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
    J.thread = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 24, 0.07, 6, false), J.threadMat);
    J.group.add(J.thread); J.threadNames = names; if (T.G3) T.G3.dirty = true;
  };
  J.refreshThread = () => { if (J.threadNames) J.setThread(J.threadNames); };
  // dünya koordinatında iğne noktası
  J.needleWorld = () => J.group.localToWorld(new THREE.Vector3(J.NEEDLE.x, J.NEEDLE.bed, J.NEEDLE.z));
  J.hotList = () => { const out = []; if (J.group) J.group.traverse((o) => { if (o.isMesh && o.userData.hot) { for (let q = o; q; q = q.parent) if (!q.visible) return; out.push(o); } }); return out; };
})();
