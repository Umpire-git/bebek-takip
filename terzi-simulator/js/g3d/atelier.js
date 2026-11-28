'use strict';
/* ATÖLYE — oda, mobilyalar ve istasyon konumları (cm) */
(function () {
  const T = window.T;
  const A = (T.Atelier = {});
  // istasyon çapaları
  A.CUT = { x: 0, y: 92, z: 0, W: 210, D: 115 };          // kesim masası üstü
  A.SEW = { x: 300, y: 76, z: -40 };                        // dikiş masası üstü (makine burada)
  A.IRON = { x: -330, y: 88, z: 230 };                       // ütü masası
  A.FIT = { x: -260, y: 0, z: -150 };                        // prova platformu (müşteri ayakları)
  A.HAND = { x: 70, y: 92, z: 20 };                         // el işi: kesim masasının sağ ucu

  const box = (w, h, d, mat, x, y, z, opts = {}) => {
    const g = opts.r ? new THREE.RoundedBoxGeometry(w, h, d, 4, opts.r) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = opts.cast !== false; m.receiveShadow = true; return m;
  };
  const cyl = (r1, r2, h, mat, x, y, z, seg = 24) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

  // Gerçek model yükleyici (Poly Haven CC0 / Sketchfab CC-BY, GLB). spec: { fit:[w,d,h] (eksen başına) | h | w, x, y, z, ry, then(g) }
  const gltfCache = {};
  A.model = (file, spec) => {
    const G = T.G3; if (!THREE.GLTFLoader) return Promise.resolve(null);
    if (!gltfCache[file]) gltfCache[file] = G.blobURL('assets/models/' + file + '.glb').then((url) => new Promise((res, rej) => new THREE.GLTFLoader().load(url, (g) => res(g.scene), undefined, rej)));
    return gltfCache[file].then((src) => {
      let obj = src.clone(true); obj.updateMatrixWorld(true);
      if (spec.node) { let pick = null; obj.traverse((o) => { if (!pick && spec.node.test(o.name)) pick = o; }); if (pick) { const m = pick.matrixWorld.clone(); pick.parent.remove(pick); pick.matrix.copy(m); pick.matrix.decompose(pick.position, pick.quaternion, pick.scale); obj = pick; } }
      if (spec.hide) { const del = []; obj.traverse((o) => { if (spec.hide.test(o.name)) del.push(o); }); del.forEach((o) => o.parent && o.parent.remove(o)); }
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = spec.cast !== false; o.receiveShadow = true; const m = o.material; if (m && m.map) m.map.anisotropy = 4; if (m && m.envMapIntensity !== undefined) m.envMapIntensity = 0.7; } });
      const inner = new THREE.Group(); inner.add(obj);
      let bb = new THREE.Box3().setFromObject(inner); let sz = bb.getSize(new THREE.Vector3());
      if (spec.rot) { inner.rotation.y = spec.rot; inner.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(inner); sz = bb.getSize(new THREE.Vector3()); }
      const outer = new THREE.Group(); outer.add(inner);
      if (spec.fit) inner.scale.set(spec.fit[0] / sz.x, spec.fit[2] / sz.y, spec.fit[1] / sz.z);
      else { const k = spec.h ? spec.h / sz.y : spec.w ? spec.w / Math.max(sz.x, sz.z) : 1; inner.scale.setScalar(k); }
      inner.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(inner); const c = b2.getCenter(new THREE.Vector3());
      inner.position.set(-c.x, -b2.min.y, -c.z);
      outer.position.set(spec.x || 0, spec.y || 0, spec.z || 0); outer.rotation.y = spec.ry || 0;
      (spec.parent || A.root).add(outer); G.dirty = true; if (spec.then) spec.then(outer); return outer;
    }).catch((e) => { console.warn('model', file, e); return null; });
  };
  const swap = (proc, file, spec) => A.model(file, Object.assign({}, spec, { then: (g) => { if (proc) (Array.isArray(proc) ? proc : [proc]).forEach((o) => { o.visible = false; }); if (spec.then) spec.then(g); } }));

  A.build = (scene) => {
    const G = T.G3;
    const root = (A.root = new THREE.Group()); scene.add(root);
    // malzemeler
    const floorM = new THREE.MeshStandardMaterial({ map: G.tex('laminate_floor_c.jpg', { repeat: 7 }), normalMap: G.tex('laminate_floor_n.jpg', { repeat: 7, srgb: false }), roughness: 0.6 });
    const wallM = new THREE.MeshStandardMaterial({ color: '#d8cbb5', roughness: 0.95 });
    const wallM2 = new THREE.MeshStandardMaterial({ color: '#3f5a4f', roughness: 0.9 });
    const woodM = (A.woodM = new THREE.MeshStandardMaterial({ map: G.tex('plywood_c.jpg', { repeat: 1.5 }), normalMap: G.tex('plywood_n.jpg', { repeat: 1.5, srgb: false }), roughness: 0.6 }));
    const darkWoodM = (A.darkWoodM = new THREE.MeshStandardMaterial({ map: G.tex('cherry_c.jpg', { repeat: 1.5 }), normalMap: G.tex('cherry_n.jpg', { repeat: 1.5, srgb: false }), roughness: 0.45 }));
    const metalM = new THREE.MeshStandardMaterial({ color: '#9aa1a8', metalness: 0.9, roughness: 0.32 });
    const blackM = new THREE.MeshStandardMaterial({ color: '#1e1e1e', roughness: 0.6 });
    // zemin ve duvarlar
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1000, 900), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1000, 320), wallM); back.position.set(0, 160, -450); back.receiveShadow = true; root.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(900, 320), wallM); left.rotation.y = Math.PI / 2; left.position.set(-500, 160, 0); root.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(900, 320), wallM); right.rotation.y = -Math.PI / 2; right.position.set(500, 160, 0); root.add(right);
    const wains = box(1000, 90, 2, wallM2, 0, 45, -448, { cast: false }); root.add(wains);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1000, 320), wallM); front.rotation.y = Math.PI; front.position.set(0, 160, 450); root.add(front);
    // pencere ışığı (parlak dikdörtgen)
    const win = new THREE.Mesh(new THREE.PlaneGeometry(220, 150), new THREE.MeshBasicMaterial({ color: '#fff8e8' })); win.position.set(-498, 170, 60); win.rotation.y = Math.PI / 2; root.add(win);
    const winL = new THREE.RectAreaLight ? null : null;

    // KESİM MASASI
    const C = A.CUT;
    const cutProc = new THREE.Group(); root.add(cutProc);
    cutProc.add(box(C.W, 5, C.D, woodM, C.x, C.y - 2.5, C.z, { r: 1 }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => cutProc.add(box(7, C.y - 5, 7, darkWoodM, C.x + sx * (C.W / 2 - 8), (C.y - 5) / 2, C.z + sz * (C.D / 2 - 8))));
    cutProc.add(box(C.W - 20, 4, C.D - 20, darkWoodM, C.x, 25, C.z));
    swap(cutProc, 'ph_dining_table', { fit: [C.W, C.D, C.y], x: C.x, z: C.z, hide: /cloth/i });
    // masada mezura rulosu ve makas (basit)
    const tapeRoll = cyl(4.5, 4.5, 1.8, new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 }), C.x + C.W / 2 - 14, C.y + 0.9, C.z - C.D / 2 + 12, 32); root.add(tapeRoll);
    const sc = new THREE.Group(); const bladeM = new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 1, roughness: 0.2 });
    const b1 = box(22, 0.4, 1.6, bladeM, 0, 0, 0); b1.rotation.y = 0.12; const b2 = box(22, 0.4, 1.6, bladeM, 0, 0.45, 0); b2.rotation.y = -0.12;
    const h1 = new THREE.Mesh(new THREE.TorusGeometry(3, 0.8, 10, 24), new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.4 })); h1.rotation.x = Math.PI / 2; h1.position.set(-13, 0.2, 2);
    const h2 = h1.clone(); h2.position.set(-13, 0.6, -2.2); h2.scale.set(1.25, 1, 0.8);
    sc.add(b1, b2, h1, h2); sc.position.set(C.x - C.W / 2 + 22, C.y + 0.6, C.z - C.D / 2 + 14); sc.rotation.y = 0.5; sc.traverse((o) => { o.castShadow = true; }); root.add(sc); A.scissors = sc;
    swap(sc, 'sf/sc3', { w: 26, x: C.x - C.W / 2 + 24, y: C.y + 0.1, z: C.z - C.D / 2 + 14, ry: 0.5 });
    swap(tapeRoll, 'ph_measuring_tape_01', { w: 9, x: C.x + C.W / 2 - 14, y: C.y, z: C.z - C.D / 2 + 12, ry: 0.3 });

    // DİKİŞ MASASI
    const S = A.SEW;
    const sewProc = new THREE.Group(); root.add(sewProc);
    sewProc.add(box(130, 4, 65, darkWoodM, S.x, S.y - 2, S.z, { r: 1 }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => sewProc.add(box(5, S.y - 4, 5, metalM, S.x + sx * 58, (S.y - 4) / 2, S.z + sz * 27)));
    swap(sewProc, 'ph_WoodenTable_03', { fit: [130, 65, S.y], x: S.x, z: S.z });
    // sandalye
    const chair = new THREE.Group();
    chair.add(box(42, 4, 40, darkWoodM, 0, 46, 0, { r: 1 }), box(42, 40, 3, darkWoodM, 0, 70, -19, { r: 1 }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => chair.add(box(3, 44, 3, darkWoodM, sx * 18, 22, sz * 17)));
    chair.position.set(S.x, 0, S.z + 75); chair.rotation.y = Math.PI; root.add(chair); A.chair = chair;
    swap(chair, 'ph_dining_chair_02', { h: 95, x: S.x + 5, z: S.z + 70, ry: Math.PI });
    // pedal
    const ped = new THREE.Group(); ped.add(box(14, 3, 22, blackM, 0, 2, 0, { r: 1 })); const pedTop = box(12, 1.2, 15, new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.4 }), 0, 4.2, 2, { r: 0.5 }); pedTop.rotation.x = -0.12; ped.add(pedTop);
    ped.position.set(S.x + 15, 0, S.z + 55); root.add(ped); A.pedal = pedTop;
    // Janome
    if (T.Janome) { A.janome = T.Janome.build(); A.janome.group.position.set(S.x - 8, S.y, S.z - 4); root.add(A.janome.group); }
    // masa lambası
    A.model('ph_desk_lamp_arm_01', { h: 45, x: S.x - 55, y: S.y, z: S.z - 22, ry: 0.6 });
    A.model('sf/sewbox', { w: 22, x: S.x + 48, y: S.y, z: S.z + 10, ry: -0.3 });
    const lamp = new THREE.PointLight('#ffe2b8', 0.9, 260, 2); lamp.position.set(S.x - 20, S.y + 70, S.z + 10); lamp.castShadow = false; root.add(lamp);
    // iplik makaraları rafı
    const spoolColors = ['#c8343a', '#2b5d9a', '#2f7d48', '#e0b22a', '#f2efe6', '#1e1e1e', '#8a4fa0', '#e07a3a'];
    spoolColors.forEach((c, i) => { const sp = cyl(1.8, 1.8, 5, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), S.x + 40 + (i % 4) * 5, S.y + 2.5, S.z - 22 + Math.floor(i / 4) * 6, 16); root.add(sp); });

    // ÜTÜ MASASI
    const I = A.IRON;
    const boardShape = new THREE.Shape(); boardShape.moveTo(-65, -19); boardShape.lineTo(45, -19); boardShape.quadraticCurveTo(75, -15, 75, 0); boardShape.quadraticCurveTo(75, 15, 45, 19); boardShape.lineTo(-65, 19); boardShape.lineTo(-65, -19);
    const ib = new THREE.Mesh(new THREE.ExtrudeGeometry(boardShape, { depth: 3, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.95, map: G.tex('cotton_jersey_d.jpg', { repeat: 0.06 }) }));
    ib.rotation.x = -Math.PI / 2; ib.position.set(I.x, I.y - 3.8, I.z); ib.castShadow = true; ib.receiveShadow = true; root.add(ib);
    const ironProc = [ib];
    const legA = box(2.5, I.y * 1.25, 2.5, metalM, I.x - 20, I.y / 2 - 3, I.z); legA.rotation.x = 0.55; root.add(legA);
    const legB = legA.clone(); legB.rotation.x = -0.55; root.add(legB); ironProc.push(legA, legB);
    swap(ironProc, 'sf/iboard1', { fit: [140, 40, I.y - 0.5], x: I.x + 5, z: I.z });
    // ütü (gövde)
    const iron = new THREE.Group();
    const ishape = new THREE.Shape(); ishape.moveTo(-13, -6.5); ishape.lineTo(5, -6.5); ishape.quadraticCurveTo(13, -2, 14, 0); ishape.quadraticCurveTo(13, 2, 5, 6.5); ishape.lineTo(-13, 6.5); ishape.lineTo(-13, -6.5);
    const sole = new THREE.Mesh(new THREE.ExtrudeGeometry(ishape, { depth: 1.2, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#d0d4d8', metalness: 1, roughness: 0.15 })); sole.rotation.x = -Math.PI / 2;
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(ishape, { depth: 6, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 2, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: '#2b6cb0', roughness: 0.35 })); body.rotation.x = -Math.PI / 2; body.position.y = 1.2; body.scale.set(0.92, 0.88, 1);
    const handle = box(16, 2.2, 3, new THREE.MeshStandardMaterial({ color: '#1d1d1d', roughness: 0.5 }), -2, 12, 0, { r: 1 });
    iron.add(sole, body, handle); iron.traverse((o) => { o.castShadow = true; });
    iron.position.set(I.x + 40, I.y, I.z - 5); iron.rotation.y = 0.2; root.add(iron); A.iron = iron;
    swap(iron, 'sf/iboardiron', { node: /Cube\.?001/, w: 28, x: I.x + 40, y: I.y, z: I.z - 5, ry: 0.2 + Math.PI / 2 });

    // PROVA: platform, ayna, askılık
    const F = A.FIT;
    root.add(cyl(48, 52, 8, darkWoodM, F.x, 4, F.z, 48));
    const mirrorFrame = box(110, 190, 5, darkWoodM, F.x, 105, -446); root.add(mirrorFrame);
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(98, 178), new THREE.MeshStandardMaterial({ color: '#9fb3bd', metalness: 1, roughness: 0.06 })); mirror.position.set(F.x, 105, -443.3); root.add(mirror);
    swap([mirrorFrame, mirror], 'ph_ornate_mirror_01', { h: 200, x: F.x, y: 12, z: -440, then: (g) => {
      // modelin camı düşük çözünürlüklü dokuda bozuk görünüyor: önüne kemerli gerçek ayna camı
      const bb = new THREE.Box3().setFromObject(g); const w = (bb.max.x - bb.min.x) * 0.74, h = (bb.max.y - bb.min.y) * 0.8; const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h - w / 2); sh.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); sh.lineTo(-w / 2, 0);
      const gl = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), new THREE.MeshStandardMaterial({ color: '#c3d0d6', metalness: 1, roughness: 0.08 })); gl.position.set(F.x, bb.min.y + (bb.max.y - bb.min.y) * 0.08, bb.max.z + 0.3); root.add(gl); } });
    // kumaş topları rafı (arka duvar)
    const shelf = new THREE.Group();
    [0, 1, 2].forEach((r) => shelf.add(box(200, 3, 45, darkWoodM, 0, 40 + r * 55, 0)));
    shelf.add(box(4, 170, 45, darkWoodM, -100, 85, 0), box(4, 170, 45, darkWoodM, 100, 85, 0));
    const fabKeys = Object.keys(T.FABRICS);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
      const k = fabKeys[(r * 8 + i) % fabKeys.length];
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 40, 24), G.fabricMat(k, 0.25)); roll.rotation.x = Math.PI / 2; roll.position.set(-86 + i * 24.5, 52 + r * 55, 0); roll.castShadow = true; roll.receiveShadow = true; shelf.add(roll);
    }
    shelf.position.set(220, 0, -420); root.add(shelf); A.shelf = shelf;
    // terzi mankeni
    const dress = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [14, 0], [16, 8], [13.5, 20], [15, 32], [17, 42], [12, 52], [5, 56], [5, 60], [0, 61]].map(([r, y]) => new THREE.Vector2(r, y)), 32), new THREE.MeshStandardMaterial({ color: '#d9c8a8', roughness: 0.95, map: G.tex('rough_linen_d.jpg', { repeat: 3 }) }));
    torso.scale.z = 0.72; torso.position.y = 100; dress.add(torso, cyl(1.2, 1.2, 100, metalM, 0, 50, 0), cyl(18, 22, 3, darkWoodM, 0, 1.5, 0, 32));
    dress.traverse((o) => { o.castShadow = true; }); dress.position.set(-440, 0, -390); root.add(dress); A.dressForm = dress;
    swap(dress, 'sf/df2', { h: 165, x: -440, z: -390, ry: 0.4 });
    root.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
    A.loadProps(scene);
  };

  // Quaternius "Ultimate House Interior" (CC0) mobilyaları
  A.PROPS = [
    // [dosya, hedef yükseklik cm, x, z, dönüş (rad), genişlik] — Quaternius (CC0): pencere/kapı/halı
    ['Carpet_1', 2, -400, 260, Math.PI / 2, 220],
    ['Curtains_Double', 235, -492, 60, Math.PI / 2],
    ['Window_Large1', 160, -497, 60, Math.PI / 2],
    ['Door_1', 215, 497, 300, -Math.PI / 2],
  ];
  // Poly Haven (CC0) gerçek mobilyalar: [dosya, spec]
  A.PH = [
    ['ph_Sofa_01', { w: 200, x: -455, z: 260, ry: Math.PI / 2 }],
    ['ph_throw_pillows_01', { w: 150, x: -445, y: 42, z: 260, ry: Math.PI / 2 }],
    ['ph_coffee_table_round_01', { w: 80, x: -360, z: 300 }],
    ['ph_ArmChair_01', { h: 85, x: -350, z: 400, ry: Math.PI * 0.85 }],
    ['ph_potted_plant_02', { h: 130, x: 440, z: -400 }],
    ['ph_potted_plant_04', { h: 70, x: -460, z: 400 }],
    ['ph_potted_plant_04', { h: 55, x: 130, z: -420, ry: 1 }],
    ['ph_drawer_cabinet', { h: 120, x: 470, z: 40, ry: -Math.PI / 2 }],
    ['ph_painted_wooden_cabinet', { h: 110, x: -400, z: -420 }],
    ['ph_standing_picture_frame_01', { h: 24, x: -380, y: 110, z: -420, ry: 0.2 }],
    ['ph_wall_clock', { h: 40, x: 0, y: 200, z: -448 }],
    ['ph_hanging_industrial_lamp', { h: 60, x: 0, y: 260, z: 0 }],
    ['ph_hanging_industrial_lamp', { h: 60, x: 300, y: 260, z: -40 }],
    ['ph_wicker_basket_01', { w: 45, x: -130, z: 75, ry: 0.3 }],
    ['ph_wooden_stool_01', { h: 62, x: 140, z: 85, ry: 0.4 }],
  ];

  A.loadProps = (scene) => {
    A.PH.forEach(([f, sp]) => A.model(f, sp));
    if (!window.THREE || !THREE.FBXLoader) return;
    const loader = new THREE.FBXLoader(); const G = T.G3;
    const woodish = (c) => { const h = {}; c.getHSL(h); return h.h > 0.02 && h.h < 0.13 && h.s > 0.2 && h.l < 0.6; };
    const items = A.PROPS.slice();
    items.forEach(([f, hgt, x, z, ry, width]) => {
      G.blobURL('assets/models/furn/' + f + '.fbx').then((url) => loader.load(url, (obj) => {
        obj.traverse((o) => {
          if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
          const fix = (m) => { const c = m.color ? m.color.clone() : new THREE.Color('#888'); if (woodish(c)) return A.darkWoodM; return new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide }); };
          o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
        });
        const bb = new THREE.Box3().setFromObject(obj); const sz = bb.getSize(new THREE.Vector3());
        const k = width ? width / Math.max(sz.x, sz.z) : hgt / Math.max(0.001, sz.y); obj.scale.multiplyScalar(k);
        const bb2 = new THREE.Box3().setFromObject(obj); const ctr = bb2.getCenter(new THREE.Vector3());
        const g = new THREE.Group(); obj.position.sub(new THREE.Vector3(ctr.x, bb2.min.y, ctr.z)); g.add(obj); g.position.set(x, 0, z); g.rotation.y = ry || 0;
        if (f === 'Window_Large1' || f === 'Curtains_Double') g.position.y = f === 'Window_Large1' ? 95 : 15;
        scene.add(g); if (f === 'Chair_1' && A.chair) A.chair.visible = false; G.dirty = true;
      }, undefined, (e) => console.warn('prop', f, e))).catch((e) => console.warn('prop', f, e));
    });
  };

  // İstasyon kamera önayarları
  A.VIEWS = {
    home: () => ({ pos: [-40, 260, 520], target: [40, 60, -80], fov: 42 }),
    fit: () => ({ pos: [A.FIT.x, 120, A.FIT.z + 240], target: [A.FIT.x, 95, A.FIT.z], fov: 34 }),
    machine: () => ({ pos: [A.SEW.x - 10, A.SEW.y + 30, A.SEW.z + 70], target: [A.SEW.x - 8, A.SEW.y + 14, A.SEW.z - 4], fov: 36 }),
  };
  A.showHome = (wrap) => {
    const G = T.G3; G.attach(wrap); const v = A.VIEWS.home(); G.view(v.pos, v.target, 1200, v.fov);
    let t = 0, acc = 0; G.frameFns.add((dt) => { if (G.tween) return false; t += dt; acc += dt; if (acc < 0.08) return false; acc = 0; const r = 560, a = -0.15 + Math.sin(t * 0.05) * 0.25; G.camera.position.set(40 + Math.sin(a) * r, 250, -80 + Math.cos(a) * r); G.camera.lookAt(G.target); return true; });
  };
})();
