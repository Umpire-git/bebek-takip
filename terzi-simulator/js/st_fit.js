'use strict';
/* PROVA İSTASYONU — kırışıklık okuma, teşhis, düzeltme */
(function () {
  const T = window.T; const P = T.P;

  const zoneStatus = (z) => {
    if (z.tip === 'denge') return z.ok ? 'ok' : 'cekme';
    const e = z.g - z.body;
    if (z.tip === 'boy') return e > z.ease[1] ? 'uzun' : e < z.ease[0] ? 'kisa' : 'ok';
    return e < z.ease[0] ? 'dar' : e > z.ease[1] ? 'bol' : 'ok';
  };
  const LBL = { ok: 'Uygun', dar: 'Dar', bol: 'Bol', uzun: 'Uzun', kisa: 'Kısa', cekme: 'Çekme var' };

  T.stations.fit = (cfg) => new Promise((resolve) => {
    const job = cfg.job; const B = job.B || T.makeBody(job.body); const G = job.G || T.GARMENTS[job.gid];
    const tadilat = !!cfg.tadilat;
    let zones;
    if (tadilat) { const g = B.s.bel + T.rnd(3, 7); zones = [{ id: 'bel', ad: 'Bel', tip: 'cevre', g, body: B.s.bel, ease: [0.5, 2.8], ideal: 1.5, sal: 0, al: 10 }]; }
    else zones = G.fit(job);
    zones.forEach((z) => { z.status = zoneStatus(z); z.diag = null; z.amt = 0; });
    const L = T.layout({ title: tadilat ? 'Prova: ne kadar alınacak?' : 'Prova', station: 'İstasyon · Prova', sub: job.musteri ? job.musteri.ad : '' });
    T.mount(L.root);
    const board = new T.Board(L.canvasWrap, { panZoom: true, minS: 2, maxS: 30 });
    const isTop = job.gid === 'bluz';
    const W = (x, h) => P(x, -h);
    const view = () => isTop ? board.fit({ x: -40, y: -(B.napeH + 25), w: 80, h: 75 }, 16) : board.fit({ x: -45, y: -(B.waistH + 14), w: 90, h: B.waistH + 16 }, 16);
    board.onResize = view;
    let showFix = false;
    // ---- 3D prova ----
    const use3d = T.G3 && T.G3.on() && T.Body3D;
    let body3 = null, garment3 = null;
    const rebuild3 = () => {
      if (!use3d) return; if (garment3) { body3.remove(garment3); garment3.traverse((o) => { o.geometry && o.geometry.dispose(); }); }
      const zb = (id) => zones.find((z) => z.id === id); const gz = (id, d) => { const z = zb(id); return z ? z.g + (showFix ? fixDelta(z) : 0) : d; };
      const mat = T.G3.fabricMat(job.kumas || 'pamuk', 1); const rings = [];
      garment3 = new THREE.Group();
      if (!isTop) {
        const lenZ = zb('boy'); const len = lenZ ? gz('boy', 55) : 55; const wG = gz('bel', B.s.bel + 1.5), hG = gz('basen', B.s.basen + 4);
        const lastik = job.gid === 'lastikEtek';
        for (let h = B.waistH + 1.5; h >= B.waistH - len - 0.01; h -= 2) {
          let C; if (lastik) C = h > B.waistH - 0.6 ? wG : hG; else if (h >= B.hipH) { const t = (B.waistH - h) / Math.max(1, B.waistH - B.hipH); C = T.lerp(wG, hG, Math.sin(T.clamp(t, 0, 1) * Math.PI / 2)); } else C = hG;
          rings.push({ h, C });
        }
        const karin = zb('karin'); const fs = karin && !karin.ok && !(showFix && karin.diag === 'cekme') ? 0.06 : 0;
        garment3.add(T.Body3D.cloth(B, rings, { mat, frontShorten: fs, N: lastik ? 80 : 96 }));
      } else {
        const bG = gz('gogus', B.s.gogus + 10), wG = gz('bel', B.s.bel + 6);
        for (let h = B.armpitH + 1; h >= B.waistH - 4; h -= 2) { const C = h >= B.bustH ? bG * 0.97 : T.lerp(wG, bG, T.clamp((h - B.waistH) / (B.bustH - B.waistH), 0, 1)); rings.push({ h, C }); }
        garment3.add(T.Body3D.cloth(B, rings, { mat }));
        [-1, 1].forEach((sg) => { const strap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 18), mat); strap.position.set(sg * (B.neckHalf + 4), B.shTip.y + 2.2, 0); strap.rotation.z = sg * -0.32; garment3.add(strap); });
        const om = zb('omuzD'); if (om && !om.ok && !(showFix && om.diag === 'cekme')) [-1, 1].forEach((sg) => { for (let i = 0; i < 3; i++) { const a = new THREE.Vector3(sg * (B.shTip.x - 3 - i * 1.6), B.shTip.y - 2, 6.5), b = new THREE.Vector3(sg * (B.halfW(B.armpitH) - 1), B.armpitH - 3 - i * 2.5, 8); const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 4, 0.18, 5), new THREE.MeshStandardMaterial({ color: '#000', transparent: true, opacity: 0.35 })); garment3.add(tb); } });
      }
      body3.add(garment3); T.G3.dirty = true;
    };
    if (use3d) {
      const G = T.G3, A = T.Atelier; G.attach(L.canvasWrap); board.cv.style.pointerEvents = 'none';
      body3 = (T.Human && T.Human.ready && T.Human.build(B, { top: isTop })) || T.Body3D.build(B, {}); B._sec = body3.userData.section || null; B._rad = body3.userData.radius || null; G.onCleanup(() => { B._sec = null; B._rad = null; }); body3.position.set(A.FIT.x, 8, A.FIT.z); G.scene.add(body3); G.onCleanup(() => G.scene.remove(body3));
      const cy = 8 + (isTop ? B.bustH : B.hipH); let az = 0, dist = isTop ? 150 : 200;
      const place = (ms) => G.view([A.FIT.x + Math.sin(az) * dist, cy + 15, A.FIT.z + Math.cos(az) * dist], [A.FIT.x, cy, A.FIT.z], ms, 36);
      place(900);
      const el = G.renderer.domElement; let last = null;
      const dn = (e) => { if (e.target !== el) return; last = { x: e.clientX }; try { el.setPointerCapture(e.pointerId); } catch (_) {} };
      const mv = (e) => { if (!last) return; az -= (e.clientX - last.x) * 0.008; last = { x: e.clientX }; place(0); };
      const up = () => { last = null; };
      el.addEventListener('pointerdown', dn); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
      G.onCleanup(() => { el.removeEventListener('pointerdown', dn); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); });
    }

    board.draw = (c) => {
      if (use3d) { if (T.S.owned.manken && !showFix) { zones.forEach((z, i) => { if (z.status !== 'ok') { c.fillStyle = 'rgba(200,52,58,0.9)'; c.font = T.font(13, 700); c.fillText('Manken: ' + z.ad + ' sorunlu', 16, 24 + i * 18); } }); } return; }
      const s = board.view.s; const S_ = (x, h) => board.toS(W(x, h));
      c.fillStyle = '#ece4d6'; c.fillRect(0, 0, board.w, board.h);
      // ayna çerçevesi
      c.strokeStyle = '#8a6a44'; c.lineWidth = 10; c.strokeRect(8, 8, board.w - 16, board.h - 16);
      const skin = '#dcc3a6';
      // vücut
      const hs = []; for (let h = B.crotchH - 2; h <= B.armpitH; h += 1) hs.push(h);
      c.fillStyle = skin; T.path(c, [...hs.map((h) => S_(-B.halfW(h), h)), S_(-B.shTip.x, B.shTip.y), S_(-B.neckHalf, B.neckSide.y), S_(-B.neckHalf, B.napeH + 8), S_(B.neckHalf, B.napeH + 8), S_(B.neckHalf, B.neckSide.y), S_(B.shTip.x, B.shTip.y), ...hs.slice().reverse().map((h) => S_(B.halfW(h), h))], true); c.fill();
      [-1, 1].forEach((sg) => { const cx = sg * B.halfW(B.hipH) * 0.5; c.fillStyle = skin; T.path(c, [S_(cx - B.halfW(B.hipH) * 0.5, B.crotchH + 4), S_(cx + B.halfW(B.hipH) * 0.5, B.crotchH + 4), S_(cx + 4, 0), S_(cx - 4, 0)], true); c.fill(); });
      [-1, 1].forEach((sg) => { c.strokeStyle = skin; c.lineWidth = 8 * s; T.path(c, [S_(sg * (B.shTip.x - 1.5), B.shTip.y - 2), S_(sg * (B.halfW(B.waistH) + 7), B.waistH + 2), S_(sg * (B.halfW(B.hipH) + 7), B.hipH - 4)]); c.stroke(); });
      const hd = S_(0, B.s.boy - 11); c.fillStyle = skin; c.beginPath(); c.ellipse(hd.x, hd.y, 8.5 * s, 11 * s, 0, 0, 7); c.fill();
      // giysi
      const zb = (id) => zones.find((z) => z.id === id);
      const st = (id) => { const z = zb(id); if (!z) return 'ok'; if (!showFix) return z.status; return zoneStatus(Object.assign({}, z, { g: z.g + fixDelta(z) })); };
      const fabCol = (T.FABRICS[job.kumas] || {}).renk || '#888';
      if (!isTop) {
        const lenZ = zb('boy'); const hemH = B.waistH - (lenZ ? lenZ.g + (showFix ? fixDelta(lenZ) : 0) : 55);
        const hipE = zb('basen') ? (zb('basen').g + (showFix ? fixDelta(zb('basen')) : 0) - B.s.basen) : 4;
        const wf = (h) => { if (h >= B.hipH) return B.halfW(h) + 0.4 + Math.max(0, hipE) * 0.05; return B.halfW(B.hipH) + Math.max(0.2, hipE / 6) + (job.gid === 'lastikEtek' ? (B.hipH - h) * 0.12 : 0); };
        const hh = []; for (let h = B.waistH + 3; h >= hemH; h -= 1) hh.push(h);
        c.fillStyle = fabCol; T.path(c, [...hh.map((h) => S_(-wf(h), h)), ...hh.slice().reverse().map((h) => S_(wf(h), h))], true); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1; c.stroke();
        // istek çizgisi
        if (job.hem) { const t = B.kneeH + job.hem.off; const a = S_(-30, t), b2 = S_(30, t); c.strokeStyle = 'rgba(43,123,214,0.6)'; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(43,123,214,0.8)'; c.font = T.font(11, 600); c.fillText('istenen etek ucu', b2.x + 4, b2.y + 4); }
        drawCue(c, st('basen'), B.hipH, wf(B.hipH), S_, s);
        drawCue(c, st('bel'), B.waistH, wf(B.waistH + 1), S_, s);
        if (st('karin') === 'cekme') { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { const a = S_(i * 3 - 3, B.waistH - 2), b2 = S_(i * 3 + 3, B.waistH - 10); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke(); } }
      } else {
        const bustZ = zb('gogus'); const be = bustZ ? bustZ.g + (showFix ? fixDelta(bustZ) : 0) - B.s.gogus : 8;
        const wf = (h) => B.halfW(h) + Math.max(0.2, be / 7);
        const hh = []; for (let h = B.armpitH; h >= B.waistH - 4; h -= 1) hh.push(h);
        c.fillStyle = fabCol; T.path(c, [S_(-B.shTip.x + 1, B.shTip.y), ...hh.map((h) => S_(-wf(h), h)), ...hh.slice().reverse().map((h) => S_(wf(h), h)), S_(B.shTip.x - 1, B.shTip.y), S_(B.neckHalf + 1, B.neckSide.y), S_(0, B.neckSide.y - 6), S_(-B.neckHalf - 1, B.neckSide.y)], true); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.stroke();
        drawCue(c, st('gogus'), B.bustH, wf(B.bustH), S_, s);
        drawCue(c, st('bel'), B.waistH, wf(B.waistH), S_, s);
        if (st('omuzD') === 'cekme') { c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.5; [-1, 1].forEach((sg) => { for (let i = 0; i < 3; i++) { const a = S_(sg * (B.shTip.x - 2 - i * 1.5), B.shTip.y - 1), b2 = S_(sg * (B.halfW(B.armpitH) - 1), B.armpitH - 2 - i * 2); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke(); } }); }
      }
      if (T.S.owned.manken && !showFix) { zones.forEach((z, i) => { if (z.status !== 'ok') { c.fillStyle = 'rgba(200,52,58,0.85)'; c.font = T.font(12, 700); c.fillText('Manken: ' + z.ad + ' sorunlu', 20, 30 + i * 18); } }); }
    };
    const drawCue = (c, status, h, hw, S_, s) => {
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5;
      if (status === 'dar') { for (let i = -3; i <= 3; i++) { const a = S_(-hw * 0.85, h + i * 1.2), b = S_(hw * 0.85, h + i * 1.2 + 0.5); c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y - 3, b.x, b.y); c.stroke(); } }
      if (status === 'bol') { for (let i = -2; i <= 2; i++) { const a = S_(i * hw / 3, h + 3), b = S_(i * hw / 3 + 0.5, h - 10); c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(a.x + 4, (a.y + b.y) / 2, b.x, b.y); c.stroke(); } }
    };
    const fixDelta = (z) => {
      if (!z.diag || z.diag === 'ok' || z.diag === 'cekme') return 0;
      if (z.tip === 'boy') return z.diag === 'uzun' ? -z.amt : z.amt;
      return z.diag === 'dar' ? z.amt : -z.amt;
    };
    const renderPanel = () => {
      L.setTask(`<p>${tadilat ? 'Müşteri eteği giydi. Belde ne kadar fazlalık var? Teşhis koy ve alınacak <b>toplam</b> miktarı seç.' : 'Müşteri giysiyi giydi. Aynadaki kırışıklıkları oku: her bölge için teşhis koy, gerekirse düzeltme miktarını seç.'}</p><p class="how">Yatay çekme = dar · Dikey sarkma = bol · Çapraz çekme = denge sorunu.</p>`);
      L.controls.innerHTML = '';
      zones.forEach((z) => {
        const opts = z.tip === 'boy' ? ['ok', 'uzun', 'kisa'] : z.tip === 'denge' ? ['ok', 'cekme'] : ['ok', 'dar', 'bol'];
        const box = T.h('div', { class: 'pcbox' }, T.h('div', { class: 'pchead', text: z.ad }), T.seg(opts.map((o) => ({ v: o, l: LBL[o] })), z.diag, (v) => { z.diag = v; z.amt = 0; renderPanel(); board.dirty = true; }));
        if (z.diag && z.diag !== 'ok' && z.diag !== 'cekme') {
          let max = z.tip === 'boy' ? (z.diag === 'uzun' ? 15 : Math.max(0, (z.hemSa || 4) - 1.5)) : z.diag === 'dar' ? (z.sal || 0) : (z.al || 6);
          const lbl = z.tip === 'boy' ? (z.diag === 'uzun' ? 'Kısalt (cm)' : 'Ucu indir (cm)') : z.diag === 'dar' ? 'Sal: toplam (cm)' : 'Al: toplam (cm)';
          if (max <= 0) box.append(T.h('p', { class: 'muted', text: z.diag === 'dar' ? 'Salınacak dikiş payı yok!' : 'Etek ucunda indirecek pay yok!' }));
          else box.append(T.slider(lbl, 0, max, 0.5, z.amt, (v) => { z.amt = v; board.dirty = true; }, (v) => T.fmt(v) + ' cm'));
        }
        if (z.diag === 'cekme') box.append(T.h('p', { class: 'muted', text: 'Düzeltme: kalıbı yeniden dengele (zaman alır, kısmen düzelir).' }));
        L.controls.append(box);
      });
      L.controls.append(T.h('div', { class: 'row' }, T.btn(showFix ? 'Önceki hâl' : 'Düzeltmeyi önizle', () => { showFix = !showFix; renderPanel(); board.dirty = true; rebuild3(); }, 'ghost'), T.btn('Uygula', finish, 'primary'), T.btn('Usta defteri', () => { const w = T.wiki('provaOku'); T.learn('provaOku'); T.modal({ title: w.b, body: `<p>${w.m}</p><p>${T.wiki('salma').m}</p>` }); }, 'ghost')));
    };
    const finish = () => {
      if (zones.some((z) => !z.diag)) { T.toast('Her bölgeye teşhis koy.', 'warn'); return; }
      let diagOk = 0; const notes = []; let fitSum = 0; let hours = 0;
      zones.forEach((z) => {
        const right = z.diag === z.status; if (right) diagOk++;
        else notes.push(`<b>${z.ad}</b>: ${LBL[z.status]} idi, sen "${LBL[z.diag]}" dedin.`);
        let fs;
        if (z.tip === 'denge') { fs = z.ok ? 100 : z.diag === 'cekme' ? 65 : 30; if (z.diag === 'cekme') hours += 1; if (!z.ok && z.bad) notes.push(z.bad); }
        else {
          const g2 = z.g + fixDelta(z); const e = g2 - z.body; z.final = g2;
          const [lo, hi] = z.ease; fs = e >= lo && e <= hi ? 100 : T.clamp(100 - Math.min(Math.abs(e - lo), Math.abs(e - hi)) * (z.tip === 'boy' ? 25 : 15), 0, 100);
          if (z.amt > 0) hours += 0.5;
          if (fs < 80) notes.push(`${z.ad} son durumda ${e < lo ? (z.tip === 'boy' ? 'kısa' : 'dar') : (z.tip === 'boy' ? 'uzun' : 'bol')} (${T.fmt(e)} cm bolluk; hedef ${T.fmt(lo)}…${T.fmt(hi)}).`);
          if (tadilat) job.takeIn = z.amt;
        }
        fitSum += fs;
      });
      const diagScore = (diagOk / zones.length) * 100; const fitScore = fitSum / zones.length;
      const score = diagScore * 0.4 + fitScore * 0.6;
      T.gainXP('prova', diagScore); T.recordMastery('prova', diagScore);
      T.modal({ title: 'Prova · ' + T.grade(score), body: `<p>Teşhis: <b>${diagOk}/${zones.length}</b> · Son oturuş: <b>${Math.round(fitScore)}</b></p>${notes.length ? '<ul>' + notes.map((x) => `<li>${x}</li>`).join('') + '</ul>' : '<p>Müşteri aynada döndü, gülümsedi.</p>'}`, buttons: [{ label: 'Devam', value: true, primary: true }] })
        .then(() => resolve({ score, fitScore, diagScore, hours, zones }));
    };
    setTimeout(() => { view(); renderPanel(); rebuild3(); L.say(T.S.owned.manken ? 'Mankende önceden denedin; sorunlu bölgeler işaretli.' : 'Müşteriyi aynanın önünde çevir. Kırışıklıklar sana ne söylüyor?'); }, 40);
  });
})();
