'use strict';
/* OKUL — dersler, sınavlar, usta defteri */
(function () {
  const T = window.T; const P = T.P;

  // ---------- Sınav ----------
  T.stations.quiz = (id) => new Promise((resolve) => {
    const Q = T.QUIZ[id]; let i = 0, ok = 0;
    const L = T.layout({ title: Q.ad, station: 'Okul · Sınav' });
    T.mount(L.root);
    L.canvasWrap.classList.add('quizwrap');
    const render = () => {
      const q = Q.q[i];
      L.canvasWrap.innerHTML = '';
      L.canvasWrap.append(T.h('div', { class: 'quiz' }, T.h('div', { class: 'step', text: `Soru ${i + 1} / ${Q.q.length}` }), T.h('h2', { text: q.s }),
        T.h('div', { class: 'answers' }, q.a.map((a, j) => T.h('button', { class: 'answer', text: a, onclick: (e) => {
          const right = j === q.c; if (right) ok++;
          [...e.target.parentNode.children].forEach((b, k) => { b.disabled = true; if (k === q.c) b.classList.add('right'); else if (k === j) b.classList.add('wrong'); });
          L.say((right ? '<b>Doğru.</b> ' : '<b>Yanlış.</b> ') + q.w, right ? 'good' : 'warn');
          L.controls.innerHTML = ''; L.controls.append(T.btn(i + 1 < Q.q.length ? 'Sonraki soru' : 'Sonucu gör', () => { i++; L.say(''); if (i < Q.q.length) render(); else done(); }, 'primary'));
        } })))));
      L.setTask(`<p>Doğru: ${ok}</p>`); L.controls.innerHTML = '';
    };
    const done = () => { const score = (ok / Q.q.length) * 100; T.modal({ title: Q.ad + ' · ' + T.grade(score), body: `<p>${ok} / ${Q.q.length} doğru.</p>` }).then(() => resolve({ score })); };
    render();
  });

  // ---------- Dersler ----------
  const pamuk = { kumas: 'pamuk' };
  const sampleBody = () => T.makeBody({ gogus: 92, bel: 74, basen: 100, boy: 165, sirtBoyu: 40, belBasen: 20, boyun: 35, omuz: 12, sirtGen: 34.5, gogusGen: 33, karin: false, dusukOmuz: false });
  const needMachine = async (phases) => { const is = T.machineIssues(); if (is.length) { await T.modal({ title: 'Önce makine', body: '<p>Bu ders için makinenin hazır olması gerek: iğne, masura ve iplik. Önce onları yapalım.</p>' }); await T.stations.machine({ phases: is, fabric: 'pamuk' }); } };
  T.LESSONS = [
    { id: 'q-alet', ad: 'Terzi aletleri', bolum: 'Temeller', txt: 'Makas, tebeşir, gönye, pistole... Hangisi ne işe yarar?', run: () => T.stations.quiz('aletler') },
    { id: 'q-kumas', ad: 'Kumaş, düz boy, verev', bolum: 'Temeller', txt: 'Kumaşın yönleri giysinin nasıl duracağını belirler.', run: () => T.stations.quiz('kumas') },
    { id: 'm-igne', ad: 'Makine 1: iğne takma', bolum: 'Makine', txt: 'Doğru iğneyi seç ve doğru yönde tak.', run: () => { T.S.machine.needle = null; return T.stations.machine({ phases: ['igne'], fabric: 'pamuk', labels: true, intro: 'İğne seçimi kumaşa göre yapılır. Düz yüzün yönü önemli!' }); } },
    { id: 'm-masura', ad: 'Makine 2: masura', bolum: 'Makine', txt: 'Masurayı sar, doğru yönde yuvaya yerleştir.', run: () => T.stations.machine({ phases: ['masura'], labels: true }) },
    { id: 'm-iplik', ad: 'Makine 3: üst iplik', bolum: 'Makine', txt: 'Ayak kalkık, iplik kolu yukarıda. Sırayla 7 nokta.', run: () => { T.learn('ipGecir'); return T.stations.machine({ phases: ['iplik', 'alt'], labels: true, intro: 'Numaralı noktaları sırayla geç. Ayak yazısının yanındaki kola dokunarak ayağı kaldır, volanı çevirerek iplik kolunu yukarı al.' }); } },
    { id: 's-duz', ad: 'Dikiş 1: düz dikiş', bolum: 'Dikiş', txt: 'Kumaş kenarını 1,5 cm kılavuzunda tut. Başta ve sonda geri dikiş.', run: async () => { await needMachine(); return T.stations.sew({ op: { ad: 'Düz dikiş alıştırması', geo: { kind: 'duz', L: 25, sa: 1.5 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Hurda kumaşta ilk dikişin. Ayak kalkıkken kumaşı yerleştir: kenar mavi 1,5 çizgisinde. AYAK\'ı indir, pedala yavaşça bas. İlk 3-4 ilmekten sonra GERİ\'yi basılı tut, sonra tekrar ileri.', wiki: 'kilavuz' }, job: pamuk, lesson: true }); } },
    { id: 's-kose', ad: 'Dikiş 2: köşe dönme', bolum: 'Dikiş', txt: 'Dur → iğne aşağı → ayak yukarı → çevir → ayak aşağı.', run: async () => { await needMachine(); return T.stations.sew({ op: { ad: 'Kare dikiş', geo: { kind: 'kare', W: 14, H: 14, sa: 1 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Dört köşeli kare. Her köşede 1 cm kala dur, İĞNE\'yi indir, AYAK\'ı kaldır, kumaşı kalemle iğne etrafında 90° çevir, AYAK\'ı indir.', wiki: 'koseDonme' }, job: pamuk, lesson: true }); } },
    { id: 's-egri', ad: 'Dikiş 3: eğri dikiş', bolum: 'Dikiş', txt: 'Yavaş git, kumaşı sürekli hafifçe döndür.', run: async () => { await needMachine(); return T.stations.sew({ op: { ad: 'Eğri dikiş', geo: { kind: 'egri', sa: 1 }, ayar: { dikis: 'duz', boy: [2, 2.8], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Eğride gözün iğnede değil, kenarın kılavuz çizgisinde olsun. Hızı düşür.' }, job: pamuk, lesson: true }); } },
    { id: 's-pens', ad: 'Dikiş 4: pens', bolum: 'Dikiş', txt: 'Ağızda geri dikiş, uçta düğüm.', run: async () => { await needMachine(); return T.stations.sew({ op: { ad: 'Pens alıştırması', geo: { kind: 'pens', w: 3, len: 12 }, ayar: { dikis: 'duz', boy: [2, 2.6], ayak: 'duz', gerg: [3.5, 5] }, geri: 'bas', dugum: true, ders: 'Tebeşir çizgisini izle; uca yaklaşırken çizgi kumaş katına neredeyse paralel olur. Uçta kumaştan çık, geri dikiş yapma, "Uçta düğüm at".', wiki: 'pens' }, job: pamuk, lesson: true }); } },
    { id: 's-fermuar', ad: 'Dikiş 5: gizli fermuar', bolum: 'Dikiş', txt: 'Doğru ayak, dişe yakın, çıtta dur.', run: async () => { await needMachine(); return T.stations.sew({ op: { ad: 'Gizli fermuar', geo: { kind: 'fermuar', L: 18, gizli: true }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: T.S.owned.gizliAyak ? 'gizliFermuar' : 'fermuar', gerg: [3.5, 5] }, geri: 'iki', stopAt: true, ders: 'Ayağı değiştir (önce ayak kalkık). Dişlerin dibinden dik ve "fermuar sonu" işaretinde dur, geri dikiş yap.', wiki: 'gizliFermuar' }, job: pamuk, lesson: true }); } },
    { id: 's-ilik', ad: 'Dikiş 6: Tek adımlı ilik', bolum: 'Dikiş', txt: 'Düğmeyi ilik ayağının arkasına koy, ilik kolunu indir; makine iki kenarı ve iki punterizi kendisi diker.', run: async () => { await needMachine(); return T.stations.sew({ op: T.GARMENTS.dugme.ops({})[0], job: pamuk, lesson: true }); } },
    { id: 'o-olcu', ad: 'Ölçü alma', bolum: 'Ölçü & kalıp', txt: 'Bel ipi, göğüs, bel, basen, boylar. Mezura gerginliği!', run: () => { const s = T.genBody(); return T.stations.measure({ body: T.makeBody(s), keys: ['belIpi', 'bel', 'basen', 'belBasen', 'etekBoyu', 'gogus', 'sirtBoyu', 'omuz'], job: { hem: T.HEM_REQ[0] }, obs: true, intro: 'Ders: her ölçüyü al. Sonunda gerçek değerleri göreceksin.' }); } },
    { id: 'k-kirlent', ad: 'Kalıp 1: kırlent', bolum: 'Ölçü & kalıp', txt: 'Noktalar, cetvel, dikiş payı. En basit kalıp.', run: () => T.stations.draft({ garment: T.GARMENTS.kirlent, garmentId: 'kirlent', M: { yW: 45, yH: 45 }, lesson: true }) },
    { id: 'k-etek', ad: 'Kalıp 2: düz etek', bolum: 'Ölçü & kalıp', txt: 'Bolluk, pens, bel düşüklüğü, pistole eğrileri.', run: () => T.stations.draft({ garment: T.GARMENTS.duzEtek, garmentId: 'duzEtek', M: { bel: 72, basen: 98, belBasen: 20, etekBoyu: 58, notes: {} }, lesson: true }) },
    { id: 'k-beden', ad: 'Kalıp 3: temel beden', bolum: 'Ölçü & kalıp', txt: 'Kol oyuntusu, yaka, omuz eğimi, göğüs pensi.', run: () => T.stations.draft({ garment: T.GARMENTS.bluz, garmentId: 'bluz', M: { gogus: 92, bel: 74, boyun: 35, sirtBoyu: 40, omuz: 12, sirtGen: 34.5, gogusGen: 33, notes: {} }, lesson: true }) },
    { id: 'c-kesim', ad: 'Serim, tebeşir, kesim', bolum: 'Kesim', txt: 'Düz boy, kumaş katı, toplu iğne, tebeşir, makas.', run: async () => {
      const G = T.GARMENTS.lastikEtek; const M = { bel: 72, basen: 98, etekBoyu: 55 }; const id = T.idealDraft(G.draft, M);
      const pcs = G.pieces(id.p, id.V, id.C); pcs.forEach((pc) => { pc.edges.forEach((e) => { e.saChosen = e.sa; }); pc.cut = T.cutOutline(pc.edges.map((e) => ({ pts: e.pts, sa: e.sa }))); });
      const job = { kumas: 'pamuk', G, draft: { pieces: pcs }, kumasMusteri: false };
      const lay = await T.stations.layout({ job, lesson: true }); const ch = await T.stations.chalk({ job, layout: lay, lesson: true }); const cu = await T.stations.cut({ job, layout: lay, chalk: ch, lesson: true });
      return { score: (lay.score + ch.score + cu.score) / 3 };
    } },
    { id: 'u-utu', ad: 'Ütü: açık dikiş', bolum: 'Bitirme', txt: 'Isı, buhar, bez. Bastır-kaldır.', run: () => T.stations.press({ op: { tur: 'acik', ad: 'Dikişi açık ütüle', ders: 'Yün kumaşta açık dikiş ütüsü.' }, job: { kumas: 'yun' }, lesson: true }) },
    { id: 'e-gizli', ad: 'El: gizli baskı', bolum: 'Bitirme', txt: 'Dışarıdan görünmeyen etek ucu.', run: () => T.stations.hand({ op: { tur: 'gizliBaski', ad: 'Gizli baskı', wiki: 'gizliBaski' }, job: pamuk, lesson: true }) },
    { id: 'e-dugme', ad: 'El: saplı düğme', bolum: 'Bitirme', txt: 'Kibrit çöpü, geçişler, sap, düğüm.', run: () => T.stations.hand({ op: { tur: 'dugme', ad: 'Düğme dik', wiki: 'dugme' }, job: pamuk, lesson: true }) },
    { id: 'm-bakim', ad: 'Makine bakımı', bolum: 'Makine', txt: 'Tüy temizliği, çağanozu söküp takma.', run: () => T.stations.machine({ phases: ['bakim'] }) },
    { id: 'm-overlok', ad: 'Overlok iplik sırası', bolum: 'Makine', txt: '4 iplik: hangisi önce?', run: () => T.stations.machine({ phases: ['overlok'] }) },
    { id: 'q-makine', ad: 'Arıza teşhisi sınavı', bolum: 'Makine', txt: 'Kuş yuvası, atlama, gerginlik...', run: () => T.stations.quiz('makine') },
    { id: 'q-olcu', ad: 'Ölçü sınavı', bolum: 'Ölçü & kalıp', txt: 'Ölçü kuralları.', run: () => T.stations.quiz('olcu') },
    { id: 'q-dikis', ad: 'Dikim bilgisi sınavı', bolum: 'Bitirme', txt: 'Pens, fermuar, biye, lastik.', run: () => T.stations.quiz('dikis') },
    { id: 'q-prova', ad: 'Prova okuma sınavı', bolum: 'Bitirme', txt: 'Kırışıklık neyi söyler?', run: () => T.stations.quiz('prova') },
  ];
  T.school = () => {
    const root = T.h('div', { class: 'home' }); const col = T.h('section', { class: 'col wide' });
    col.append(T.h('div', { class: 'eyebrow', text: 'Nazmiye Usta\'nın okulu' }), T.h('h2', { text: 'Dersler' }), T.h('p', { class: 'muted', text: 'Dersler serbesttir, para ve zaman harcamaz. Kariyerde zorlandığın konuyu burada çalış.' }));
    const groups = {}; T.LESSONS.forEach((l) => { (groups[l.bolum] = groups[l.bolum] || []).push(l); });
    Object.entries(groups).forEach(([b, ls]) => {
      col.append(T.h('h3', { class: 'gh', text: b }));
      col.append(T.h('div', { class: 'shopgrid' }, ls.map((l) => { const best = T.S.lessons[l.id]; return T.h('button', { class: 'lesson' + (best != null ? ' done' : ''), onclick: async () => { const r = await l.run(); const sc = r && r.score != null ? r.score : 0; T.S.lessons[l.id] = Math.max(T.S.lessons[l.id] || 0, Math.round(sc)); T.save(); T.school(); } }, T.h('b', { text: l.ad }), T.h('span', { text: l.txt }), T.h('small', { text: best != null ? 'En iyi: ' + best + ' ' + T.stars(best) : 'Başlanmadı' })); })));
    });
    col.append(T.h('div', { class: 'row' }, T.btn('Atölyeye dön', T.home, 'primary')));
    root.append(col); T.mountHome(root); T.setBarTitle('Okul');
  };

  // ---------- Usta defteri ----------
  T.wikiScreen = () => {
    const root = T.h('div', { class: 'home' }); const col = T.h('section', { class: 'col wide' });
    const n = Object.keys(T.S.learned).length;
    col.append(T.h('div', { class: 'eyebrow', text: 'Usta defteri' }), T.h('h2', { text: `Terzilik bilgileri (${n}/${T.WIKI.length} öğrenildi)` }));
    const cats = {}; T.WIKI.forEach((w) => { (cats[w.kat] = cats[w.kat] || []).push(w); });
    Object.entries(cats).forEach(([k, ws]) => {
      col.append(T.h('h3', { class: 'gh', text: k }));
      ws.forEach((w) => col.append(T.h('details', { class: 'wiki' + (T.S.learned[w.id] ? ' learned' : '') }, T.h('summary', { text: (T.S.learned[w.id] ? '✓ ' : '') + w.b }), T.h('p', { html: w.m }))));
    });
    col.append(T.h('div', { class: 'row' }, T.btn('Geri', T.home, 'primary')));
    root.append(col); T.mountHome(root); T.setBarTitle('Usta defteri');
  };
})();
