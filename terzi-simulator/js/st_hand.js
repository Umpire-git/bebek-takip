'use strict';
/* EL DİKİŞİ İSTASYONU — gizli baskı, teyel, düğme, kopça, lastik, kırpma, söküm */
(function () {
  const T = window.T; const P = T.P;

  T.stations.hand = (cfg) => new Promise((resolve) => {
    const op = cfg.op; const job = cfg.job || { kumas: 'pamuk' }; const fab = T.FABRICS[job.kumas] || T.FABRICS.pamuk;
    const L = T.layout({ title: op.ad, station: 'İstasyon · El işi', sub: fab.ad });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: false, surface: T.Atelier && { center: [T.Atelier.HAND.x, T.Atelier.HAND.y + 0.15, T.Atelier.HAND.z], width: 62, tilt: 64, px: 1200 } });
    const tur = op.tur;
    const region = { gizliBaski: [0, 0, 22, 8], teyel: [0, 0, 24, 9], dugme: [0, 0, 10, 8], kopca: [0, 0, 14, 8], lastik: [0, 0, 44, 14], kirp: [0, 0, 24, 24], sokum: [0, 0, 22, 8] }[tur];
    const view = () => board.fit({ x: region[0], y: region[1], w: region[2], h: region[3] }, 24);
    board.onResize = view;
    const S = { taps: [], stroke: null, strokes: [], front: false, match: false, matchOut: false, wrapAng: 0, wrapping: false, knot: false, done: false, tears: 0, cutStitches: new Set(), pinEnd: false, prog: 0, offs: 0, lastAng: null, kopIdx: 0, kopCount: [0, 0, 0, 0] };
    const thread = fab.renk === '#7a2e3a' || fab.renk === '#3e5b82' || fab.renk === '#5d6474' ? '#f0e2c0' : '#7a1f2b';

    // -------- geometri --------
    const FOLD = 4.2; // gizli baskı: kıvrım kenarı
    const BTN = P(5, 4), HOLES = [P(4.6, 3.6), P(5.4, 3.6), P(4.6, 4.4), P(5.4, 4.4)];
    const KOP = [P(4, 3.5), P(4, 4.5), P(10, 3.5), P(10, 4.5)];
    const CHAN = T.catmull([P(2, 7), P(10, 6.2), P(18, 7.8), P(26, 6.4), P(34, 7.6), P(42, 7)], 12);
    const CORN = [P(5, 5), P(19, 5), P(19, 19), P(5, 19)];
    const SOK = []; for (let x = 2; x < 20; x += 0.28) SOK.push({ a: P(x, 4), b: P(x + 0.22, 4) });

    board.draw = (c) => {
      const k = board.view.s; const S_ = (p) => board.toS(p);
      board.bg(c, '#5a4634');
      const a = S_(P(region[0], region[1])), b = S_(P(region[2], region[3]));
      if (board.s3) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(a.x + 4, a.y + 5, b.x - a.x, b.y - a.y); }
      c.fillStyle = T.fabricFill(c, job.kumas, k, a.x, a.y); c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      c.lineCap = 'round';
      if (tur === 'gizliBaski') {
        const f = S_(P(0, FOLD)); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(a.x, f.y, b.x - a.x, b.y - f.y);
        c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x, f.y); c.lineTo(b.x, f.y); c.stroke();
        c.fillStyle = 'rgba(0,0,0,0.6)'; c.font = T.font(12, 600); c.fillText(S.front ? 'ÖN YÜZ (dışarıdan görünüm)' : 'ana kumaş (ters yüz)', a.x + 8, a.y + 18); if (!S.front) c.fillText('kıvrılmış etek ucu', a.x + 8, f.y + 20);
        if (S.front) { c.fillStyle = 'rgba(0,0,0,0.75)'; S.taps.filter((t) => t.z === 'g').forEach((t) => { const q = S_(t.p); const sz = T.clamp((FOLD - t.p.y) * 4, 0.6, 3.5); c.beginPath(); c.arc(q.x, q.y - 20, sz, 0, 7); c.fill(); }); }
        else drawThreadPath(c, S.taps.map((t) => t.p));
      }
      if (tur === 'teyel') { const y = S_(P(0, 4.5)).y; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(a.x, y); c.lineTo(b.x, y); c.stroke(); c.setLineDash([]); for (let i = 1; i < S.taps.length; i += 2) { const p1 = S_(S.taps[i - 1].p), p2 = S_(S.taps[i].p); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.stroke(); } S.taps.forEach((t) => { const q = S_(t.p); c.fillStyle = '#333'; c.beginPath(); c.arc(q.x, q.y, 2, 0, 7); c.fill(); }); }
      if (tur === 'dugme') {
        const q = S_(BTN); if (S.match && !S.matchOut) { const m1 = S_(P(3, 4)), m2 = S_(P(7, 4)); c.strokeStyle = '#d8b27a'; c.lineWidth = 0.25 * k; c.beginPath(); c.moveTo(m1.x, m1.y); c.lineTo(m2.x, m2.y); c.stroke(); }
        c.fillStyle = '#efe9dc'; c.beginPath(); c.arc(q.x, q.y, 1.4 * k, 0, 7); c.fill(); c.strokeStyle = '#b8ad95'; c.lineWidth = 2; c.stroke();
        HOLES.forEach((h, i) => { const hq = S_(h); c.fillStyle = '#3a3226'; c.beginPath(); c.arc(hq.x, hq.y, 0.14 * k, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,0.5)'; c.font = T.font(10, 600); c.fillText(String(i + 1), hq.x + 0.2 * k, hq.y - 0.2 * k); });
        c.strokeStyle = thread; c.lineWidth = 2; for (let i = 1; i < S.taps.length; i++) { if (i % 2 === 0) continue; const p1 = S_(S.taps[i - 1].p), p2 = S_(S.taps[i].p); c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.stroke(); }
        if (S.wrapping || S.wrapAng > 0) { c.strokeStyle = thread; c.lineWidth = 1.5; const turns = Math.floor(S.wrapAng / (Math.PI * 2)); for (let i = 0; i < turns; i++) { c.beginPath(); c.ellipse(q.x, q.y + 1.7 * k + i * 3, 0.5 * k, 0.15 * k, 0, 0, 7); c.stroke(); } c.fillStyle = '#fff'; c.font = T.font(12, 600); c.fillText('sap: ' + turns + ' tur', q.x + 1.8 * k, q.y + 1.8 * k); }
      }
      if (tur === 'kopca') {
        [[KOP[0], KOP[1], 'kanca'], [KOP[2], KOP[3], 'göz']].forEach(([p1, p2, ad]) => { const q1 = S_(p1), q2 = S_(p2); c.strokeStyle = '#999'; c.lineWidth = 0.18 * k; c.beginPath(); c.arc(q1.x, q1.y, 0.35 * k, 0, 7); c.stroke(); c.beginPath(); c.arc(q2.x, q2.y, 0.35 * k, 0, 7); c.stroke(); c.beginPath(); c.moveTo(q1.x + 0.35 * k, q1.y); c.lineTo(q1.x + 1.6 * k, (q1.y + q2.y) / 2); c.lineTo(q2.x + 0.35 * k, q2.y); c.stroke(); c.fillStyle = '#fff'; c.font = T.font(12, 600); c.fillText(ad, q1.x - 0.4 * k, q1.y - 0.8 * k); });
        KOP.forEach((p, i) => { const q = S_(p); const n = S.kopCount[i]; c.strokeStyle = thread; c.lineWidth = 1.2; for (let j = 0; j < n; j++) { const an = j / 6 * Math.PI * 2; c.beginPath(); c.moveTo(q.x + Math.cos(an) * 0.2 * k, q.y + Math.sin(an) * 0.2 * k); c.lineTo(q.x + Math.cos(an) * 0.55 * k, q.y + Math.sin(an) * 0.55 * k); c.stroke(); } if (i === S.kopIdx && !S.done) { c.strokeStyle = '#2b7bd6'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 0.7 * k, 0, 7); c.stroke(); } });
      }
      if (tur === 'lastik') {
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.4 * k; T.spath(board, c, CHAN); c.stroke(); c.strokeStyle = shade(); c.lineWidth = 1.1 * k; c.stroke();
        const pp = T.pointAt(CHAN, S.prog).p; const q = S_(pp); c.strokeStyle = '#cfd3d8'; c.lineWidth = 3; c.beginPath(); c.ellipse(q.x, q.y, 0.9 * k, 0.3 * k, 0, 0, 7); c.stroke();
        c.strokeStyle = '#f4f4f4'; c.lineWidth = 0.6 * k; T.spath(board, c, CHAN.filter((p, i) => T.polyLen(CHAN.slice(0, i + 1)) <= S.prog)); c.stroke();
        const st = S_(CHAN[0]); c.fillStyle = S.pinEnd ? '#2f7d48' : '#c8343a'; c.beginPath(); c.arc(st.x - 0.6 * k, st.y, 5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = T.font(11, 600); c.fillText(S.pinEnd ? 'uç tutturuldu' : 'lastiğin diğer ucu', st.x - 0.6 * k, st.y + 18);
      }
      if (tur === 'kirp') {
        c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1; T.spath(board, c, [P(3.5, 3.5), P(20.5, 3.5), P(20.5, 20.5), P(3.5, 20.5)], true); c.stroke();
        c.strokeStyle = thread; c.lineWidth = 2; c.setLineDash([4, 2]); T.spath(board, c, CORN, true); c.stroke(); c.setLineDash([]);
        S.strokes.forEach((s) => { c.strokeStyle = '#111'; c.lineWidth = 2; T.spath(board, c, [s[0], s[s.length - 1]]); c.stroke(); });
      }
      if (tur === 'sokum') {
        SOK.forEach((s, i) => { if (S.cutStitches.has(i)) return; const a2 = S_(s.a), b2 = S_(s.b); c.strokeStyle = thread; c.lineWidth = 2.2; c.beginPath(); c.moveTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.stroke(); });
        c.fillStyle = 'rgba(255,255,255,0.8)'; S.tearPts && S.tearPts.forEach((p) => { const q = S_(p); c.beginPath(); c.moveTo(q.x - 8, q.y - 3); c.lineTo(q.x + 8, q.y + 3); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); });
      }
      if (S.stroke && S.stroke.length > 1 && tur === 'kirp') { c.strokeStyle = '#111'; c.lineWidth = 2; T.spath(board, c, [S.stroke[0], S.stroke[S.stroke.length - 1]]); c.stroke(); }
    };
    const shade = () => 'rgba(255,255,255,0.12)';
    const drawThreadPath = (c, pts) => {
      if (pts.length < 2) { pts.forEach((p) => { const q = board.toS(p); c.fillStyle = thread; c.beginPath(); c.arc(q.x, q.y, 2.5, 0, 7); c.fill(); }); return; }
      c.strokeStyle = thread; c.lineWidth = 1.8; T.spath(board, c, pts); c.stroke();
      pts.forEach((p) => { const q = board.toS(p); c.fillStyle = thread; c.beginPath(); c.arc(q.x, q.y, 2, 0, 7); c.fill(); });
    };

    // -------- giriş --------
    board.onDown = (i) => {
      const p = P(i.x, i.y);
      if (tur === 'gizliBaski') { const z = p.y < FOLD ? 'g' : 'h'; S.taps.push({ p, z }); T.beep(z === 'g' ? 1300 : 900, 0.015, 'sine', 0.03); update(); }
      else if (tur === 'teyel') { S.taps.push({ p }); T.beep(1000, 0.015, 'sine', 0.03); update(); }
      else if (tur === 'dugme') {
        if (S.wrapping) { S.lastAng = Math.atan2(p.y - BTN.y, p.x - BTN.x); return; }
        const h = HOLES.findIndex((q) => T.dist(q, p) < 0.3); if (h < 0) { if (T.dist(p, BTN) < 1.5) { S.miss = (S.miss || 0) + 1; T.toast('Delik dışına battı!', 'warn'); } return; }
        if (!S.match && S.taps.length === 0) L.say('Kibrit çöpünü koymadan başladın: sap olmayacak.', 'warn');
        S.taps.push({ p: HOLES[h], h }); T.beep(1100, 0.02, 'sine', 0.03); update();
      }
      else if (tur === 'kopca') { const t = KOP[S.kopIdx]; if (!t) return; if (T.dist(p, t) < 0.75) { S.kopCount[S.kopIdx]++; S.kopErr = (S.kopErr || 0) + T.dist(p, t); T.beep(1100, 0.015, 'sine', 0.03); if (S.kopCount[S.kopIdx] >= 6) S.kopIdx++; update(); } else { S.miss = (S.miss || 0) + 1; } }
      else if (tur === 'lastik') { S.stroke = [p]; }
      else if (tur === 'kirp' || tur === 'sokum') { S.stroke = [p]; S.lt = i.t; }
    };
    board.onMove = (i) => {
      const p = P(i.x, i.y);
      if (tur === 'dugme' && S.wrapping && S.lastAng != null) { const a = Math.atan2(p.y - BTN.y, p.x - BTN.x); let d = a - S.lastAng; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; S.wrapAng += Math.abs(d); S.lastAng = a; return; }
      if (!S.stroke) return; S.stroke.push(p);
      if (tur === 'lastik') {
        const r = T.nearest(p, CHAN);
        if (r.d > 0.75) { S.offs++; S.stroke = null; T.toast('Çengelli iğne tünelden çıktı, geri al.', 'warn'); S.prog = Math.max(0, S.prog - 3); return; }
        if (r.s > S.prog && r.s < S.prog + 3) S.prog = r.s;
        if (!S.pinEnd && S.prog > T.polyLen(CHAN) * 0.55) { S.prog = 0; S.stroke = null; L.say('Lastiğin diğer ucu tünelin içine kaçtı! Baştan: önce ucu toplu iğneyle tuttur.', 'warn'); T.beep(150, 0.2, 'sawtooth', 0.03); }
        if (S.prog >= T.polyLen(CHAN) - 0.5) { S.done = true; update(); }
      }
      if (tur === 'sokum') {
        const dt = Math.max(1, i.t - S.lt) / 1000; const lp = S.stroke[S.stroke.length - 2]; const v = T.dist(p, lp) / dt; S.lt = i.t;
        SOK.forEach((s, idx) => { if (S.cutStitches.has(idx)) return; if (T.dist(p, T.mid(s.a, s.b)) < 0.22) { if (v > 22) { if (Math.random() < 0.35) { S.tears++; S.tearPts = (S.tearPts || []).concat([p]); T.beep(160, 0.1, 'sawtooth', 0.03); } } S.cutStitches.add(idx); } });
        if (Math.abs(p.y - 4) > 0.6 && v > 10 && Math.random() < 0.05) { S.tears++; S.tearPts = (S.tearPts || []).concat([p]); }
        update();
      }
    };
    board.onUp = () => {
      if (tur === 'kirp' && S.stroke && S.stroke.length > 2) { S.strokes.push(S.stroke); update(); }
      if (tur === 'dugme') S.lastAng = null;
      S.stroke = null;
    };

    // -------- panel / değerlendirme --------
    const update = () => {
      L.controls.innerHTML = '';
      const row = T.h('div', { class: 'row' });
      let info = '';
      if (tur === 'gizliBaski') { info = `Batış: ${S.taps.length} · Hedef: ~24 batış (12 ilmek)`; row.append(T.btn(S.front ? 'Ters yüze dön' : 'Ön yüze bak', () => { S.front = !S.front; update(); }, 'ghost'), T.btn('Geri al', () => { S.taps.pop(); update(); }, 'ghost')); }
      if (tur === 'teyel') { info = `Batış: ${S.taps.length}`; row.append(T.btn('Geri al', () => { S.taps.pop(); update(); }, 'ghost')); }
      if (tur === 'dugme') {
        const passes = Math.floor(S.taps.length / 2);
        info = `Geçiş: ${passes} · Sap: ${Math.floor(S.wrapAng / (Math.PI * 2))} tur`;
        row.append(T.btn(S.match ? '✓ Kibrit çöpü' : 'Kibrit çöpü koy', () => { if (!S.taps.length) { S.match = true; update(); board.dirty = true; } else T.toast('Dikişe başladıktan sonra çöp konmaz.', 'warn'); }, 'ghost'));
        row.append(T.btn(S.wrapping ? 'Sap sarılıyor…' : 'Çöpü çek ve sap sar', () => { if (S.match) S.matchOut = true; S.wrapping = true; update(); board.dirty = true; L.say('Kalemle düğmenin etrafında daireler çiz: iplik sapın etrafına sarılır.'); }, 'ghost'));
        row.append(T.btn(S.knot ? '✓ Düğüm' : 'Tersten düğümle', () => { S.knot = true; update(); }, 'ghost'));
      }
      if (tur === 'kopca') info = `Kanca ${S.kopCount[0] + S.kopCount[1]}/12 · Göz ${S.kopCount[2] + S.kopCount[3]}/12`;
      if (tur === 'lastik') { info = `İlerleme %${Math.round(S.prog / T.polyLen(CHAN) * 100)}`; row.append(T.btn(S.pinEnd ? '✓ Uç tutturuldu' : 'Diğer ucu toplu iğneyle tuttur', () => { S.pinEnd = true; update(); board.dirty = true; }, 'ghost')); }
      if (tur === 'kirp') info = `Kırpılan köşe: ${S.strokes.length}/4`;
      if (tur === 'sokum') info = `Sökülen ilmek: ${S.cutStitches.size}/${SOK.length} · Kumaş yırtığı: ${S.tears}`;
      row.append(T.btn('Bitir', finish, 'primary'));
      L.controls.append(T.h('div', { class: 'bigread small', text: info }), row);
      if (op.wiki) L.controls.append(T.btn('Usta defteri', () => { const w = T.wiki(op.wiki); T.learn(op.wiki); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); }, 'ghost'));
      board.dirty = true;
    };
    const HOW = {
      gizliBaski: 'Kalemle <b>sırayla</b> dokun: önce kıvrık kenarın hemen <b>üstünde</b> ana kumaştan minicik bir iplik al (kenara çok yakın), sonra kıvrımın <b>içine</b> 7-10 mm ilerleyip batır. Sağdan sola ya da soldan sağa, hep aynı yönde.',
      teyel: 'Kesikli çizgi boyunca eşit aralıklı (1–1,5 cm) batışlar yap: bir batış girer, bir batış çıkar.',
      dugme: 'Önce kibrit çöpünü koy. Delikler: 1-2 üst, 3-4 alt. Paralel dik: 1→2, 3→4 (ya da çapraz 1→4, 2→3). Her çifti 4-5 kez geç. Sonra çöpü çek, ipliği düğme altında 5-6 tur sar, tersten düğümle.',
      kopca: 'Mavi halkaya 6 kez batış yap (her halka için). Kanca ve göz ikişer halkalı.',
      lastik: 'Önce lastiğin diğer ucunu tuttur! Sonra çengelli iğneyi tünelin içinde soldan sağa sürükle. Tünelden çıkma.',
      kirp: 'Her köşede, dikiş noktasının 2–3 mm dışından <b>çapraz</b> kes (45°). Dikişi kesersen köşe açılır.',
      sokum: 'Sökücüyü dikiş çizgisi boyunca yavaşça sür. Hızlı gidersen kumaşı kesersin.',
    };
    const finish = () => {
      let score = 0; const notes = [];
      if (tur === 'gizliBaski') {
        const t = S.taps; if (t.length < 16) { T.toast('Biraz daha devam et (en az 16 batış).', 'warn'); return; }
        let alt = 0; for (let i = 1; i < t.length; i++) if (t[i].z !== t[i - 1].z) alt++; const altR = alt / (t.length - 1);
        const gs = t.filter((x) => x.z === 'g'); const vis = gs.filter((x) => FOLD - x.p.y > 0.4).length;
        const xs = gs.map((x) => x.p.x); const gaps = []; for (let i = 1; i < xs.length; i++) gaps.push(Math.abs(xs[i] - xs[i - 1]));
        const meanG = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length); const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - meanG) * (b - meanG), 0) / Math.max(1, gaps.length));
        score = 100 * altR - vis * 6 - sd * 25 - (meanG < 0.6 || meanG > 1.4 ? 15 : 0);
        if (altR < 0.9) notes.push('Batışlar ana kumaş / kıvrım arasında sırayla değişmeli.');
        if (vis) notes.push(`${vis} batış kenardan çok uzakta: dışarıdan görünür (ön yüze bak).`);
        if (meanG < 0.6 || meanG > 1.4) notes.push(`İlmek aralığı ${T.fmt(meanG)} cm; 0,7–1,2 cm olmalı.`);
        if (sd > 0.3) notes.push('Aralıklar düzensiz.');
      }
      if (tur === 'teyel') {
        const t = S.taps; if (t.length < 12) { T.toast('En az 12 batış.', 'warn'); return; }
        const dev = t.reduce((s, x) => s + Math.abs(x.p.y - 4.5), 0) / t.length; const gaps = []; for (let i = 1; i < t.length; i++) gaps.push(T.dist(t[i].p, t[i - 1].p)); const mg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        score = T.scoreErr(dev, 0.1, 0.6) - (mg < 0.8 || mg > 2 ? 20 : 0); if (mg < 0.8 || mg > 2) notes.push(`Teyel aralığı ${T.fmt(mg)} cm: 1–1,5 cm ideal.`);
      }
      if (tur === 'dugme') {
        const t = S.taps; const passes = Math.floor(t.length / 2);
        if (passes < 6) { T.toast('En az 6 geçiş yap.', 'warn'); return; }
        const pairs = []; for (let i = 1; i < t.length; i += 2) pairs.push([t[i - 1].h, t[i].h].sort().join(''));
        const par = pairs.every((p) => p === '01' || p === '23'), cro = pairs.every((p) => p === '03' || p === '12');
        score = 100; if (!par && !cro) { score -= 25; notes.push('Delik eşleşmeleri karışık: paralel ya da çapraz, birini seç.'); }
        if (!S.match) { score -= 25; notes.push('Sap için kibrit çöpü konmadı: düğme kumaşa yapışık.'); }
        const turns = Math.floor(S.wrapAng / (Math.PI * 2)); if (turns < 4) { score -= 20; notes.push('Sap sarılmadı ya da az sarıldı.'); }
        if (!S.knot) { score -= 15; notes.push('Düğüm atılmadı: düğme düşer.'); }
        if (S.miss) { score -= S.miss * 4; notes.push('Delik dışına batırdın.'); }
      }
      if (tur === 'kopca') { if (S.kopIdx < 4) { T.toast('Tüm halkaları dik.', 'warn'); return; } score = 100 - (S.miss || 0) * 5 - (S.kopErr || 0) / 24 * 40; }
      if (tur === 'lastik') { if (!S.done) { T.toast('Lastik henüz geçmedi.', 'warn'); return; } score = 100 - S.offs * 8 - (S.pinEnd ? 0 : 20); }
      if (tur === 'kirp') {
        if (S.strokes.length < 4) { T.toast('Dört köşeyi de kırp.', 'warn'); return; }
        score = 100;
        CORN.forEach((cp, ci) => {
          const s = S.strokes.map((x) => [x[0], x[x.length - 1]]).sort((A, B) => T.segDist(cp, A[0], A[1]).d - T.segDist(cp, B[0], B[1]).d)[0];
          const d = T.segDist(cp, s[0], s[1]); const dir = T.norm(T.sub(s[1], s[0])); const ang = Math.abs(Math.atan2(dir.y, dir.x) * 180 / Math.PI) % 90; const diag = Math.abs(ang - 45);
          const outward = T.dot(T.sub(d.q, cp), T.sub(cp, P(12, 12))) > 0;
          if (!outward || d.d < 0.12) { score -= 25; notes.push(`Köşe ${ci + 1}: dikişi kestin! Köşe açılır.`); }
          else if (d.d > 0.6) { score -= 8; notes.push(`Köşe ${ci + 1}: çok uzaktan kırptın, köşe kalın kalır.`); }
          if (diag > 20) { score -= 5; notes.push(`Köşe ${ci + 1}: çapraz değil.`); }
        });
      }
      if (tur === 'sokum') { const r = S.cutStitches.size / SOK.length; if (r < 0.9) { T.toast('Dikişin tamamını sök.', 'warn'); return; } score = 100 - S.tears * 18; if (S.tears) notes.push(`${S.tears} yerde kumaşı kestin.`); }
      score = T.clamp(score, 0, 100);
      T.recordMastery('el-' + tur, score); T.gainXP('el', score);
      T.modal({ title: op.ad + ' · ' + T.grade(score), body: notes.length ? `<ul>${notes.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p>Usta işi.</p>', buttons: [{ label: 'Devam', value: true, primary: true }] }).then(() => resolve({ score }));
    };
    setTimeout(() => {
      view(); L.setTask(`<p>${op.ders || ''}</p><p class="how">${HOW[tur]}</p>`); update();
      L.say(op.temsil ? op.temsil : 'El dikişi sabır işidir. İğneyi acele ettirme.');
      if (T.canAuto('el-' + tur) && !cfg.lesson) T.choice('Ustalık kısayolu', '<p>Bu el işinde ustalaştın. Hızlıca bitirmek ister misin?</p>', [{ label: 'Kendim yapayım', value: 0 }, { label: 'Hızlı bitir', value: 1, primary: true }]).then((v) => { if (v === 1) resolve({ score: T.autoScore('el-' + tur), auto: true }); });
    }, 40);
  });
})();
