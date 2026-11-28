'use strict';
/* Terzi Atölyesi — çekirdek: matematik, geometri, kayıt, arayüz yardımcıları, tuval (Board) */
(function () {
  const T = (window.T = window.T || {});

  // ---------------- Matematik ----------------
  T.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  T.lerp = (a, b, t) => a + (b - a) * t;
  T.rnd = (a, b) => a + Math.random() * (b - a);
  T.rint = (a, b) => Math.floor(T.rnd(a, b + 1));
  T.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  T.chance = (p) => Math.random() < p;
  T.round = (v, d = 1) => Math.round(v * Math.pow(10, d)) / Math.pow(10, d);
  T.fmt = (v, d = 1) => (v < 0 && T.round(Math.abs(v), d) === 0 ? 0 : T.round(v, d)).toFixed(d).replace('.', ',');
  T.money = (v) => '₺' + Math.round(v).toLocaleString('tr-TR');
  T.num = (s) => { const n = parseFloat(String(s).replace(',', '.').trim()); return isNaN(n) ? null : n; };

  // ---------------- Geometri (cm) ----------------
  const P = (x, y) => ({ x, y });
  T.P = P;
  T.add = (a, b) => P(a.x + b.x, a.y + b.y);
  T.sub = (a, b) => P(a.x - b.x, a.y - b.y);
  T.mul = (a, k) => P(a.x * k, a.y * k);
  T.len = (a) => Math.hypot(a.x, a.y);
  T.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  T.norm = (a) => { const l = Math.hypot(a.x, a.y) || 1; return P(a.x / l, a.y / l); };
  T.dot = (a, b) => a.x * b.x + a.y * b.y;
  T.cross = (a, b) => a.x * b.y - a.y * b.x;
  T.rot = (a, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return P(a.x * c - a.y * s, a.x * s + a.y * c); };
  T.mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
  T.lerpP = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

  T.segDist = (p, a, b) => {
    const ab = T.sub(b, a), l2 = ab.x * ab.x + ab.y * ab.y;
    let t = l2 ? T.dot(T.sub(p, a), ab) / l2 : 0;
    t = T.clamp(t, 0, 1);
    const q = P(a.x + ab.x * t, a.y + ab.y * t);
    return { d: T.dist(p, q), t, q };
  };
  // en yakın nokta + yay uzunluğu + işaretli mesafe (yönün soluna pozitif)
  T.nearest = (p, poly) => {
    let best = { d: Infinity }, s = 0;
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1];
      const r = T.segDist(p, a, b);
      if (r.d < best.d) {
        const dir = T.norm(T.sub(b, a));
        const side = T.cross(dir, T.sub(p, a)); // y-aşağı koordinatta: >0 => yönün sağı
        best = { d: r.d, q: r.q, i, t: r.t, s: s + T.dist(a, b) * r.t, signed: side >= 0 ? r.d : -r.d, dir };
      }
      s += T.dist(a, b);
    }
    return best;
  };
  T.polyLen = (pl) => { let s = 0; for (let i = 1; i < pl.length; i++) s += T.dist(pl[i - 1], pl[i]); return s; };
  T.pointAt = (pl, s) => {
    for (let i = 1; i < pl.length; i++) {
      const l = T.dist(pl[i - 1], pl[i]);
      if (s <= l || i === pl.length - 1) return { p: T.lerpP(pl[i - 1], pl[i], l ? T.clamp(s / l, 0, 1) : 0), dir: T.norm(T.sub(pl[i], pl[i - 1])) };
      s -= l;
    }
    return { p: pl[pl.length - 1], dir: P(1, 0) };
  };
  T.resample = (pl, step) => {
    const L = T.polyLen(pl); const n = Math.max(1, Math.round(L / step)); const out = [];
    for (let i = 0; i <= n; i++) out.push(T.pointAt(pl, (L * i) / n).p);
    return out;
  };
  T.quad = (a, c, b, n = 24) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push(P(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y)); } return o; };
  T.cubic = (a, c1, c2, b, n = 28) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push(P(u*u*u*a.x + 3*u*u*t*c1.x + 3*u*t*t*c2.x + t*t*t*b.x, u*u*u*a.y + 3*u*u*t*c1.y + 3*u*t*t*c2.y + t*t*t*b.y)); } return o; };
  T.catmull = (pts, seg = 10) => {
    const o = []; const p = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < p.length - 2; i++) {
      const p0 = p[i - 1], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2];
      for (let j = 0; j < seg; j++) {
        const t = j / seg, t2 = t * t, t3 = t2 * t;
        o.push(P(0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)));
      }
    }
    o.push(pts[pts.length - 1]);
    return o;
  };
  T.bbox = (pts) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of pts) { if (p.x < a) a = p.x; if (p.y < b) b = p.y; if (p.x > c) c = p.x; if (p.y > d) d = p.y; } return { x: a, y: b, w: c - a, h: d - b, x2: c, y2: d }; };
  T.inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
  T.area = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
  T.lineInter = (p1, p2, p3, p4) => {
    const d = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
    if (Math.abs(d) < 1e-9) return null;
    const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / d;
    return P(p1.x + t * (p2.x - p1.x), p1.y + t * (p2.y - p1.y));
  };
  // çoklu çizgiyi d kadar kaydır; sgn=+1 yönün sağına (y-aşağı koordinatta)
  T.offsetLine = (pl, d) => {
    const out = [];
    for (let i = 0; i < pl.length; i++) {
      const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
      const t = T.norm(T.sub(b, a)); const n = P(-t.y, t.x);
      out.push(T.add(pl[i], T.mul(n, d)));
    }
    return out;
  };
  // Kenarlardan (her biri polyline + dikiş payı) kesim hattı üret
  T.cutOutline = (edges) => {
    const sew = []; edges.forEach((e) => sew.push(...e.pts.slice(0, -1)));
    const outwardSign = T.area(sew) > 0 ? -1 : 1; // y-aşağı: area>0 => ekranda saat yönü => dışarısı yönün solu
    const offs = edges.map((e) => T.offsetLine(e.pts, outwardSign * e.sa));
    const n = offs.length;
    for (let i = 0; i < n; i++) {
      const A = offs[i], B = offs[(i + 1) % n];
      const X = T.lineInter(A[A.length - 2], A[A.length - 1], B[0], B[1]);
      if (X && T.dist(X, A[A.length - 1]) < 6 && T.dist(X, B[0]) < 6) { A[A.length - 1] = X; B[0] = X; }
    }
    const res = [];
    offs.forEach((o) => o.forEach((p) => { const l = res[res.length - 1]; if (!l || T.dist(l, p) > 1e-6) res.push(p); }));
    if (res.length > 1 && T.dist(res[0], res[res.length - 1]) < 1e-6) res.pop();
    return res;
  };

  // ---------------- Kayıt ----------------
  T.KEY = 'terzi-atolyesi-kayit-v1';
  T.defaultSave = () => ({
    v: 1, name: 'Çırak', money: 800, rep: 0, day: 1, hour: 9,
    skills: { olcu: 0, kalip: 0, kesim: 0, makine: 0, el: 0, utu: 0, prova: 0 },
    owned: { overlok: false, sanayi: false, doner: false, pistole: false, buhar: false, manken: false, gizliAyak: false, ilikAyak: true },
    needles: { u70: 2, u80: 3, u90: 2, j90: 0, k100: 0 },
    chalk: { kil: true, sabun: true, kalem: false },
    machine: { threaded: false, bobbin: 0, bobbinIn: false, bobbinDir: null, needle: null, needleOrient: null, faults: [], lint: 20, needleWear: 0, oil: 1, overlokThreaded: false, tension: 4 },
    job: null, board: [], boardDay: 0, done: 0, history: [],
    lessons: {}, learned: {}, mastery: {}, stats: { stitches: 0, cm: 0 },
    settings: { finger: false, sound: true, view3d: true, renk: 'RD' }, introDone: false,
  });
  T.merge = (base, src) => { for (const k in src) { if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && base[k] && typeof base[k] === 'object') T.merge(base[k], src[k]); else base[k] = src[k]; } return base; };
  T.load = () => { try { const s = localStorage.getItem(T.KEY); if (s) return T.merge(T.defaultSave(), JSON.parse(s)); } catch (e) {} return T.defaultSave(); };
  T.save = () => { try { localStorage.setItem(T.KEY, JSON.stringify(T.S)); } catch (e) {} };
  T.S = T.load();
  T.exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(T.S))));
  T.importSave = (code) => { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); T.S = T.merge(T.defaultSave(), o); T.save(); };

  // Beceriler
  T.SKILLS = { olcu: 'Ölçü', kalip: 'Kalıp', kesim: 'Kesim', makine: 'Makine', el: 'El dikişi', utu: 'Ütü', prova: 'Prova' };
  T.level = (k) => Math.min(10, Math.floor(Math.sqrt((T.S.skills[k] || 0) / 40)));
  T.levelProgress = (k) => { const L = T.level(k); if (L >= 10) return 1; const a = 40 * L * L, b = 40 * (L + 1) * (L + 1); return ((T.S.skills[k] || 0) - a) / (b - a); };
  T.gainXP = (k, score) => {
    if (!k) return;
    const before = T.level(k);
    T.S.skills[k] = (T.S.skills[k] || 0) + Math.round(8 + score * 0.6);
    const after = T.level(k);
    if (after > before) T.toast(`${T.SKILLS[k]} becerin ${after}. seviyeye çıktı!`, 'good');
    T.save();
  };
  // Ustalık kısayolu: son 3 deneme >= 80 ise otomatik yaptırılabilir
  T.recordMastery = (key, score) => { const m = (T.S.mastery[key] = T.S.mastery[key] || []); m.push(Math.round(score)); if (m.length > 5) m.shift(); T.save(); };
  T.canAuto = (key) => { const m = T.S.mastery[key] || []; return m.length >= 3 && m.slice(-3).every((v) => v >= 80); };
  T.autoScore = (key) => { const m = (T.S.mastery[key] || []).slice(-3); return m.length ? m.reduce((a, b) => a + b, 0) / m.length - 3 : 70; };
  T.learn = (id) => { if (!T.S.learned[id]) { T.S.learned[id] = T.S.day; T.save(); } };

  // ---------------- DOM yardımcıları ----------------
  T.h = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
    return e;
  };
  T.$ = (s, r = document) => r.querySelector(s);

  let unmounts = [];
  T.onUnmount = (fn) => unmounts.push(fn);
  T.mount = (node) => {
    const st = T.$('#stage');
    unmounts.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    unmounts = [];
    st.innerHTML = '';
    st.append(node);
    T.updateBar();
  };

  T.toast = (msg, kind = '') => {
    const box = T.$('#toasts'); if (!box) return;
    const t = T.h('div', { class: 'toast ' + kind, text: msg });
    box.append(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  };

  // Modal: Promise<value>
  T.modal = ({ title, body, buttons = [{ label: 'Tamam', value: true, primary: true }], wide = false, dismiss = false }) => new Promise((res) => {
    const root = T.$('#modals');
    const close = (v) => { wrap.remove(); res(v); };
    const content = typeof body === 'string' ? T.h('div', { class: 'mbody', html: body }) : T.h('div', { class: 'mbody' }, body);
    const wrap = T.h('div', { class: 'mwrap', onclick: (e) => { if (dismiss && e.target === wrap) close(null); } },
      T.h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog' },
        title ? T.h('h2', { text: title }) : null,
        content,
        T.h('div', { class: 'mbtns' }, buttons.map((b) => T.h('button', { class: 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), onclick: () => close(typeof b.value === 'function' ? b.value() : b.value), text: b.label })))));
    root.append(wrap);
  });
  T.choice = (title, body, options) => T.modal({ title, body, buttons: options.map((o, i) => ({ label: o.label || o, value: o.value !== undefined ? o.value : i, primary: o.primary })) });

  // Sahne düzeni: tuval + yan panel
  T.layout = ({ title, sub, station }) => {
    const canvasWrap = T.h('div', { class: 'cwrap' });
    const task = T.h('div', { class: 'task' });
    const controls = T.h('div', { class: 'controls' });
    const mentor = T.h('div', { class: 'mentor', hidden: true });
    const foot = T.h('div', { class: 'pfoot' });
    const panel = T.h('aside', { class: 'panel' },
      T.h('div', { class: 'phead' }, T.h('div', { class: 'eyebrow', text: station || '' }), T.h('h1', { text: title }), sub ? T.h('div', { class: 'sub', text: sub }) : null),
      task, controls, mentor, foot);
    const root = T.h('div', { class: 'scene' }, canvasWrap, panel);
    if (T.setBarTitle) setTimeout(() => T.setBarTitle(station ? station.split('·').pop().trim() : title), 0);
    return {
      root, canvasWrap, panel, task, controls, foot, mentorEl: mentor,
      setTask: (html) => { task.innerHTML = html; },
      say: (html, kind = '') => { mentor.hidden = !html; mentor.className = 'mentor ' + kind; mentor.innerHTML = html ? `<b>Nazmiye Usta:</b> ${html}` : ''; },
    };
  };
  T.btn = (label, onclick, cls = '') => T.h('button', { class: 'btn ' + cls, onclick, text: label });
  T.seg = (options, value, onchange) => { // segmented control
    const wrap = T.h('div', { class: 'seg' });
    const render = () => { wrap.innerHTML = ''; options.forEach((o) => wrap.append(T.h('button', { class: o.v === value ? 'on' : '', onclick: () => { value = o.v; render(); onchange(o.v); }, text: o.l }))); };
    render(); return wrap;
  };
  T.slider = (label, min, max, step, value, onchange, fmt = (v) => T.fmt(v)) => {
    const out = T.h('span', { class: 'sval', text: fmt(value) });
    const inp = T.h('input', { type: 'range', min, max, step, value });
    inp.addEventListener('input', () => { out.textContent = fmt(+inp.value); onchange(+inp.value); });
    return T.h('label', { class: 'slider' }, T.h('span', { text: label }), inp, out);
  };
  // Büyük rakamlı tuş takımı (iPad için)
  T.keypad = (onEnter, { unit = 'cm', placeholder = '0' } = {}) => {
    let val = '';
    const disp = T.h('div', { class: 'kdisp', text: placeholder });
    const upd = () => { disp.textContent = (val || placeholder) + ' ' + unit; };
    const press = (k) => {
      if (k === '⌫') val = val.slice(0, -1);
      else if (k === ',') { if (!val.includes(',')) val = (val || '0') + ','; }
      else if (k === '±') val = val.startsWith('-') ? val.slice(1) : '-' + val;
      else if (val.length < 7) val += k;
      upd();
    };
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '±', '0', ','];
    const grid = T.h('div', { class: 'kgrid' }, keys.map((k) => T.h('button', { class: 'key', text: k, onclick: () => press(k) })));
    const row = T.h('div', { class: 'krow' }, T.h('button', { class: 'key', text: '⌫', onclick: () => press('⌫') }), T.h('button', { class: 'key ok', text: 'Gir', onclick: () => { const n = T.num(val); if (n != null) onEnter(n); } }));
    upd();
    return { el: T.h('div', { class: 'keypad' }, disp, grid, row), clear: () => { val = ''; upd(); } };
  };

  // ---------------- Ses (basit sentez) ----------------
  let ac = null;
  T.beep = (f = 440, d = 0.05, type = 'square', vol = 0.03) => {
    if (!T.S.settings.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f; g.gain.value = vol;
      o.connect(g); g.connect(ac.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.stop(ac.currentTime + d + 0.02);
    } catch (e) {}
  };

  // ---------------- Board: tuval + kalem/dokunma ----------------
  T.penSeen = false;
  T.Board = class {
    constructor(wrap, opts = {}) {
      T._board = this;
      this.opts = Object.assign({ panZoom: false, minS: 2, maxS: 120 }, opts);
      this.cv = T.h('canvas', { class: 'board' });
      this.ctx = this.cv.getContext('2d');
      this.view = { s: 10, ox: 0, oy: 0 };
      this.touches = new Map(); this.toolId = null; this.dirty = true; this.alive = true; this.animate = false; this.time = 0;
      this.s3 = null;
      let el = this.cv;
      if (opts.surface && T.G3 && T.G3.on()) {
        this.s3 = T.G3.surface(this, wrap, opts.surface);
        el = T.G3.renderer.domElement;
        T.G3.onResize = () => this.s3.layout();
        this.s3.layout();
      } else {
        wrap.append(this.cv);
        this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(wrap);
      }
      this.el = el;
      const L = { pointerdown: (e) => this._down(e), pointermove: (e) => this._move(e), pointerup: (e) => this._up(e), pointercancel: (e) => this._up(e, true),
        wheel: (e) => { if (!this.opts.panZoom) return; e.preventDefault(); const i = this._info(e); if (!i) return; const k = Math.exp(-e.deltaY * 0.0015); this.zoomAt(i.sx, i.sy, k); },
        contextmenu: (e) => e.preventDefault() };
      Object.entries(L).forEach(([k, f]) => el.addEventListener(k, f, k === 'wheel' ? { passive: false } : undefined));
      this._L = L;
      let last = performance.now();
      const loop = (t) => {
        if (!this.alive) return;
        this.raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (t - last) / 1000); last = t; this.time += dt;
        if (this.update) this.update(dt);
        if (this.dirty || this.animate) { this.dirty = false; this.render(); }
      };
      this.raf = requestAnimationFrame(loop);
      T.onUnmount(() => this.destroy());
      if (!this.s3) setTimeout(() => this.resize(), 0);
    }
    destroy() { this.alive = false; cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); Object.entries(this._L).forEach(([k, f]) => this.el.removeEventListener(k, f)); }
    resize() {
      if (this.s3) return;
      const r = this.cv.parentElement.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.dpr = dpr; this.w = r.width; this.h = r.height;
      this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
      this.cv.style.width = r.width + 'px'; this.cv.style.height = r.height + 'px';
      if (this.onResize) this.onResize();
      this.dirty = true;
    }
    render() { const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.w, this.h); if (this.draw) this.draw(c); if (this.s3) this.s3.upload(); }
    bg(c, color) { if (this.s3) return; c.fillStyle = color; c.fillRect(0, 0, this.w, this.h); }
    toW(sx, sy) { return P((sx - this.view.ox) / this.view.s, (sy - this.view.oy) / this.view.s); }
    toS(x, y) { if (typeof x === 'object') { y = x.y; x = x.x; } return P(x * this.view.s + this.view.ox, y * this.view.s + this.view.oy); }
    fit(bb, pad = 30) {
      const s = Math.min((this.w - pad * 2) / bb.w, (this.h - pad * 2) / bb.h);
      this.view.s = T.clamp(s, this.opts.minS, this.opts.maxS);
      this.view.ox = this.w / 2 - (bb.x + bb.w / 2) * this.view.s;
      this.view.oy = this.h / 2 - (bb.y + bb.h / 2) * this.view.s;
      this.dirty = true;
    }
    zoomAt(sx, sy, k) {
      const w = this.toW(sx, sy);
      this.view.s = T.clamp(this.view.s * k, this.opts.minS, this.opts.maxS);
      this.view.ox = sx - w.x * this.view.s; this.view.oy = sy - w.y * this.view.s; this.dirty = true;
      if (this.onView) this.onView();
    }
    isTool(e) {
      if (e.pointerType === 'pen') { T.penSeen = true; return true; }
      if (e.pointerType === 'mouse') return e.button !== 1 && !e.altKey;
      if (T.S.settings.finger) return this.touches.size === 0;
      return !T.penSeen && this.touches.size === 0;
    }
    _info(e) {
      let sx, sy;
      if (this.s3) { const uv = this.s3.uvFromEvent(e); if (!uv) return null; sx = uv.x * this.w; sy = (1 - uv.y) * this.h; }
      else { const r = this.cv.getBoundingClientRect(); sx = e.clientX - r.left; sy = e.clientY - r.top; }
      const w = this.toW(sx, sy);
      return { x: w.x, y: w.y, sx, sy, p: e.pointerType === 'pen' ? (e.pressure || 0.01) : 0.5, type: e.pointerType, t: performance.now(), e };
    }
    _down(e) {
      if (e.target !== this.el) return;
      e.preventDefault();
      const i = this._info(e); if (!i) return;
      try { this.el.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.toolId == null && this.isTool(e)) { this.toolId = e.pointerId; this.lastToolType = e.pointerType; if (this.onDown) this.onDown(i); this.dirty = true; return; }
      if (e.pointerType === 'touch' || e.pointerType === 'mouse') {
        if (this.toolId != null && e.pointerType === 'touch' && this.lastToolType === 'touch') { if (this.onCancel) this.onCancel(); this.toolId = null; }
        this.touches.set(e.pointerId, { sx: i.sx, sy: i.sy });
        if (this.onTouch) this.onTouch('down', i, this.touches);
      }
    }
    _move(e) {
      if (e.pointerId === this.toolId) {
        const ce = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        if (this.onMove) { if (ce.length > 1) ce.forEach((c) => { const i = this._info(c); if (i) this.onMove(i); }); else { const i = this._info(e); if (i) this.onMove(i); } }
        this.dirty = true; return;
      }
      if (e.pointerType === 'pen' && e.buttons === 0 && this.onHover) { const i = this._info(e); if (i) { this.onHover(i); this.dirty = true; } return; }
      if (this.touches.has(e.pointerId)) {
        const i = this._info(e); if (!i) return; const prev = this.touches.get(e.pointerId);
        if (this.opts.panZoom) {
          if (this.touches.size === 1) { this.view.ox += i.sx - prev.sx; this.view.oy += i.sy - prev.sy; if (this.onView) this.onView(); }
          else if (this.touches.size === 2) {
            const other = [...this.touches.entries()].find(([k]) => k !== e.pointerId)[1];
            const d0 = Math.hypot(prev.sx - other.sx, prev.sy - other.sy), d1 = Math.hypot(i.sx - other.sx, i.sy - other.sy);
            const mx = (i.sx + other.sx) / 2, my = (i.sy + other.sy) / 2;
            this.view.ox += (i.sx - prev.sx) / 2; this.view.oy += (i.sy - prev.sy) / 2;
            if (d0 > 10) this.zoomAt(mx, my, d1 / d0);
          }
          this.dirty = true;
        }
        this.touches.set(e.pointerId, { sx: i.sx, sy: i.sy });
        if (this.onTouch) this.onTouch('move', i, this.touches);
      }
    }
    _up(e, cancel) {
      if (e.pointerId === this.toolId) { this.toolId = null; if (cancel && this.onCancel) this.onCancel(); else if (this.onUp) { const i = this._info(e); this.onUp(i || { x: 0, y: 0, sx: 0, sy: 0, p: 0, t: performance.now(), e }); } this.dirty = true; return; }
      if (this.touches.has(e.pointerId)) { this.touches.delete(e.pointerId); if (this.onTouch) this.onTouch('up', this._info(e) || {}, this.touches); }
    }
  };

  // ---------- Fotoğraf dokuları (2D çizimler için) ----------
  const imgCache = {};
  T.img = (file) => { if (!imgCache[file]) { const im = new Image(); im.onload = () => { if (T._board) T._board.dirty = true; }; im.src = 'assets/tex/' + file; imgCache[file] = im; } const im = imgCache[file]; return im.complete && im.naturalWidth ? im : null; };
  // kumaş -> (dosya, karo boyu cm, renkli mi)
  T.FAB2D = { pamuk: ['rough_linen_d.jpg', 7], keten: ['rough_linen_d.jpg', 9], yun: ['poly_wool_herringbone_d.jpg', 10], ipek: ['rough_linen_d.jpg', 4, 0.35], saten: ['rough_linen_d.jpg', 4, 0.3], jarse: ['cotton_jersey_d.jpg', 6], kot: ['denim_c.jpg', 12, 1, true], kadife: ['ribbed_corduroy_d.jpg', 8], dosemelik: ['waffle_pique_cotton_d.jpg', 7] };
  const tintCache = {};
  const tinted = (key) => {
    const f = T.FAB2D[key] || T.FAB2D.pamuk; const fab = T.FABRICS[key] || T.FABRICS.pamuk;
    const ck = key; if (tintCache[ck]) return tintCache[ck];
    const im = T.img(f[0]); if (!im) return null;
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
    if (f[3]) { x.drawImage(im, 0, 0); }
    else {
      x.fillStyle = fab.renk; x.fillRect(0, 0, c.width, c.height);
      x.globalAlpha = f[2] != null ? f[2] : 1; x.globalCompositeOperation = 'multiply'; x.drawImage(im, 0, 0);
      x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.18; x.drawImage(im, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    tintCache[ck] = c; return c;
  };
  // ctx üzerinde kumaş deseni: tile = karo boyu (px); ox,oy,ang desenin hizalanması
  T.fabricFill = (ctx, key, pxPerCm, ox = 0, oy = 0, ang = 0) => {
    const t = tinted(key); const fab = T.FABRICS[key] || T.FABRICS.pamuk;
    if (!t) return fab.renk;
    const pat = ctx.createPattern(t, 'repeat'); const f = T.FAB2D[key] || T.FAB2D.pamuk;
    const k = (f[1] * pxPerCm) / t.width;
    if (pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix().translate(ox, oy).rotate(ang * 180 / Math.PI).scale(k));
    return pat;
  };
  T.paperFill = (ctx, pxPerCm, ox = 0, oy = 0) => {
    const im = T.img('kraft_c.jpg'); if (!im) return T.COL.paper;
    const pat = ctx.createPattern(im, 'repeat'); const k = (40 * pxPerCm) / im.naturalWidth;
    if (pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix().translate(ox, oy).scale(k));
    return pat;
  };

  // Çizim yardımcıları
  T.path = (c, pts, close = false) => { if (!pts.length) return; c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y); if (close) c.closePath(); };
  // pürüzsüz yol: noktaların ortalarından ikinci dereceden eğri (el titremesi kırık çizgi gibi görünmez)
  T.spathSmooth = (b, c, pts) => { if (pts.length < 3) return T.spath(b, c, pts); const S = pts.map((q) => b.toS(q)); c.beginPath(); c.moveTo(S[0].x, S[0].y); for (let i = 1; i < S.length - 1; i++) { const mx = (S[i].x + S[i + 1].x) / 2, my = (S[i].y + S[i + 1].y) / 2; c.quadraticCurveTo(S[i].x, S[i].y, mx, my); } const l = S[S.length - 1]; c.lineTo(l.x, l.y); };
  // kalem dengeleyici: hızlıyken az, yavaşken çok yumuşatır (one-euro benzeri)
  T.stabilize = (st, raw, tMs) => { if (!st.s) { st.s = raw; st.t = tMs; return raw; } const dt = Math.max(1, tMs - st.t) / 1000; const v = Math.hypot(raw.x - st.s.x, raw.y - st.s.y) / dt; const a = Math.min(0.75, 0.22 + v / 160); st.s = { x: st.s.x + (raw.x - st.s.x) * a, y: st.s.y + (raw.y - st.s.y) * a }; st.t = tMs; return st.s; };
  T.spath = (b, c, pts, close = false) => { if (!pts.length) return; c.beginPath(); const s0 = b.toS(pts[0]); c.moveTo(s0.x, s0.y); for (let i = 1; i < pts.length; i++) { const s = b.toS(pts[i]); c.lineTo(s.x, s.y); } if (close) c.closePath(); };
  T.COL = {
    mat: '#1d4a3f', matLine: 'rgba(255,255,255,0.10)', matLine2: 'rgba(255,255,255,0.22)',
    paper: '#e7d7b5', paperLine: 'rgba(120,90,40,0.18)', paperLine2: 'rgba(120,90,40,0.35)',
    ink: '#2a2118', red: '#c8343a', chalk: '#e8f2ff', chalkBlue: '#7fb3e0', tape: '#f2c230', wood: '#6b4a2f', steel: '#9aa3ad', good: '#3f9b5a', warn: '#d98a1c', bad: '#c8343a',
  };
  T.font = (px, w = 500, fam = 'Plex') => `${w} ${px}px ${fam === 'Mono' ? '"IBM Plex Mono", ui-monospace, monospace' : fam === 'Disp' ? '"Big Shoulders Display", "Arial Narrow", sans-serif' : '"IBM Plex Sans", system-ui, sans-serif'}`;

  // Puan -> yıldız/etiket
  T.grade = (q) => (q >= 90 ? 'Kusursuz' : q >= 78 ? 'Çok iyi' : q >= 62 ? 'İyi' : q >= 45 ? 'Kabul edilir' : 'Zayıf');
  T.stars = (q) => '★★★★★☆☆☆☆☆'.slice(5 - Math.round(T.clamp(q, 0, 100) / 20), 10 - Math.round(T.clamp(q, 0, 100) / 20));
  T.scoreFromErr = (err, good, bad) => T.clamp(100 - ((err - good) / (bad - good)) * 100, 0, 100) * (err <= good ? 1 : 1);
  T.scoreErr = (err, good, bad) => err <= good ? 100 : err >= bad ? 0 : 100 * (1 - (err - good) / (bad - good));

  T.updateBar = () => {
    const b = T.$('#barStats'); if (!b) return;
    const S = T.S; const hh = Math.floor(S.hour), mm = Math.round((S.hour - hh) * 60);
    b.innerHTML = `<span>Gün <b>${S.day}</b></span><span><b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b></span><span><b>${T.money(S.money)}</b></span><span>Ün <b>${S.rep}</b></span>`;
  };
})();
