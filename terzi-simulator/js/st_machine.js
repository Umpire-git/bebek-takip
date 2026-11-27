'use strict';
/* MAKİNE İSTASYONU — iğne, masura, üst iplik, alt iplik, bakım, overlok */
(function () {
  const T = window.T; const P = T.P;

  // Makinenin dikişe hazır olup olmadığı
  T.machineIssues = () => {
    const m = T.S.machine; const out = [];
    if (!m.needle) out.push('igne');
    if (!m.bobbinIn || m.bobbin <= 0.02) out.push('masura');
    if (!m.threaded) out.push('iplik');
    if (!m.bobbinUp) out.push('alt');
    return out;
  };
  T.PHASES = { igne: 'İğne', masura: 'Masura', iplik: 'Üst iplik', alt: 'Alt ipliği çıkar', bakim: 'Bakım', overlok: 'Overlok iplikleri' };

  // Makine yerel koordinatları (1000 x 560)
  const HS = {
    makara: P(700, 92), kilavuz1: P(520, 132), disk: P(318, 178), yay: P(296, 312), kol: P(252, 162), kilavuz2: P(212, 344), igne: P(203, 414),
  };
  const ORDER = ['makara', 'kilavuz1', 'disk', 'yay', 'kol', 'kilavuz2', 'igne'];
  const NAMES = { makara: 'Makara pimi', kilavuz1: 'Üst iplik kılavuzu', disk: 'Gerginlik diskleri (kanaldan aşağı)', yay: 'U dönüşü / gerginlik yayı', kol: 'İplik kolu (yukarı)', kilavuz2: 'İğne mili kılavuzu', igne: 'İğne deliği (önden arkaya)' };

  T.stations.machine = (cfg = {}) => new Promise((resolve) => {
    const m = T.S.machine; const fab = cfg.fabric ? T.FABRICS[cfg.fabric] : null;
    let phases = cfg.phases || T.machineIssues(); if (!phases.length) phases = ['iplik'];
    if (cfg.addBakim && !phases.includes('bakim')) phases.push('bakim');
    let ph = 0; const scores = {};
    const L = T.layout({ title: 'Dikiş makinesi', station: 'Makine başı', sub: cfg.sub || 'Ev tipi düz-zikzak makine' });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: false, minS: 0.1 });
    const view = () => board.fit({ x: 40, y: 20, w: 960, h: 520 }, 10);
    board.onResize = view;

    // makine durumu (bu oturum)
    const st = { foot: 'down', wheel: 0.9, visited: [], footAtDisk: null, trail: [], bobPhase: 0, winding: false, onPin: false, guide: false, pushed: false, holdTop: false, turned: 0, lintBlobs: [], drops: 0, plateOpen: false, ovOrder: [], needleSel: null, orient: null, pushedNeedle: false, screw: false };
    const takeUpY = () => 150 + 46 * (1 - Math.cos(st.wheel)) / 2;
    const needleY = () => 396 + 30 * (1 - Math.cos(st.wheel)) / 2;
    const wheelTop = () => { const a = ((st.wheel % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return a < 0.4 || a > Math.PI * 2 - 0.4; };

    const cur = () => phases[ph];
    // -------- çizim --------
    const drawMachine = (c) => {
      const S = (x, y) => board.toS(x, y); const k = board.view.s;
      const body = '#e9e6df', shade = '#c9c4ba', dark = '#3b3f45';
      c.lineJoin = 'round';
      // masa
      c.fillStyle = '#6b4a2f'; const t0 = S(0, 500); c.fillRect(0, t0.y, board.w, board.h - t0.y);
      // taban
      const rr = (x, y, w, h, r, f) => { const a = S(x, y); c.fillStyle = f; c.beginPath(); c.roundRect(a.x, a.y, w * k, h * k, r * k); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.stroke(); };
      rr(80, 420, 860, 80, 14, body); rr(760, 120, 150, 320, 20, body); rr(150, 110, 760, 100, 26, body); rr(120, 120, 180, 300, 22, body);
      // iğne plakası
      rr(150, 418, 140, 12, 3, '#b9bec4');
      // ayak kolu
      const fl = st.foot === 'up'; c.strokeStyle = dark; c.lineWidth = 6 * k; const fa = S(285, 250), fb = S(fl ? 318 : 322, fl ? 222 : 262); c.beginPath(); c.moveTo(fa.x, fa.y); c.lineTo(fb.x, fb.y); c.stroke();
      // baskı ayağı
      const fy = fl ? 404 : 418; rr(176, fy - 18, 12, 18, 2, '#8d939a'); rr(168, fy - 2, 58, 8, 3, '#9aa3ad');
      // iğne mili + iğne
      const ny = needleY(); rr(198, 300, 10, ny - 300 - 26, 2, '#8d939a');
      c.strokeStyle = m.needle ? '#c0c6cc' : 'rgba(0,0,0,0)'; c.lineWidth = 2.4 * k; const n1 = S(203, ny - 26), n2 = S(203, ny + 16); c.beginPath(); c.moveTo(n1.x, n1.y); c.lineTo(n2.x, n2.y); c.stroke();
      // ön kanal (gerginlik)
      rr(286, 140, 44, 190, 10, shade);
      // gerginlik düğmesi
      const td = S(250, 205); c.fillStyle = dark; c.beginPath(); c.arc(td.x, td.y, 18 * k, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = T.font(Math.max(10, 16 * k), 700, 'Mono'); c.textAlign = 'center'; c.fillText(T.fmt(m.tension, 1), td.x, td.y + 5 * k); c.textAlign = 'left';
      // iplik kolu
      const ty = takeUpY(); rr(236, ty - 10, 34, 20, 6, dark); const eye = S(252, ty); c.fillStyle = '#fff'; c.beginPath(); c.arc(eye.x, eye.y, 4 * k, 0, 7); c.fill();
      // volan
      const w = S(940, 210); c.fillStyle = '#d8d3ca'; c.beginPath(); c.arc(w.x, w.y, 80 * k, 0, 7); c.fill(); c.strokeStyle = '#8f8a80'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = dark; c.lineWidth = 4 * k; c.beginPath(); c.moveTo(w.x, w.y); c.lineTo(w.x + Math.sin(st.wheel) * 70 * k, w.y - Math.cos(st.wheel) * 70 * k); c.stroke();
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.font = T.font(11, 600); c.fillText('VOLAN', w.x - 20, w.y + 95 * k);
      // makara
      const sp = S(700, 80); c.fillStyle = '#c8343a'; c.fillRect(sp.x - 12 * k, sp.y - 30 * k, 24 * k, 30 * k); c.fillStyle = '#8b1f24'; c.fillRect(sp.x - 15 * k, sp.y - 33 * k, 30 * k, 5 * k); c.fillRect(sp.x - 15 * k, sp.y - 2 * k, 30 * k, 5 * k);
      // masura sarıcı
      const bw = S(860, 104); c.fillStyle = st.onPin ? '#d4b26a' : '#888'; c.beginPath(); c.arc(bw.x, bw.y, 12 * k, 0, 7); c.fill();
      if (st.onPin) { c.fillStyle = '#c8343a'; c.beginPath(); c.arc(bw.x, bw.y, 4 + 8 * k * Math.min(1, st.fill || 0), 0, 7); c.fill(); }
      // kılavuz
      const g1 = S(520, 125); c.fillStyle = dark; c.fillRect(g1.x - 8 * k, g1.y, 16 * k, 10 * k);
      // masura kapağı
      rr(160, 434, 90, 18, 4, st.plateOpen ? '#2b2b2b' : '#a9b0b7');
      // etiketler (ders modunda veya öğrenildiyse)
      if (cur() === 'iplik' || cfg.labels) {
        ORDER.forEach((n, i) => {
          const p = n === 'kol' ? P(252, takeUpY()) : HS[n]; const q = S(p.x, p.y);
          const done = st.visited.includes(n);
          c.strokeStyle = done ? '#2f7d48' : 'rgba(43,123,214,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 14 * k + 4, 0, 7); c.stroke();
          if (T.S.learned.ipGecir || cfg.labels) { c.fillStyle = 'rgba(0,0,0,0.65)'; c.font = T.font(11, 600); c.fillText(String(i + 1), q.x + 14 * k + 6, q.y - 6); }
        });
      }
      // iplik izi
      if (st.trail.length > 1) { c.strokeStyle = '#c8343a'; c.lineWidth = 2; T.path(c, st.trail.map((p) => S(p.x, p.y))); c.stroke(); }
      // ayak durumu
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.font = T.font(12, 600); const fs = S(300, 238); c.fillText(fl ? 'ayak KALKIK' : 'ayak İNİK', fs.x + 20, fs.y);
    };
    const drawBobbinCase = (c) => {
      c.fillStyle = '#2a2d31'; c.fillRect(0, 0, board.w, board.h);
      const cx = board.w / 2, cy = board.h / 2, R = Math.min(board.w, board.h) * 0.3;
      c.fillStyle = '#555b62'; c.beginPath(); c.arc(cx, cy, R * 1.25, 0, 7); c.fill();
      c.fillStyle = '#8c939b'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
      if (cur() === 'bakim') {
        st.lintBlobs.forEach((b) => { if (b.r < 0.5) return; c.fillStyle = 'rgba(200,190,175,0.9)'; c.beginPath(); c.arc(cx + b.x * R, cy + b.y * R, b.r * R * 0.08, 0, 7); c.fill(); });
        const op = P(cx + R * 0.95, cy - R * 0.3); c.strokeStyle = '#f2c230'; c.lineWidth = 2; c.beginPath(); c.arc(op.x, op.y, 12, 0, 7); c.stroke(); c.fillStyle = '#f2c230'; c.font = T.font(12, 600); c.fillText('yağlama noktası', op.x + 16, op.y + 4);
        for (let i = 0; i < st.drops; i++) { c.fillStyle = '#d9b44a'; c.beginPath(); c.arc(op.x - 4 + i * 6, op.y + 18 + i * 3, 3, 0, 7); c.fill(); }
      } else {
        // masura
        if (m.bobbinIn) { c.fillStyle = '#d6d0c4'; c.beginPath(); c.arc(cx, cy, R * 0.55, 0, 7); c.fill(); c.fillStyle = '#c8343a'; c.beginPath(); c.arc(cx, cy, R * 0.25 + R * 0.28 * Math.min(1, m.bobbin), 0, 7); c.fill(); c.fillStyle = '#d6d0c4'; c.beginPath(); c.arc(cx, cy, R * 0.18, 0, 7); c.fill(); }
        c.fillStyle = '#fff'; c.font = T.font(14, 600); c.textAlign = 'center'; c.fillText('Mekik yuvası (üstten görünüm) · ok = ipliğin çıkış yönü', cx, cy + R * 1.5); c.textAlign = 'left';
      }
    };
    board.draw = (c) => {
      c.fillStyle = '#2f3b36'; c.fillRect(0, 0, board.w, board.h);
      if (cur() === 'bakim' || (cur() === 'masura' && st.bobPhase >= 4)) drawBobbinCase(c); else drawMachine(c);
    };

    // -------- giriş --------
    const toM = (i) => P(i.x, i.y); // board dünya = makine yerel
    let drag = null;
    board.onDown = (i) => {
      const p = toM(i); const ph_ = cur();
      if (T.dist(p, P(940, 210)) < 85 && ph_ !== 'bakim') { drag = { wheel: Math.atan2(p.x - 940, -(p.y - 210)), start: st.wheel }; return; }
      if (T.dist(p, P(310, 240)) < 40 && ph_ !== 'bakim') { st.foot = st.foot === 'up' ? 'down' : 'up'; T.beep(300, 0.03, 'square', 0.03); renderPanel(); return; }
      if (ph_ === 'iplik') { st.trail = [p]; visit(p); drag = { thread: true }; return; }
      if (ph_ === 'bakim') { drag = { brush: true }; brush(i); return; }
    };
    board.onMove = (i) => {
      const p = toM(i);
      if (drag && drag.wheel != null) {
        const a = Math.atan2(p.x - 940, -(p.y - 210)); let d = a - drag.wheel; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        drag.wheel = a; st.wheel -= d; // kendine doğru = saat yönünün tersi (ekranda sol)
        if (cur() === 'alt' && st.holdTop) st.turned += -d;
        board.dirty = true; return;
      }
      if (drag && drag.thread) { st.trail.push(p); visit(p); }
      if (drag && drag.brush) brush(i);
    };
    board.onUp = () => { if (drag && drag.thread) renderPanel(); if (drag && drag.wheel != null) renderPanel(); drag = null; };

    const visit = (p) => {
      ORDER.forEach((n) => {
        const hp = n === 'kol' ? P(252, takeUpY()) : HS[n];
        if (T.dist(p, hp) < 22 && st.visited[st.visited.length - 1] !== n && !st.visited.includes(n)) {
          st.visited.push(n); T.beep(500 + st.visited.length * 80, 0.03, 'sine', 0.04);
          if (n === 'disk') st.footAtDisk = st.foot;
          if (n === 'kol') st.leverTop = wheelTop() || takeUpY() < 160;
        }
      });
    };
    const brush = (i) => {
      const cx = board.w / 2, cy = board.h / 2, R = Math.min(board.w, board.h) * 0.3;
      const ox = board.view.ox, oy = board.view.oy, s = board.view.s; const sx = i.x * s + ox, sy = i.y * s + oy;
      st.lintBlobs.forEach((b) => { const bx = cx + b.x * R, by = cy + b.y * R; if (Math.hypot(sx - bx, sy - by) < b.r * R * 0.08 + 14) b.r = Math.max(0, b.r - 0.15); });
      board.dirty = true;
    };

    // -------- paneller --------
    const nextPhase = (score) => { scores[cur()] = score; ph++; if (ph >= phases.length) return finish(); st.trail = []; st.visited = []; renderPanel(); board.dirty = true; };
    const renderPanel = () => {
      L.controls.innerHTML = ''; const p = cur(); board.dirty = true;
      const steps = phases.map((x, i) => `<span class="chip ${i < ph ? 'done' : i === ph ? 'on' : ''}">${T.PHASES[x]}</span>`).join('');
      if (p === 'igne') {
        L.setTask(`<div class="chips">${steps}</div><h3>İğne seç ve tak</h3><p>${fab ? `Bu işte kumaş: <b>${fab.ad}</b>.` : ''} Doğru iğneyi seç, yönünü ayarla, yuvasına sonuna kadar it ve vidayı sık.</p>`);
        const opts = Object.keys(T.NEEDLES).map((id) => T.h('button', { class: 'card' + (st.needleSel === id ? ' on' : '') + (T.S.needles[id] ? '' : ' disabled'), onclick: () => { if (!T.S.needles[id]) { T.toast('Bu iğneden yok. Dükkândan al.', 'warn'); return; } st.needleSel = id; renderPanel(); } }, T.h('b', { text: T.NEEDLES[id].ad }), T.h('span', { text: T.NEEDLES[id].uygun }), T.h('small', { text: 'Stok: ' + (T.S.needles[id] || 0) })));
        L.controls.append(T.h('div', { class: 'cards' }, opts));
        L.controls.append(T.h('div', { class: 'lbl', text: 'Düz yüzü nereye bakacak?' }), T.seg([{ v: 'arka', l: 'Arkaya' }, { v: 'on', l: 'Öne' }], st.orient, (v) => { st.orient = v; renderPanel(); }));
        L.controls.append(T.h('div', { class: 'row' }, T.btn(st.pushedNeedle ? '✓ Sonuna kadar itildi' : 'Yuvaya sonuna kadar it', () => { st.pushedNeedle = true; renderPanel(); }), T.btn(st.screw ? '✓ Vida sıkıldı' : 'Vidayı sık', () => { st.screw = true; renderPanel(); })));
        L.controls.append(T.h('div', { class: 'row' }, T.btn('İğneyi taktım', () => {
          if (!st.needleSel || !st.orient) { T.toast('İğne ve yön seç.', 'warn'); return; }
          if (!st.screw) { L.say('Vida sıkılmadan iğne ilk dikişte düşer!', 'warn'); return; }
          T.S.needles[st.needleSel]--; m.needle = st.needleSel; m.needleWear = 0;
          m.needleOrient = st.orient === 'arka' && st.pushedNeedle ? 'ok' : 'hata';
          let sc = 100; const msgs = [];
          if (m.needleOrient !== 'ok') { sc -= 50; msgs.push(st.orient !== 'arka' ? 'Düz yüz öne bakıyor: iğne ters takıldı.' : 'İğne yuvaya tam oturmadı.'); }
          if (fab && !fab.igne.includes(st.needleSel)) { sc -= 30; msgs.push(`${fab.ad} için ${fab.igne.map((x) => T.NEEDLES[x].kisa).join(' / ')} uygun.`); }
          T.learn('igneTak'); T.save();
          if (msgs.length) L.say('Fark ettim ama söylemiyorum... Dikerken göreceksin. 😉', ''); else L.say('İğne doğru takıldı.', 'good');
          nextPhase(T.clamp(sc, 0, 100));
        }, 'primary'), wikiBtn('igneTak')));
      }
      if (p === 'masura') {
        const steps2 = ['Boş masurayı sarma miline tak', 'İpliği masura sarma kılavuzundan geçir', 'Sarma milini sağa it', 'Pedala bas ve masurayı doldur', 'Masurayı yuvaya yerleştir', 'İpliği yuvadaki kanaldan çek, kapağı kapat'];
        L.setTask(`<div class="chips">${steps}</div><h3>Masura (alt iplik)</h3><ol class="olist">${steps2.map((s, i) => `<li class="${i < st.bobPhase ? 'done' : i === st.bobPhase ? 'on' : ''}">${s}</li>`).join('')}</ol>`);
        if (st.bobPhase === 0) L.controls.append(T.btn('Masurayı mile tak', () => { st.onPin = true; st.fill = 0; st.bobPhase = 1; renderPanel(); }, 'primary'));
        if (st.bobPhase === 1) L.controls.append(T.btn('İpliği kılavuzdan geçir', () => { st.guide = true; st.bobPhase = 2; renderPanel(); }, 'primary'));
        if (st.bobPhase === 2) L.controls.append(T.btn('Mili sağa it', () => { st.pushed = true; st.bobPhase = 3; renderPanel(); }, 'primary'));
        if (st.bobPhase === 3) {
          const bar = T.h('div', { class: 'bar' }, T.h('i', { style: 'width:' + Math.round((st.fill || 0) * 100) + '%' }));
          const pedal = T.h('button', { class: 'btn primary big', text: 'PEDAL (basılı tut)' });
          let iv = null;
          const stop = () => { if (iv) { clearInterval(iv); iv = null; } };
          pedal.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); iv = setInterval(() => { st.fill = (st.fill || 0) + 0.018; bar.firstChild.style.width = Math.min(100, st.fill * 100) + '%'; board.dirty = true; if (st.fill > 1.08) stop(); T.beep(180 + st.fill * 60, 0.03, 'sawtooth', 0.01); }, 50); });
          ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => pedal.addEventListener(ev, stop));
          L.controls.append(T.h('div', { class: 'lbl', text: 'Doluluk' }), bar, pedal, T.btn('Bırak ve masurayı çıkar', () => { stop(); if ((st.fill || 0) < 0.3) { T.toast('Masura neredeyse boş.', 'warn'); return; } m.bobbin = Math.min(1, st.fill); m.overfill = st.fill > 1.0; st.bobPhase = 4; renderPanel(); }));
        }
        if (st.bobPhase === 4) {
          L.controls.append(T.h('p', { text: 'Masurayı yuvaya koyarken iplik hangi yöne dönerek çıkmalı?' }), T.h('div', { class: 'row' },
            T.btn('Saat yönünde (q)', () => { m.bobbinDir = 'ters'; st.bobPhase = 5; renderPanel(); }),
            T.btn('Saat yönünün tersine (P)', () => { m.bobbinDir = 'ok'; st.bobPhase = 5; renderPanel(); })));
        }
        if (st.bobPhase === 5) L.controls.append(T.btn('Kanaldan çek ve kapağı kapat', () => {
          m.bobbinIn = true; m.bobbinUp = false; let sc = 100; const msgs = [];
          if (m.overfill) { sc -= 35; msgs.push('Masurayı fazla doldurdun; yuvada sıkışabilir.'); }
          if (m.bobbin < 0.6) { sc -= 15; msgs.push('Masura yarım: çabuk biter.'); }
          if (m.bobbinDir !== 'ok') { sc -= 40; msgs.push('Masura ters yönde.'); }
          T.learn('masura'); T.save(); L.say(msgs.length ? 'Tamam... Bakalım dikiş ne diyecek.' : 'Masura hazır: %' + Math.round(m.bobbin * 100) + ' dolu.', msgs.length ? '' : 'good');
          nextPhase(T.clamp(sc, 0, 100));
        }, 'primary'));
        L.controls.append(wikiBtn('masura'));
      }
      if (p === 'iplik') {
        L.setTask(`<div class="chips">${steps}</div><h3>Üst ipliği geçir</h3><p>Kalemi makaradan başlatıp ipliği <b>sırayla</b> tüm noktalardan geçirerek iğne deliğinde bitir. Önce hazırlık: <b>baskı ayağı</b> kolu (ayak yazısının yanına dokun) ve <b>volan</b> (sürükleyerek çevir).</p><p class="how">Geçilen: ${st.visited.map((n) => NAMES[n].split(' (')[0]).join(' → ') || '—'}</p>`);
        L.controls.append(T.h('div', { class: 'row' },
          T.h('span', { class: 'pill ' + (st.foot === 'up' ? 'g' : 'w'), text: 'Ayak: ' + (st.foot === 'up' ? 'kalkık' : 'inik') }),
          T.h('span', { class: 'pill ' + (wheelTop() ? 'g' : 'w'), text: 'İplik kolu: ' + (wheelTop() ? 'en üstte' : 'aşağıda') })));
        L.controls.append(T.h('div', { class: 'row' }, T.btn('Baştan geçir', () => { st.visited = []; st.trail = []; renderPanel(); }, 'ghost'), T.btn('Bitti', () => {
          const v = st.visited; if (v[v.length - 1] !== 'igne') { L.say('İplik iğne deliğinde bitmeli.', 'warn'); return; }
          const faults = []; let sc = 100;
          const idx = (n) => v.indexOf(n);
          if (idx('disk') < 0 || st.footAtDisk === 'down') { faults.push('disk'); sc -= 45; }
          if (idx('kol') < 0 || idx('kol') < idx('disk')) { faults.push('kol'); sc -= 45; }
          else if (!st.leverTop) { faults.push('kolAlt'); sc -= 20; }
          if (idx('yay') < 0) { faults.push('yay'); sc -= 15; }
          if (idx('kilavuz1') < 0 || idx('kilavuz2') < 0) { faults.push('kilavuz'); sc -= 15; }
          m.faults = m.faults.filter((f) => !['disk', 'kol', 'kolAlt', 'yay', 'kilavuz'].includes(f)).concat(faults);
          m.threaded = true; m.bobbinUp = false; T.learn('ipGecir'); T.save();
          L.say(faults.length ? 'İplik takıldı. (Usta kaşlarını kaldırdı ama bir şey demedi.)' : 'Kusursuz geçirme!', faults.length ? '' : 'good');
          nextPhase(T.clamp(sc, 0, 100));
        }, 'primary'), wikiBtn('ipGecir')));
      }
      if (p === 'alt') {
        L.setTask(`<div class="chips">${steps}</div><h3>Alt ipliği yukarı çıkar</h3><ol class="olist"><li class="${st.holdTop ? 'done' : 'on'}">Üst ipliğin ucunu sol elinle tut</li><li class="${st.turned >= 6 ? 'done' : st.holdTop ? 'on' : ''}">Volanı <b>kendine doğru</b> bir tam tur çevir</li><li class="${st.turned >= 6 ? 'on' : ''}">Üst ipliği çek: alt iplik ilmek olarak çıkar</li></ol>`);
        L.controls.append(T.h('div', { class: 'row' }, T.btn(st.holdTop ? '✓ İplik tutuluyor' : 'Üst ipliği tut', () => { st.holdTop = true; st.turned = 0; renderPanel(); }),
          T.h('span', { class: 'pill', text: 'Tur: ' + T.fmt(Math.max(0, st.turned) / (Math.PI * 2), 1) })));
        L.controls.append(T.btn('İlmeği çek', () => {
          if (!st.holdTop) { L.say('Üst ipliği tutmazsan iğne ipliği içeri çeker, iplik çıkar.', 'warn'); return; }
          if (st.turned < Math.PI * 1.8) { L.say(st.turned < 0 ? 'Volanı ters çevirdin! Daima kendine doğru çevir.' : 'Henüz tam tur dönmedi.', 'warn'); return; }
          m.bobbinUp = true; T.save(); L.say('İki iplik de baskı ayağının altından arkaya alındı. Makine hazır.', 'good'); nextPhase(100);
        }, 'primary'));
      }
      if (p === 'bakim') {
        if (!st.lintBlobs.length) { const n = 6 + Math.round(m.lint / 10); for (let i = 0; i < n; i++) st.lintBlobs.push({ x: T.rnd(-0.9, 0.9), y: T.rnd(-0.9, 0.9), r: T.rnd(1.5, 3.5) }); }
        const left = st.lintBlobs.filter((b) => b.r > 0.5).length;
        L.setTask(`<div class="chips">${steps}</div><h3>Bakım</h3><p>İğne plakasını açtık. Mekik bölgesindeki tüyleri <b>fırçala</b> (kalemle üzerlerinden geç), sonra yağlama noktasına <b>1–2 damla</b> yağ damlat.</p><p class="how">Kalan tüy: ${left}</p>`);
        L.controls.append(T.h('div', { class: 'row' }, T.btn('Yağ damlat (' + st.drops + ')', () => { st.drops++; board.dirty = true; renderPanel(); }), T.btn('Bakımı bitir', () => {
          let sc = 100; const msgs = [];
          if (left > 0) { sc -= left * 6; msgs.push('Tüy kaldı.'); }
          if (st.drops === 0) { sc -= 25; msgs.push('Yağ unutuldu.'); }
          if (st.drops >= 3) { sc -= 25; m.faults.push('yag'); msgs.push('Fazla yağ! İlk dikişlerde kumaşa yağ lekesi bulaşabilir: hurda kumaşta deneme dikişi yap.'); }
          m.lint = left * 4; if (st.drops) m.oil = 1; T.learn('bakim'); T.save(); L.say(msgs.join(' ') || 'Makine tertemiz, yağlandı.', msgs.length ? 'warn' : 'good');
          nextPhase(T.clamp(sc, 0, 100));
        }, 'primary'), wikiBtn('bakim')));
        if (m.needleWear > 60) L.controls.append(T.h('p', { class: 'muted', text: 'İğnen körelmiş görünüyor (' + Math.round(m.needleWear) + ' m dikiş). İğne sekmesinden değiştir.' }));
      }
      if (p === 'overlok') {
        const thr = [{ id: 'alt', ad: 'Alt lüper', col: '#c8343a' }, { id: 'ust', ad: 'Üst lüper', col: '#2b7bd6' }, { id: 'sag', ad: 'Sağ iğne', col: '#2f9b5a' }, { id: 'sol', ad: 'Sol iğne', col: '#e0b22a' }];
        L.setTask(`<div class="chips">${steps}</div><h3>Overlok iplik geçirme</h3><p>4 iplikli overlokta iplikleri hangi sırayla geçirirsin? Sırayla dokun.</p><p class="how">Sıra: ${st.ovOrder.map((x) => thr.find((t) => t.id === x).ad).join(' → ') || '—'}</p>`);
        L.controls.append(T.h('div', { class: 'cards' }, thr.map((t) => T.h('button', { class: 'card' + (st.ovOrder.includes(t.id) ? ' on' : ''), style: `border-left:6px solid ${t.col}`, onclick: () => { if (!st.ovOrder.includes(t.id)) st.ovOrder.push(t.id); renderPanel(); } }, T.h('b', { text: t.ad })))));
        L.controls.append(T.h('div', { class: 'row' }, T.btn('Sıfırla', () => { st.ovOrder = []; renderPanel(); }, 'ghost'), T.btn('Geçirdim', () => {
          if (st.ovOrder.length < 4) return;
          const ok = st.ovOrder.join() === 'alt,ust,sag,sol';
          m.overlokThreaded = true; m.overlokFault = !ok; T.learn('overlok'); T.save();
          L.say(ok ? 'Doğru sıra: önce lüperler (alttan üste), sonra iğneler (sağdan sola).' : 'Hmm. Deneme dikişinde göreceğiz.', ok ? 'good' : '');
          nextPhase(ok ? 100 : 30);
        }, 'primary'), wikiBtn('overlok')));
      }
    };
    const wikiBtn = (id) => T.btn('Usta defteri', () => { const w = T.wiki(id); T.learn(id); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); }, 'ghost');
    const finish = () => {
      const vals = Object.values(scores); const score = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 100;
      T.gainXP('makine', score); T.save();
      resolve({ score, scores });
    };
    setTimeout(() => { view(); renderPanel(); L.say(cfg.intro || 'Makineyi tanı: üstte makara, önde gerginlik düğmesi ve kanal, solda iğne ve baskı ayağı, sağda volan.'); }, 40);
  });
})();
