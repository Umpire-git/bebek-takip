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
    if (T.MH) T.MH.load().then(() => { G.dirty = true; });
    let last = performance.now();
    const loop = (t) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      if (!G.host) return;
      let need = G.dirty || G.anim > 0;
      if (G.tween) { stepTween(t); need = true; }
      G.frameFns.forEach((f) => { if (f(dt) === true) need = true; });
      if (need) { G.dirty = false; G.renderFrame(); }
    };
    requestAnimationFrame(loop);
  };
  G.frameFns = new Set(); G.anim = 0; G.dirty = true;

  // ---- PİKSEL MODU: sahne düşük çözünürlükte, kontur + sıralı dither; çalışma yüzeyleri (kâğıt/kumaş) net kalır ----
  const PX = { rt: null, quad: null, mat: null, depthMat: null };
  G.pixelOn = () => !!(T.S && T.S.settings && T.S.settings.pixel);
  const pixelSetup = (w, h) => {
    if (!PX.rt || PX.rt.width !== w || PX.rt.height !== h) {
      if (PX.rt) PX.rt.dispose();
      PX.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      PX.rt.depthTexture = new THREE.DepthTexture(w, h); PX.rt.depthTexture.type = THREE.UnsignedIntType;
    }
    if (!PX.mat) {
      PX.mat = new THREE.ShaderMaterial({
        uniforms: { tC: { value: null }, tD: { value: null }, res: { value: new THREE.Vector2() }, near: { value: 2 }, far: { value: 6000 }, levels: { value: 22 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `uniform sampler2D tC; uniform sampler2D tD; uniform vec2 res; uniform float near; uniform float far; uniform float levels; varying vec2 vUv;
          float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
          float bayer(vec2 p){ int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0)); int i = x + y * 4;
            float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
            for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0 - 0.5; return 0.0; }
          void main(){
            vec2 px = 1.0 / res; vec3 c = texture2D(tC, vUv).rgb;
            float d = lin(texture2D(tD, vUv).r);
            float dn = lin(texture2D(tD, vUv + vec2(0.0, px.y)).r), ds = lin(texture2D(tD, vUv - vec2(0.0, px.y)).r);
            float de = lin(texture2D(tD, vUv + vec2(px.x, 0.0)).r), dw = lin(texture2D(tD, vUv - vec2(px.x, 0.0)).r);
            float edge = max(max(dn - d, ds - d), max(de - d, dw - d)); // komşu daha uzaksa bu piksel nesnenin dış kenarı
            c = pow(max(c, 0.0), vec3(1.0 / 2.2));
            float th = 0.02 * d + 1.5; if (edge > th) c *= 0.55;
            float g = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(g), c, 1.15); // hafif doygunluk
            vec2 fp = floor(vUv * res); c = floor(c * levels + 0.5 + bayer(fp) * 0.3) / levels;
            gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
          }`,
        depthWrite: false, depthTest: false,
      });
      PX.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), PX.mat); PX.quad.frustumCulled = false;
      PX.qScene = new THREE.Scene(); PX.qScene.add(PX.quad); PX.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      PX.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });
    }
  };
  G.renderFrame = () => {
    const r = G.renderer;
    if (!G.pixelOn()) { r.render(G.scene, G.camera); return; }
    const sz = r.getDrawingBufferSize(new THREE.Vector2()); const scale = Math.max(2, Math.round((window.devicePixelRatio || 1) * 2.5));
    const w = Math.max(64, Math.round(sz.x / scale)), h = Math.max(48, Math.round(sz.y / scale));
    pixelSetup(w, h);
    const crisp = []; G.scene.traverse((o) => { if (o.userData && o.userData.crisp && o.visible) crisp.push(o); });
    // 1) düşük çözünürlüklü sahne (net yüzeyler hariç)
    crisp.forEach((o) => { o.visible = false; });
    const tm = r.toneMapping; r.setRenderTarget(PX.rt); r.clear(); r.render(G.scene, G.camera); r.setRenderTarget(null);
    // 2) büyüt + kontur + dither
    Object.assign(PX.mat.uniforms, {}); PX.mat.uniforms.tC.value = PX.rt.texture; PX.mat.uniforms.tD.value = PX.rt.depthTexture; PX.mat.uniforms.res.value.set(w, h); PX.mat.uniforms.near.value = G.camera.near; PX.mat.uniforms.far.value = G.camera.far;
    const ac = r.autoClear; r.autoClear = false; r.clear(); r.toneMapping = THREE.NoToneMapping; r.render(PX.qScene, PX.qCam); r.toneMapping = tm;
    // 3) net yüzeyler: önce tam çözünürlükte derinlik, sonra yüzeyler (ayak/iğne üstte kalsın)
    if (crisp.length) {
      r.clearDepth(); G.scene.overrideMaterial = PX.depthMat; const bg = G.scene.background; G.scene.background = null; r.render(G.scene, G.camera); G.scene.overrideMaterial = null;
      const hidden = []; G.scene.traverse((o) => { if (o.isMesh && o.visible && !(o.userData && o.userData.crisp)) { let p = o, isC = false; while (p) { if (p.userData && p.userData.crisp) { isC = true; break; } p = p.parent; } if (!isC) { o.visible = false; hidden.push(o); } } });
      crisp.forEach((o) => { o.visible = true; });
      r.render(G.scene, G.camera); hidden.forEach((o) => { o.visible = true; }); G.scene.background = bg;
    } else crisp.forEach((o) => { o.visible = true; });
    r.autoClear = ac;
  };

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
    mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; mesh.renderOrder = 2; mesh.userData.crisp = true;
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
