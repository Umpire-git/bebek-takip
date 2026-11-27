'use strict';
/* 3D MOTOR — Three.js sarmalayıcı: renderer, ışık, dokular, kamera, seçim, 2D-yüzey köprüsü. Birim: cm, Y yukarı. */
(function () {
  const T = window.T;
  const G = (T.G3 = {});
  if (window.THREE && THREE.ColorManagement) THREE.ColorManagement.legacyMode = false; // hex renkler sRGB kabul edilsin
  G.supported = (() => { try { if (!window.THREE) return false; const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  G.on = () => G.supported && T.S.settings.view3d !== false;
  // İkili dosyalar base64 metin olarak paketlenir (yayın ortamı yalnız metin/görsel sunar); blob URL'ye çevrilir
  const blobCache = {};
  G.blobURL = (path) => {
    if (!blobCache[path]) blobCache[path] = fetch(path + '.b64.txt').then((r) => { if (!r.ok) throw new Error(path); return r.text(); }).then((t) => {
      const bin = atob(t.trim()); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([u]));
    });
    return blobCache[path];
  };

  const texCache = {};
  G.tex = (file, { repeat = 1, srgb = true } = {}) => {
    const key = file + '|' + repeat + '|' + srgb;
    if (texCache[key]) return texCache[key];
    const t = new THREE.TextureLoader().load('assets/tex/' + file, () => { G.dirty = true; });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    texCache[key] = t; return t;
  };

  // Kumaş -> doku eşlemesi (Poly Haven CC0)
  G.FABTEX = {
    pamuk: { d: 'rough_linen', rep: 10, rough: 0.85 }, keten: { d: 'rough_linen', rep: 6, rough: 0.9 }, yun: { d: 'poly_wool_herringbone', rep: 6, rough: 0.95 },
    ipek: { d: 'rough_linen', rep: 20, rough: 0.35, sheen: 1, faint: true }, saten: { d: 'rough_linen', rep: 24, rough: 0.25, sheen: 1, faint: true },
    jarse: { d: 'cotton_jersey', rep: 8, rough: 0.9 }, kot: { c: 'denim', rep: 4, rough: 0.9 }, kadife: { d: 'ribbed_corduroy', rep: 6, rough: 0.95, sheen: 1 },
    dosemelik: { d: 'waffle_pique_cotton', rep: 5, rough: 0.9 },
  };
  G.fabricMat = (key, repScale = 1) => {
    const f = T.FABRICS[key] || T.FABRICS.pamuk; const m = G.FABTEX[key] || G.FABTEX.pamuk;
    const rep = m.rep * repScale;
    const p = { roughness: m.rough, metalness: 0, side: THREE.DoubleSide };
    if (m.c) { p.map = G.tex(m.c + '_c.jpg', { repeat: rep }); p.normalMap = G.tex(m.c + '_n.jpg', { repeat: rep, srgb: false }); p.color = new THREE.Color('#ffffff'); }
    else { p.map = G.tex(m.d + '_d.jpg', { repeat: rep }); p.normalMap = G.tex(m.d + '_n.jpg', { repeat: rep, srgb: false }); p.color = new THREE.Color(f.renk).multiplyScalar(m.faint ? 1.15 : 1.25); }
    p.normalScale = new THREE.Vector2(m.faint ? 0.3 : 0.9, m.faint ? 0.3 : 0.9);
    if (m.sheen) { p.sheen = 1; p.sheenRoughness = 0.4; p.sheenColor = new THREE.Color(f.renk).lerp(new THREE.Color('#ffffff'), 0.5); }
    return new THREE.MeshPhysicalMaterial(p);
  };

  G.init = () => {
    if (G.renderer) return;
    const r = (G.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.className = 'gl';
    r.domElement.style.touchAction = 'none';
    G.scene = new THREE.Scene(); G.scene.background = new THREE.Color('#3a312a');
    G.camera = new THREE.PerspectiveCamera(38, 1, 2, 6000);
    G.camera.position.set(0, 220, 420); G.target = new THREE.Vector3(0, 90, 0); G.camera.lookAt(G.target);
    // ışık
    const hemi = new THREE.HemisphereLight('#fff6e8', '#5a4636', 0.25); G.scene.add(hemi);
    const sun = (G.sun = new THREE.DirectionalLight('#fff1dc', 1.15));
    sun.position.set(-260, 420, 260); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -420; sc.right = 420; sc.top = 420; sc.bottom = -420; sc.near = 50; sc.far = 1400; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 2.2;
    G.scene.add(sun);
    try {
      G.blobURL('assets/studio.hdr').then((url) => new THREE.RGBELoader().load(url, (tex) => {
        const pm = new THREE.PMREMGenerator(r); G.scene.environment = pm.fromEquirectangular(tex).texture; G.scene.traverse((o) => { if (o.material && o.material.envMapIntensity !== undefined) o.material.envMapIntensity = 0.7; }); tex.dispose(); pm.dispose(); G.dirty = true;
      })).catch((e) => console.warn('hdr', e));
    } catch (e) { console.warn(e); }
    if (T.Atelier) T.Atelier.build(G.scene);
    if (T.Human) T.Human.load().then(() => { G.dirty = true; });
    let last = performance.now();
    const loop = (t) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      if (!G.host) return;
      let need = G.dirty || G.anim > 0;
      if (G.tween) { stepTween(t); need = true; }
      G.frameFns.forEach((f) => { if (f(dt) === true) need = true; });
      if (need) { G.dirty = false; r.render(G.scene, G.camera); }
    };
    requestAnimationFrame(loop);
  };
  G.frameFns = new Set(); G.anim = 0; G.dirty = true;

  // Tuvali bir kapsayıcıya bağla
  G.attach = (wrap) => {
    G.init();
    const el = G.renderer.domElement;
    if (el.parentElement !== wrap) wrap.prepend(el);
    G.host = wrap;
    if (G.ro) G.ro.disconnect();
    G.ro = new ResizeObserver(() => G.resize()); G.ro.observe(wrap);
    G.resize();
    T.onUnmount(() => { G.frameFns.clear(); G.anim = 0; G.tween = null; if (G.cleanup) { G.cleanup.forEach((f) => { try { f(); } catch (e) {} }); G.cleanup = []; } if (G.host === wrap) { G.host = null; if (G.ro) G.ro.disconnect(); } });
    return el;
  };
  G.cleanup = [];
  G.onCleanup = (f) => G.cleanup.push(f);
  G.resize = () => {
    if (!G.host) return; const r = G.host.getBoundingClientRect(); if (r.width < 2) return;
    G.renderer.setSize(r.width, r.height, false); G.renderer.domElement.style.width = r.width + 'px'; G.renderer.domElement.style.height = r.height + 'px';
    G.camera.aspect = r.width / r.height; G.camera.updateProjectionMatrix(); G.w = r.width; G.h = r.height; G.dirty = true;
    if (G.onResize) G.onResize();
  };
  // kamera
  const V3 = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
  G.view = (pos, target, ms = 900, fov) => {
    const p = V3(pos), tg = V3(target);
    if (!ms) { G.camera.position.copy(p); G.target.copy(tg); if (fov) { G.camera.fov = fov; G.camera.updateProjectionMatrix(); } G.camera.lookAt(G.target); G.dirty = true; return; }
    G.tween = { t0: performance.now(), ms, p0: G.camera.position.clone(), p1: p, g0: G.target.clone(), g1: tg, f0: G.camera.fov, f1: fov || G.camera.fov };
  };
  const stepTween = (t) => {
    const w = G.tween; let k = Math.min(1, (t - w.t0) / w.ms); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    G.camera.position.lerpVectors(w.p0, w.p1, e); G.target.lerpVectors(w.g0, w.g1, e); G.camera.fov = w.f0 + (w.f1 - w.f0) * e; G.camera.updateProjectionMatrix(); G.camera.lookAt(G.target);
    if (k >= 1) { G.tween = null; if (G.onTweenEnd) { const f = G.onTweenEnd; G.onTweenEnd = null; f(); } }
  };
  // seçim (raycast)
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  G.pick = (clientX, clientY, objs, recursive = true) => {
    const r = G.renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, G.camera);
    const hits = ray.intersectObjects(objs, recursive);
    return hits[0] || null;
  };
  G.project = (v) => { const p = v.clone().project(G.camera); return { x: (p.x + 1) / 2 * G.w, y: (1 - p.y) / 2 * G.h }; };

  // Kameranın bir yatay düzlemi kadraja alacağı konum
  G.frameRect = (cx, cy, cz, W, D, tiltDeg = 58, pad = 1.06) => {
    const cam = G.camera; const vfov = cam.fov * Math.PI / 180; const asp = G.w / G.h || 1.4;
    const tilt = tiltDeg * Math.PI / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * asp);
    const dW = (W * pad / 2) / Math.tan(hfov / 2);
    const dD = (D * pad * Math.sin(tilt) / 2) / Math.tan(vfov / 2) + D * Math.cos(tilt) / 2;
    const d = Math.max(dW, dD);
    return { pos: [cx, cy + d * Math.sin(tilt), cz + d * Math.cos(tilt)], target: [cx, cy, cz] };
  };

  // ---------- 2D tuvali 3D bir yüzeye yansıtma ----------
  // spec: { center:[x,y,z], width (cm), depth (cm), tilt, px (mantıksal genişlik), normal:'kraft_d.jpg' }
  G.surface = (board, wrap, spec) => {
    G.attach(wrap);
    const tex = new THREE.CanvasTexture(board.cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = G.renderer.capabilities.getMaxAnisotropy();
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: spec.rough != null ? spec.rough : 0.88, metalness: 0, alphaTest: 0.02 });
    if (spec.normal) { mat.normalMap = G.tex(spec.normal, { repeat: spec.normalRep || 4, srgb: false }); mat.normalScale = new THREE.Vector2(0.35, 0.35); }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; mesh.renderOrder = 2;
    G.scene.add(mesh);
    G.onCleanup(() => { G.scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); tex.dispose(); });
    const S = { mesh, tex, spec };
    S.layout = () => {
      // tuval oranını kapsayıcının oranına uydur; dünya genişliği sabit
      const asp = (G.w || 1000) / (G.h || 700);
      const W = spec.width; const D = spec.depth || W / asp;
      S.W = W; S.D = D;
      mesh.scale.set(W, D, 1); mesh.position.set(spec.center[0], spec.center[1], spec.center[2]);
      board.w = spec.px || 1200; board.h = Math.round(board.w * D / W);
      const dpr = Math.min(1.6, window.devicePixelRatio || 1); board.dpr = dpr;
      board.cv.width = Math.round(board.w * dpr); board.cv.height = Math.round(board.h * dpr);
      if (spec.place) spec.place(S);
      if (!spec.fixedCam) { const v = G.frameRect(spec.center[0], spec.center[1], spec.center[2], W, D, spec.tilt || 62, spec.pad || 1.02); G.view(v.pos, v.target, spec.ms != null ? spec.ms : 900); }
      if (board.onResize) board.onResize(); board.dirty = true;
    };
    S.uvFromEvent = (e) => { const h = G.pick(e.clientX, e.clientY, [mesh], false); return h ? h.uv : null; };
    S.upload = () => { tex.needsUpdate = true; G.dirty = true; };
    return S;
  };
})();
