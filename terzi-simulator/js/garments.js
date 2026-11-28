'use strict';
/* Vücut modeli, müşteri üretimi, ölçü tanımları, giysi kalıpları ve dikim sıraları */
(function () {
  const T = window.T;
  const P = T.P;
  const r05 = (v) => Math.round(v * 2) / 2;

  // ---------------- Vücut modeli ----------------
  // y = yerden yükseklik (cm). x = 0 vücut ortası.
  T.makeBody = (s) => {
    const B = { s };
    B.waistH = 0.62 * s.boy;
    B.napeH = B.waistH + s.sirtBoyu;
    B.bustH = B.waistH + s.sirtBoyu * 0.45;
    B.underH = B.bustH - 8;
    B.hipH = B.waistH - s.belBasen;
    B.crotchH = B.hipH - 9;
    B.kneeH = 0.285 * s.boy;
    B.ankleH = 0.045 * s.boy;
    B.headTop = s.boy;
    B.chinH = s.boy - 0.12 * s.boy;
    B.neckH = B.napeH + 1.5;
    B.armpitH = B.bustH + 6;
    B.slope = (s.dusukOmuz ? 27 : 19) * Math.PI / 180;
    B.neckHalf = s.boyun / (2 * Math.PI) * 1.05;
    B.shTip = P(B.neckHalf + s.omuz * Math.cos(B.slope), B.napeH + 0.5 - s.omuz * Math.sin(B.slope));
    B.neckSide = P(B.neckHalf, B.napeH + 0.5);
    B.backWidthH = B.napeH - 11;
    B.chestWidthH = B.napeH - 8.5;
    const nodes = [
      [B.hipH - 10, s.basen - 7], [B.hipH, s.basen], [B.waistH - s.belBasen * 0.5, (s.bel + s.basen) / 2 + 1.5 + (s.karin ? 3 : 0)],
      [B.waistH, s.bel], [B.underH, Math.max(s.bel + 2, s.gogus - 11)], [B.bustH, s.gogus], [B.armpitH, s.gogus - 3], [B.napeH - 2, s.gogus - 8],
    ];
    B.nodes = nodes;
    B.circ = (h) => {
      if (h <= nodes[0][0]) return nodes[0][1];
      for (let i = 1; i < nodes.length; i++) {
        if (h <= nodes[i][0]) { const [h0, c0] = nodes[i - 1], [h1, c1] = nodes[i]; const t = (h - h0) / (h1 - h0); const k = (1 - Math.cos(Math.PI * t)) / 2; return c0 + (c1 - c0) * k; }
      }
      return nodes[nodes.length - 1][1];
    };
    B.neckCirc = (h) => s.boyun + Math.max(0, (B.neckH - h)) * 2.2 + Math.max(0, h - B.neckH) * 0.4;
    B.halfW = (h) => B.circ(h) / (1.7 * Math.PI);
    B.depth = (h) => { // yandan görünüm derinliği (önde)
      let d = B.circ(h) / (1.7 * Math.PI) * 0.72;
      if (s.karin) { const t = Math.exp(-Math.pow((h - (B.waistH - 7)) / 7, 2)); d += 3.5 * t; }
      return d;
    };
    return B;
  };

  T.genBody = () => {
    const karin = T.chance(0.32), dusukOmuz = T.chance(0.3);
    const gogus = T.rint(82, 112);
    const s = {
      gogus, karin, dusukOmuz,
      bel: r05(gogus - T.rnd(11, 19) + (karin ? 6 : 0)),
      basen: r05(gogus + T.rnd(3, 12)),
      boy: Math.round(T.rnd(153, 178)),
    };
    s.sirtBoyu = r05(37.5 + (s.boy - 160) * 0.13 + T.rnd(-0.8, 0.8));
    s.belBasen = r05(T.rnd(18, 22));
    s.boyun = r05(33 + (gogus - 84) * 0.12 + T.rnd(-0.8, 0.8));
    s.omuz = r05(11.8 + (gogus - 84) * 0.04 + T.rnd(-0.5, 0.5));
    s.sirtGen = r05(33 + (gogus - 84) * 0.22 + T.rnd(-1, 1));
    s.gogusGen = r05(31.5 + (gogus - 84) * 0.22 + T.rnd(-1, 1));
    return s;
  };

  T.HEM_REQ = [
    { ad: 'diz kapağının tam ortası', off: 0 }, { ad: 'dizin 5 cm altı', off: -5 }, { ad: 'dizin 8 cm üstü', off: 8 }, { ad: 'dizin 10 cm altı', off: -10 }, { ad: 'dizin 3 cm üstü', off: 3 },
  ];
  T.PACA_REQ = [
    { ad: 'ayakkabı topuğunun 2 cm üstü', h: () => 5 }, { ad: 'yere 3 cm kala', h: () => 3 }, { ad: 'bilek kemiğinin hizası', h: (B) => B.ankleH },
  ];

  // ---------------- Ölçü tanımları ----------------
  // tip: tie (bel ipi), circ (çevre), len (iki nokta), width (iki yan), level (seviye), obs (gözlem)
  T.MEAS = {
    belIpi: { ad: 'Bel ipini bağla', tip: 'tie', view: 'front', ipucu: 'Belin en ince yerine dokun. İp oraya bağlanacak ve boy ölçüleri bu hattan alınacak.', wiki: 'belIpi' },
    gogus: { ad: 'Göğüs çevresi', tip: 'circ', view: 'front', h: (B) => B.bustH, ipucu: 'Göğsün en dolgun yeri, yere paralel. Kollar serbest.', tol: 1 },
    bel: { ad: 'Bel çevresi', tip: 'circ', view: 'front', h: (B) => B.waistH, ipucu: 'Belin en ince yeri (bel ipinin üzerinden).', tol: 1 },
    basen: { ad: 'Basen çevresi', tip: 'circ', view: 'front', h: (B) => B.hipH, ipucu: 'Kalçanın en dolgun yeri. Yandan bakıp en çıkık noktayı bul.', tol: 1 },
    boyun: { ad: 'Boyun çevresi', tip: 'circ', view: 'front', h: (B) => B.neckH, neck: true, ipucu: 'Boyun kökü: ense omurunun hemen üstü, önde köprücük kemiklerinin birleştiği çukur.', tol: 0.7 },
    sirtBoyu: { ad: 'Sırt boyu', tip: 'len', view: 'back', a: (B) => P(0, B.napeH), b: (B) => P(0, B.waistH), ipucu: 'Ensedeki çıkıntılı omurdan (7. boyun omuru) bel ipine kadar, dik.', tol: 0.6 },
    belBasen: { ad: 'Bel–basen yüksekliği', tip: 'len', view: 'front', a: (B) => P(B.halfW(B.waistH), B.waistH), b: (B) => P(B.halfW(B.hipH), B.hipH), ipucu: 'Yandan: bel ipinden kalçanın en dolgun hizasına kadar.', tol: 0.8 },
    etekBoyu: { ad: 'Etek boyu', tip: 'len', view: 'front', a: (B) => P(B.halfW(B.waistH), B.waistH), b: (B, job) => P(B.halfW(B.hipH) * 0.95, B.kneeH + job.hem.off), ipucu: 'Yandan: bel ipinden müşterinin istediği etek ucuna kadar.', tol: 1, istek: true },
    omuz: { ad: 'Omuz boyu', tip: 'len', view: 'back', a: (B) => B.neckSide, b: (B) => B.shTip, ipucu: 'Boyun yanından omuz başı kemiğinin (akromion) ucuna, omuz çizgisi boyunca.', tol: 0.5, side: 1 },
    sirtGen: { ad: 'Sırt genişliği', tip: 'width', view: 'back', h: (B) => B.backWidthH, w: (B) => B.s.sirtGen, ipucu: 'Kürek kemikleri hizasında, iki kol kökü (kol ile sırtın birleştiği kat) arası.', tol: 0.8 },
    gogusGen: { ad: 'Göğüs genişliği', tip: 'width', view: 'front', h: (B) => B.chestWidthH, w: (B) => B.s.gogusGen, ipucu: 'Göğsün üstünde, iki kol kökü arası (önden).', tol: 0.8 },
    pacaIsaret: { ad: 'Yeni paça boyunu işaretle', tip: 'level', view: 'front', ipucu: 'Müşterinin istediği hizaya dokun. Kısaltma miktarı = mevcut paça ile işaret arası.', tol: 0.6 },
    yW: { ad: 'Yastık eni', tip: 'objW', view: 'obj', ipucu: 'Yastığın bir kenarından diğerine, ortadan.', tol: 0.5 },
    yH: { ad: 'Yastık boyu', tip: 'objH', view: 'obj', ipucu: 'Yastığın üst kenarından alt kenarına, ortadan.', tol: 0.5 },
  };
  T.OBS = [
    { id: 'karin', ad: 'Karın belirgin', view: 'side' },
    { id: 'dusukOmuz', ad: 'Omuzlar düşük (eğimli)', view: 'front' },
    { id: 'kambur', ad: 'Sırt kamburu', view: 'side', never: true },
    { id: 'basik', ad: 'Kalça basık', view: 'side', never: true },
  ];

  // ---------------- Kalıp DSL ----------------
  const pt = (n, ref, at, text, o = {}) => Object.assign({ t: 'pt', n, ref, at, text }, o);
  const calc = (v, label, expr, text, o = {}) => Object.assign({ t: 'calc', v, label, expr, text }, o);
  const ln = (chain, kind, text, o = {}) => Object.assign({ t: 'ln', chain, kind, text }, o);
  const cv = (id, ends, curve, text, o = {}) => Object.assign({ t: 'cv', id, ends, curve, text }, o);
  const info = (text, o = {}) => Object.assign({ t: 'info', text }, o);
  const free = (n, text, x, y) => ({ t: 'pt', n, free: true, at: () => P(x, y), text });
  const E = (ad, pts, sa, o = {}) => Object.assign({ ad, pts, sa }, o);
  const rev = (a) => a.slice().reverse();

  // ---------------- Giysiler ----------------
  T.GARMENTS = {};

  // ===== Kırlent =====
  T.GARMENTS.kirlent = {
    ad: 'Zarf kapamalı kırlent kılıfı', kisa: 'Kırlent', rank: 0, zorluk: 1, pay: [380, 520], tekKat: true, obj: 'yastik',
    kumas: ['dosemelik', 'keten', 'pamuk', 'kadife'], kumasMetre: 1.2,
    meas: ['yW', 'yH'],
    istek: () => T.pick(['Salon için, sade olsun.', 'Kanepeye takım olacak.', 'Hediye edeceğim, özenli olsun.']),
    draft: [
      info('Kırlent kılıfı iki bölümden oluşur: <b>ön yüz</b> tek parça, <b>arka</b> ise üst üste binen iki parça (zarf kapama). Fermuar gerekmez.', { wiki: 'dikisPayi' }),
      free('0', 'Kâğıdın sol üstüne, kenarlardan biraz içeri <b>başlangıç noktası 0</b>\'ı koy.', 6, 6),
      calc('g', 'Ön parça eni', (M) => M.yW, 'Ön parça yastık iç ölçüsüyle <b>aynı</b> en olur. Yastığın enini yaz.', { why: 'Kılıf yastıkla aynı ölçüde çizilir, dikiş payı sonra eklenir. Böylece içi gergin ve dolgun durur. Daha büyük çizersen kırlent sönük görünür.' }),
      calc('y', 'Ön parça boyu', (M) => M.yH, 'Ön parça boyu da yastık boyuyla aynı. Yaz.'),
      pt('1', '0', (P_, V) => P(P_['0'].x + V.g, P_['0'].y), '0\'dan <b>sağa</b> ön parça eni (<b>g</b>) kadar git → <b>1</b>.', { axis: 'h' }),
      pt('2', '0', (P_, V) => P(P_['0'].x, P_['0'].y + V.y), '0\'dan <b>aşağı</b> ön parça boyu (<b>y</b>) kadar in → <b>2</b>.', { axis: 'v' }),
      pt('3', '1', (P_) => P(P_['1'].x, P_['2'].y), '1\'den gönyeyle <b>dik aşağı</b>, 2 hizasına in → <b>3</b>.', { axis: 'v' }),
      ln(['0', '1', '3', '2', '0'], 'kalip', 'Ön parçanın kenarlarını cetvelle çiz: 0 → 1 → 3 → 2 → 0.'),
      calc('ab', 'Arka parça boyu', (M, V) => V.y * 0.6, 'Zarf kapamada her arka parça ön boyun <b>%60</b>\'ı kadardır. Hesapla: y × 0,6', { why: 'İki arka parça toplam boyun %120\'sini yapar, yani ortada %20 üst üste biner. Böylece yastık görünmez ve açılmaz.' }),
      pt('4', '1', (P_) => P(P_['1'].x + 8, P_['0'].y), 'Arka parça için yer aç: 1\'den <b>sağa 8 cm</b> git → <b>4</b>.', { axis: 'h' }),
      pt('5', '4', (P_, V) => P(P_['4'].x + V.g, P_['4'].y), '4\'ten sağa yine <b>g</b> kadar → <b>5</b>.', { axis: 'h' }),
      pt('6', '4', (P_, V) => P(P_['4'].x, P_['4'].y + V.ab), '4\'ten aşağı arka parça boyu (<b>ab</b>) kadar → <b>6</b>.', { axis: 'v' }),
      pt('7', '5', (P_) => P(P_['5'].x, P_['6'].y), '5\'ten dik aşağı, 6 hizasına → <b>7</b>.', { axis: 'v' }),
      ln(['4', '5', '7', '6', '4'], 'kalip', 'Arka parçayı çiz: 4 → 5 → 7 → 6 → 4.'),
    ],
    pieces: (p) => [
      { id: 'on', ad: 'Ön yüz', adet: 1, grain: [P(p['0'].x + 6, p['0'].y + 5), P(p['0'].x + 6, p['2'].y - 5)],
        edges: [E('Üst kenar', [p['0'], p['1']], 1.5), E('Sağ kenar', [p['1'], p['3']], 1.5), E('Alt kenar', [p['3'], p['2']], 1.5), E('Sol kenar', [p['2'], p['0']], 1.5)] },
      { id: 'arka', ad: 'Arka (zarf)', adet: 2, grain: [P(p['4'].x + 6, p['4'].y + 3), P(p['4'].x + 6, p['6'].y - 3)],
        edges: [E('Kapama kenarı (çift kıvırma)', [p['4'], p['5']], 3, { why: '1,5 cm + 1,5 cm çift kıvrılır, saçak içeride kalır.' }), E('Sağ kenar', [p['5'], p['7']], 1.5), E('Alt kenar', [p['7'], p['6']], 1.5), E('Sol kenar', [p['6'], p['4']], 1.5)] },
    ],
    ops: (job) => {
      const V = job.V; const g = V.g || 45;
      return [
        { st: 'utu', tur: 'kivirma', ad: 'Kapama kenarını çift kıvırıp ütüle', L: g, ders: 'Arka parçaların kapama kenarını önce 1,5 cm, sonra tekrar 1,5 cm kıvırıp ütüle. Ütülü kıvrım dikişte kaymaz.' },
        { st: 'sew', ad: 'Kapama kenarını dik', geo: { kind: 'kivirma', L: g, d: 1.3 }, ayar: { dikis: 'duz', boy: [2.5, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', temsil: 'İki arka parçadan biri; diğerini aynı kalitede yaptığını varsayıyoruz.', ders: 'Kıvrımın iç kenarından 2 mm içeriden dik. Plakadaki kılavuz yerine bu kez kıvrım kenarını ayağın iç kenarında tut.' },
        { st: 'sew', ad: 'Ön ve arkayı çevresinden birleştir', geo: { kind: 'kare', W: g, H: V.y || g, sa: 1.5 }, ayar: { dikis: 'duz', boy: [2.5, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', fit: { kind: 'kare' }, ders: 'Yüzler içe gelecek şekilde, arka parçalar üst üste binmiş hâlde ön yüzün üstüne koy. Kenarı 1,5 cm kılavuzunda tut. Köşelerde: dur, iğne aşağı, ayak yukarı, çevir.', wiki: 'koseDonme' },
        { st: 'el', tur: 'kirp', ad: 'Köşeleri çapraz kırp', ders: 'Köşelerdeki fazla payı çapraz kes ki ters yüz edince köşe sivri çıksın. Dikişe 2-3 mm kala dur; dikişi kesersen köşe açılır.' },
        { st: 'sew', ad: 'Kenarları temizle', geo: { kind: 'overlok', L: 30 }, makine: 'kenar', temsil: 'Bir kenar örnek; diğer kenarlar aynı kalitede.', ders: 'Overlok yoksa zikzak (en 4-5, boy 1,5-2) ile kenarı sar. Kenar saçaklanmasın.' },
        { st: 'utu', tur: 'genel', ad: 'Ters yüz et ve ütüle', ders: 'Köşeleri bir şişle içten it, sonra kenarları düzgün ütüle.' },
      ];
    },
  };

  // ===== Lastikli etek =====
  T.GARMENTS.lastikEtek = {
    ad: 'Lastikli büzgülü etek', kisa: 'Lastikli etek', rank: 1, zorluk: 2, pay: [650, 900],
    kumas: ['pamuk', 'keten', 'saten', 'jarse'], kumasMetre: 1.6,
    meas: ['belIpi', 'bel', 'basen', 'etekBoyu'], obs: true,
    istek: () => T.pick(['Yazlık, rahat bir etek istiyorum.', 'Ev ve pazar için rahat olsun.', 'Kızımın düğününde giyeceğim, ama rahat olsun.']),
    draft: [
      info('Lastikli etek düz dikdörtgen panellerden oluşur. Bolluğu lastik toplar. Ön ve arka panel aynıdır, ikisi de <b>kumaş katında</b> kesilir; bu yüzden panelin <b>yarısını</b> çiziyoruz.', { wiki: 'kat' }),
      calc('yp', 'Yarım panel eni', (M) => (M.basen * 1.4) / 4, 'Eteğin toplam eni basenin <b>1,4 katı</b>. İki panel var ve her biri katta kesilecek: <b>basen × 1,4 ÷ 4</b>', { why: '1,4 kat hafif büzgü verir, basenden rahat geçer. Daha büzgülü istenirse 1,6–2 kat alınır.' }),
      free('0', 'Kâğıdın sol üstüne <b>0</b> noktasını koy. Bu kenar kumaş katı (ön/arka orta) olacak.', 6, 6),
      pt('1', '0', (p, V) => P(p['0'].x + V.yp, p['0'].y), '0\'dan sağa <b>yp</b> kadar → <b>1</b>.', { axis: 'h' }),
      pt('2', '0', (p, V, M) => P(p['0'].x, p['0'].y + M.etekBoyu), '0\'dan aşağı <b>etek boyu</b> kadar → <b>2</b>.', { axis: 'v' }),
      pt('3', '1', (p) => P(p['1'].x, p['2'].y), '1\'den dik aşağı, 2 hizasına → <b>3</b>.', { axis: 'v' }),
      ln(['0', '1', '3', '2', '0'], 'kalip', 'Paneli çiz: 0 → 1 → 3 → 2 → 0.'),
      calc('lb', 'Lastik boyu', (M) => M.bel * 0.9, 'Lastik boyu bel çevresinin <b>%90</b>\'ı: bel × 0,9', { why: '%10 gerginlik eteği belde tutar ama sıkmaz. Uçlar 1-2 cm bindirilecek, o ayrıca eklenmez çünkü %90 bunu karşılar.', wiki: 'lastik' }),
      calc('tun', 'Tünel payı', () => 4, 'Lastik eni 2,5 cm. Tünel payı = lastik eni + 0,5 cm boşluk + 1 cm iç kıvırma. Kaç cm?', { why: 'Tünel lastikten biraz geniş olmalı ki lastik dönmeden geçsin.' }),
    ],
    pieces: (p, V) => [
      { id: 'panel', ad: 'Panel (ön ve arka)', adet: 2, kat: 3, grain: [P(p['0'].x + 8, p['0'].y + 6), P(p['0'].x + 8, p['2'].y - 6)],
        edges: [E('Bel (lastik tüneli)', [p['0'], p['1']], V.tun || 4), E('Yan dikiş', [p['1'], p['3']], 1.5), E('Etek ucu', [p['3'], p['2']], 3), E('Ön/arka orta (kumaş katı)', [p['2'], p['0']], 0, { kat: true })] },
    ],
    ops: (job) => {
      const V = job.V, M = job.M; const L = (M.etekBoyu || 60) + 7; const cev = (V.yp || 35) * 4;
      return [
        { st: 'sew', ad: 'Yan dikiş kenarlarını temizle', geo: { kind: 'overlok', L: Math.min(L, 50) }, makine: 'kenar', temsil: 'Dört yan kenardan biri örnek.', ders: 'Yan dikiş paylarını birleştirmeden önce temizle; sonra dikişi açık ütüleyebilirsin.' },
        { st: 'sew', ad: 'Yan dikiş', geo: { kind: 'duz', L, sa: 1.5 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', fit: { seam: 'yan', count: 2 }, temsil: 'İki yan dikişten biri.', ders: 'Ön ve arka panel yüz yüze. Kumaş kenarını <b>1,5 cm</b> kılavuz çizgisinde tut. Başta ve sonda geri dikiş.', wiki: 'kilavuz' },
        { st: 'utu', tur: 'acik', ad: 'Yan dikişi açık ütüle', ders: 'Önce dikişi olduğu gibi ütüle, sonra payları iki yana aç ve pres yap.', wiki: 'dikisUtu' },
        { st: 'utu', tur: 'kivirma', ad: 'Tünel kıvırmasını ütüle', L: 40, ders: 'Bel kenarını önce 1 cm, sonra 3 cm içe kıvırıp ütüle.' },
        { st: 'sew', ad: 'Lastik tünelini dik (4 cm açıklık bırak)', geo: { kind: 'kivirma', L: Math.min(cev, 120) - 4, d: 2.8 }, ayar: { dikis: 'duz', boy: [2.5, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Kıvrımın iç kenarına yakın dik. Lastiği geçirmek için 4 cm açıklık bırak, başta ve sonda geri dikiş yap.' },
        { st: 'el', tur: 'lastik', ad: 'Lastiği çengelli iğneyle geçir', ders: 'Lastiğin ucuna çengelli iğne tak, tünelin içinden it. Diğer ucunu tutturmayı unutma; tünelin içine kaçmasın! Lastik içeride dönmemeli.', wiki: 'lastik' },
        { st: 'sew', ad: 'Lastik uçlarını zikzakla birleştir', geo: { kind: 'duz', L: 3, sa: 1.25, short: true }, ayar: { dikis: 'zikzak', boy: [0.8, 2], en: [3.5, 6], ayak: 'duz', gerg: [3, 5] }, geri: 'iki', ders: 'Uçları 1,5 cm üst üste bindir, geniş zikzakla birkaç kez git-gel dik. Zikzak lastiğin esnemesine izin verir.' },
        { st: 'utu', tur: 'kivirma', ad: 'Etek ucunu kıvırıp ütüle', L: 40, ders: 'Etek ucunu 1 cm + 2 cm kıvırıp ütüle.' },
        { st: 'sew', ad: 'Etek ucunu dik (çember)', geo: { kind: 'kivirma', L: Math.min(cev, 120), d: 1.8, tube: true }, ayar: { dikis: 'duz', boy: [2.5, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'yok', tube: true, ders: 'Etek ucu bir çemberdir: yan dikişten başla, tur bitince başlangıcın <b>1–2 cm üstüne bindirerek</b> bitir. Geri dikiş gerekmez.' },
        { st: 'utu', tur: 'genel', ad: 'Son ütü', ders: 'Büzgüleri dikey ütüle, belin lastikli kısmına bastırma.' },
      ];
    },
    fit: (job) => {
      const M = job.M, V = job.V, B = job.B.s;
      const cutOff = job.cutOffset || 0; const sewYan = (job.sewOff && job.sewOff.yan) || 0;
      const hipG = 4 * (job.P['1'].x - job.P['0'].x) + 4 * cutOff - 4 * sewYan;
      const lenG = job.P['2'].y - job.P['0'].y;
      return [
        { id: 'bel', ad: 'Bel (lastik)', tip: 'cevre', g: V.lb, body: B.bel, ease: [-B.bel * 0.14, -B.bel * 0.05], ideal: -B.bel * 0.1, sal: 0, al: 6, note: 'Lastik bel çevresinin ~%90\'ı olmalı.' },
        { id: 'basen', ad: 'Basen', tip: 'cevre', g: hipG, body: B.basen, ease: [20, 80], ideal: B.basen * 0.4, sal: 0.8 * 4, al: 20 },
        { id: 'boy', ad: 'Etek boyu', tip: 'boy', g: lenG, body: job.trueLen, ease: [-1.2, 1.2], ideal: 0, hemSa: 3 },
      ];
    },
  };

  // ===== Düz (kalem) etek =====
  const skirtCurves = {
    arkaBel: (p) => T.quad(p['11'], P((p['11'].x + p['9'].x) / 2, p['11'].y), p['9']),
    onBel: (p) => T.quad(p['10'], P((p['10'].x + p['4'].x) / 2, p['4'].y), p['4']),
    arkaYan: (p) => T.quad(p['9'], P(p['6'].x, p['9'].y + (p['6'].y - p['9'].y) * 0.45), p['6']),
    onYan: (p) => T.quad(p['10'], P(p['6'].x, p['10'].y + (p['6'].y - p['10'].y) * 0.45), p['6']),
  };
  const curveMid = (pl) => T.pointAt(pl, T.polyLen(pl) / 2).p;
  T.GARMENTS.duzEtek = {
    ad: 'Astarsız düz (kalem) etek', kisa: 'Düz etek', rank: 2, zorluk: 3, pay: [1200, 1700],
    kumas: ['yun', 'pamuk', 'keten', 'kadife', 'kot'], kumasMetre: 1.4,
    meas: ['belIpi', 'bel', 'basen', 'belBasen', 'etekBoyu'], obs: true,
    istek: () => T.pick(['İş için klasik bir etek.', 'Arkası gizli fermuarlı, sade olsun.', 'Tam oturmasını istiyorum, hazır etekler olmuyor.']),
    draft: [
      info('Düz etek kalıbı <b>yarım</b> çizilir: solda arka, sağda ön. Ön ortası kumaş katına gelir. Arka ortada gizli fermuar olacak.', { wiki: 'bolluk' }),
      calc('yb', 'Yarım basen + bolluk', (M) => M.basen / 2 + 2, 'Çerçevenin eni: <b>basen ÷ 2 + 2 cm</b> bolluk.', { why: 'Yarım kalıp çiziyoruz. Toplam 4 cm bolluk (yarıda 2) oturup kalkmak için. Bolluksuz etek oturunca patlar.', wiki: 'bolluk' }),
      free('0', 'Kâğıdın sol üstüne <b>0</b> (arka orta bel) noktasını koy.', 6, 8),
      pt('1', '0', (p, V, M) => P(p['0'].x, p['0'].y + M.belBasen), '0\'dan aşağı <b>bel–basen yüksekliği</b> kadar in → <b>1</b> (basen hattı).', { axis: 'v' }),
      pt('2', '0', (p, V, M) => P(p['0'].x, p['0'].y + M.etekBoyu), '0\'dan aşağı <b>etek boyu</b> kadar in → <b>2</b> (etek ucu).', { axis: 'v' }),
      pt('3', '1', (p, V) => P(p['1'].x + V.yb, p['1'].y), '1\'den sağa <b>yb</b> kadar git → <b>3</b> (ön orta basen).', { axis: 'h' }),
      pt('4', '3', (p) => P(p['3'].x, p['0'].y), '3\'ten dik yukarı, 0 hizasına çık → <b>4</b> (ön orta bel).', { axis: 'v' }),
      pt('5', '3', (p) => P(p['3'].x, p['2'].y), '3\'ten dik aşağı, 2 hizasına in → <b>5</b>.', { axis: 'v' }),
      ln(['0', '4'], 'yardim', 'Bel yardımcı çizgisi: 0 → 4.'),
      ln(['1', '3'], 'yardim', 'Basen hattı: 1 → 3.'),
      ln(['2', '5'], 'kalip', 'Etek ucu: 2 → 5.'),
      ln(['4', '5'], 'kalip', 'Ön orta: 4 → 5 (kumaş katı olacak).'),
      calc('yd', 'Yan dikiş mesafesi', (M, V) => V.yb / 2, 'Yan dikiş basen hattının <b>ortasında</b>: yb ÷ 2', { why: 'Basitleştirilmiş sistemde ön ve arka basen eşit. Bazı sistemler arkayı 1 cm geniş alır.' }),
      pt('6', '1', (p, V) => P(p['1'].x + V.yd, p['1'].y), '1\'den sağa <b>yd</b> → <b>6</b> (yan basen noktası).', { axis: 'h' }),
      pt('7', '6', (p) => P(p['6'].x, p['0'].y), '6\'dan dik yukarı bel hizasına → <b>7</b>.', { axis: 'v' }),
      pt('8', '6', (p) => P(p['6'].x, p['2'].y), '6\'dan dik aşağı etek ucuna → <b>8</b>.', { axis: 'v' }),
      ln(['6', '8'], 'kalip', 'Yan dikişin alt kısmı: 6 → 8.'),
      calc('fazla', 'Çeyrek fark', (M) => (M.basen / 4 + 1) - (M.bel / 4 + 0.5), 'Her çeyrekte basen ile bel arasındaki fark: <b>(basen ÷ 4 + 1) − (bel ÷ 4 + 0,5)</b>', { why: 'Belde 2 cm toplam bolluk var (çeyrekte 0,5). Bu fazlalık pens ve yan dikiş kavisiyle alınacak.' }),
      calc('yan', 'Yandan alınacak (arka)', (M, V) => Math.min(V.fazla / 3, 2.5), 'Farkın <b>üçte biri</b> yan dikişten alınır (en fazla 2,5 cm): fazla ÷ 3', { why: 'Hepsini yandan alırsan yan dikiş sivri bir "kalça çıkıntısı" yapar. Pens fazlalığı vücudun kavisine dağıtır.' }),
      calc('arkaPens', 'Arka pens genişliği', (M, V) => V.fazla - V.yan, 'Kalan fark arka pense gider: fazla − yan', { wiki: 'pens' }),
      calc('yanOn', 'Yandan alınacak (ön)', (M, V) => V.yan + (M.notes && M.notes.karin ? (V.fazla - V.yan) * 0.4 : 0), 'Önde yan dikiş payı: normalde <b>yan</b> ile aynı. <b>Karın belirgin</b> notu aldıysan ön pensin %40\'ı yana aktarılır: yan + (fazla − yan) × 0,4', { why: 'Belirgin karında önde fazlalık yok, kumaş karnın üstünden geçmeli. Ön pensi küçültüp farkı yana veririz.', wiki: 'pensYeri' }),
      calc('onPens', 'Ön pens genişliği', (M, V) => V.fazla - V.yanOn, 'Ön pens: fazla − yanOn'),
      pt('9', '7', (p, V) => P(p['7'].x - V.yan, p['0'].y - 1.25), '7\'den <b>sola yan</b> kadar git ve <b>1,25 cm yukarı</b> çık → <b>9</b> (arka yan bel).', { why: 'Kalça kavisi yan dikişi uzatır; yükseltmezsen yan belde etek çöker.', wiki: 'yanKavis' }),
      pt('10', '7', (p, V) => P(p['7'].x + V.yanOn, p['0'].y - 1.25), '7\'den <b>sağa yanOn</b> kadar git ve <b>1,25 cm yukarı</b> → <b>10</b> (ön yan bel).'),
      pt('11', '0', (p) => P(p['0'].x, p['0'].y + 1), '0\'dan <b>1 cm aşağı</b> in → <b>11</b> (arka bel düşüklüğü).', { axis: 'v', wiki: 'belDusuk' }),
      cv('arkaBel', ['11', '9'], skirtCurves.arkaBel, 'Pistole ile arka bel eğrisini çiz: <b>11 → 9</b>. Arka ortada yatay başlar, yana doğru yükselir.', { wiki: 'pistole' }),
      cv('onBel', ['10', '4'], skirtCurves.onBel, 'Ön bel eğrisi: <b>10 → 4</b>. Ön ortaya yatay ulaşır.'),
      cv('arkaYan', ['9', '6'], skirtCurves.arkaYan, 'Arka kalça eğrisi: <b>9 → 6</b>. 6\'ya dikey ulaşmalı.'),
      cv('onYan', ['10', '6'], skirtCurves.onYan, 'Ön kalça eğrisi: <b>10 → 6</b>.'),
      pt('12', '11', (p, V, M, C) => curveMid(C.arkaBel), 'Arka pens ortası: arka bel eğrisinin <b>ortası</b> → <b>12</b>. (Eğri üzerinde dokun.)', { tol: 1 }),
      pt('12a', '12', (p, V) => P(p['12'].x - V.arkaPens / 2, p['12'].y), 'Pens ağzı: 12\'den sola <b>arkaPens ÷ 2</b> → <b>12a</b>.', { axis: 'h' }),
      pt('12b', '12', (p, V) => P(p['12'].x + V.arkaPens / 2, p['12'].y), '12\'den sağa <b>arkaPens ÷ 2</b> → <b>12b</b>.', { axis: 'h' }),
      pt('13', '12', (p) => P(p['12'].x, p['12'].y + 14), 'Arka pens ucu: 12\'den dik <b>14 cm aşağı</b> → <b>13</b>.', { axis: 'v', why: 'Arka pens uzun: kalça kavisi aşağıdadır.' }),
      ln(['12a', '13', '12b'], 'kalip', 'Arka pensi çiz: 12a → 13 → 12b.'),
      pt('14', '4', (p, V, M, C) => curveMid(C.onBel), 'Ön pens ortası: ön bel eğrisinin <b>ortası</b> → <b>14</b>.', { tol: 1 }),
      pt('14a', '14', (p, V) => P(p['14'].x - V.onPens / 2, p['14'].y), '14\'ten sola <b>onPens ÷ 2</b> → <b>14a</b>.', { axis: 'h' }),
      pt('14b', '14', (p, V) => P(p['14'].x + V.onPens / 2, p['14'].y), '14\'ten sağa <b>onPens ÷ 2</b> → <b>14b</b>.', { axis: 'h' }),
      pt('15', '14', (p) => P(p['14'].x, p['14'].y + 9), 'Ön pens ucu: 14\'ten <b>9 cm aşağı</b> → <b>15</b>.', { axis: 'v', why: 'Ön pens kısa: karın kavisi yüksektedir.' }),
      ln(['14a', '15', '14b'], 'kalip', 'Ön pensi çiz: 14a → 15 → 14b.'),
      pt('16', '1', (p) => P(p['1'].x, p['1'].y - 2), 'Fermuar sonu: arka ortada basen hattının <b>2 cm üstü</b> → <b>16</b> (çıt).', { axis: 'v' }),
      ln(['11', '2'], 'kalip', 'Arka orta: 11 → 2.'),
      calc('band', 'Bel bandı boyu', (M) => M.bel + 3 + 2, 'Bel bandı: <b>bel + 3 cm düğme/kopça payı + 2 cm bolluk</b>', { why: 'Bel bandı dikildiğinde etek beliyle aynı boya gelmeli (bel + 2 cm bolluk), artı bindirme payı.' }),
      pt('17', '2', (p) => P(p['2'].x, p['2'].y + 6), 'Bel bandı için 2\'nin <b>6 cm altına</b> in → <b>17</b>.', { axis: 'v' }),
      pt('18', '17', (p, V) => P(p['17'].x + V.band / 2, p['17'].y), 'Kâğıt yetmesin diye bandın <b>yarısını</b> çiziyoruz (kat yerli): 17\'den sağa <b>band ÷ 2</b> → <b>18</b>.', { axis: 'h' }),
      pt('19', '17', (p) => P(p['17'].x, p['17'].y + 7), '17\'den aşağı <b>7 cm</b> (3,5 cm bitmiş bant × 2, ikiye katlanacak) → <b>19</b>.', { axis: 'v' }),
      pt('20', '18', (p) => P(p['18'].x, p['19'].y), '18\'den dik aşağı, 19 hizasına → <b>20</b>.', { axis: 'v' }),
      ln(['17', '18', '20', '19', '17'], 'kalip', 'Bel bandını çiz: 17 → 18 → 20 → 19 → 17.'),
    ],
    pieces: (p, V, C) => [
      { id: 'arka', ad: 'Arka etek', adet: 2, grain: [P(p['0'].x + 5, p['1'].y - 4), P(p['0'].x + 5, p['2'].y - 6)],
        edges: [E('Bel', C.arkaBel, 1), E('Yan dikiş', [...C.arkaYan, p['8']], 1.5), E('Etek ucu', [p['8'], p['2']], 4), E('Arka orta (fermuar)', [p['2'], p['11']], 2)],
        marks: [{ t: 'pens', pts: [p['12a'], p['13'], p['12b']] }, { t: 'cit', p: p['16'] }, { t: 'cit', p: p['6'] }] },
      { id: 'on', ad: 'Ön etek', adet: 1, kat: 1, grain: [P(p['3'].x - 5, p['1'].y - 4), P(p['3'].x - 5, p['2'].y - 6)],
        edges: [E('Bel', C.onBel, 1), E('Ön orta (kumaş katı)', [p['4'], p['5']], 0, { kat: true }), E('Etek ucu', [p['5'], p['8']], 4), E('Yan dikiş', [p['8'], ...rev(C.onYan)], 1.5)],
        marks: [{ t: 'pens', pts: [p['14a'], p['15'], p['14b']] }, { t: 'cit', p: p['6'] }] },
      { id: 'bant', ad: 'Bel bandı', adet: 1, kat: 1, grain: [P(p['17'].x + 4, p['17'].y + 3.5), P(p['18'].x - 4, p['17'].y + 3.5)],
        edges: [E('Üst kenar', [p['17'], p['18']], 1), E('Bant ortası (kumaş katı)', [p['18'], p['20']], 0, { kat: true }), E('Alt kenar', [p['20'], p['19']], 1), E('Bant ucu', [p['19'], p['17']], 1)] },
    ],
    ops: (job) => {
      const M = job.M; const L = (M.etekBoyu || 60);
      return [
        { st: 'sew', ad: 'Arka pensi dik', geo: { kind: 'pens', w: job.V.arkaPens || 3, len: 14 }, ayar: { dikis: 'duz', boy: [2, 2.6], ayak: 'duz', gerg: [3.5, 5] }, geri: 'bas', dugum: true, temsil: 'İki arka pensten biri.', ders: 'Pensi ortasından katla, çizgileri üst üste getir. Ağızdan başla (geri dikiş yap), uca doğru incel. <b>Uçta geri dikiş yapma</b>, kumaşın kenarından çıkıp ipliği düğümle.', wiki: 'pens' },
        { st: 'sew', ad: 'Ön pensi dik', geo: { kind: 'pens', w: job.V.onPens || 2.5, len: 9 }, ayar: { dikis: 'duz', boy: [2, 2.6], ayak: 'duz', gerg: [3.5, 5] }, geri: 'bas', dugum: true, temsil: 'İki ön pensten biri.', ders: 'Ön pens kısa ve keskin; son 2 cm\'de çizgiye neredeyse paralel ilerle ki uçta kabarcık olmasın.' },
        { st: 'utu', tur: 'pens', ad: 'Pensleri ortaya doğru ütüle', ders: 'Pensler ortaya (ön/arka ortaya) yatırılarak ütülenir. Uçtaki kabarıklığı ütü yastığı (jambon) üstünde yuvarlayarak bastır.' },
        { st: 'sew', ad: 'Kenarları temizle', geo: { kind: 'overlok', L: 45 }, makine: 'kenar', temsil: 'Yan ve arka orta kenarlarından biri.', ders: 'Yan dikiş ve arka orta paylarını birleştirmeden önce temizle.' },
        { st: 'sew', ad: 'Gizli fermuarı tak', geo: { kind: 'fermuar', L: (M.belBasen || 20) - 2 + 1, gizli: true }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: T.S.owned.gizliAyak ? 'gizliFermuar' : 'fermuar', gerg: [3.5, 5] }, geri: 'iki', stopAt: true, temsil: 'Fermuarın bir tarafı; diğer taraf aynı şekilde.', ders: 'Fermuarı yüz yüze, dişler dikiş çizgisine gelecek şekilde iğnele. Ayağın oluğu dişi açar. <b>Fermuar sonu çıtında (16) dur</b> ve geri dikiş yap.', wiki: 'gizliFermuar' },
        { st: 'sew', ad: 'Arka ortayı fermuarın altından dik', geo: { kind: 'duz', L: L - (M.belBasen || 20) + 2, sa: 2 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'fermuar', gerg: [3.5, 5] }, geri: 'iki', fit: { seam: 'arka', count: 1 }, ders: 'Fermuar dikişinin bittiği yerin 2-3 mm üstünden, 1-2 mm yanından başla; <b>2 cm</b> kılavuzunda etek ucuna in.' },
        { st: 'sew', ad: 'Yan dikiş', geo: { kind: 'piece', piece: 'on', edge: 'Yan dikiş' }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', fit: { seam: 'yan', count: 2 }, temsil: 'İki yan dikişten biri.', ders: 'Kalça eğrisi var! Kumaşı yavaşça döndürerek kenarı 1,5 cm kılavuzunda tut. Eğride hızlanma.', wiki: 'kilavuz' },
        { st: 'utu', tur: 'acik', ad: 'Yan dikişleri açık ütüle', ders: 'Kalça kavisinde dikişi jambon yastığın üstünde aç; düz masada ütülersen kavis kırılır.' },
        { st: 'prova', ad: 'Prova' },
        { st: 'sew', ad: 'Bel bandını tak', geo: { kind: 'duz', L: Math.min((M.bel || 70) / 2, 45), sa: 1 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Bant ile etek belini yüz yüze iğnele, 1 cm kılavuzunda dik. Bel eğri olduğu için kumaşı hafifçe yönlendir.' },
        { st: 'el', tur: 'gizliBaski', ad: 'Etek ucunu gizli baskıyla tuttur', ders: 'Etek ucunu 4 cm kıvır, ütüle. İğne ana kumaştan 1-2 iplik alsın, kıvrımın içinde 7-10 mm ilerlesin.', wiki: 'gizliBaski' },
        { st: 'el', tur: 'kopca', ad: 'Kopça dik', ders: 'Kopçanın kancasını bandın üst ucuna, gözünü karşıya dik. Her halkadan 5-6 kez geç.' },
        { st: 'utu', tur: 'genel', ad: 'Son ütü (bez ile)', ders: 'Eteği tersten, ütü beziyle pres yap. Pensleri ve yan dikişleri jambon yastıkta şekillendir.' },
      ];
    },
    fit: (job) => {
      const p = job.P, C = job.C, B = job.B.s;
      const cutOff = job.cutOffset || 0; const so = job.sewOff || {};
      const hipG = 2 * (p['3'].x - p['1'].x) + 4 * cutOff - 4 * (so.yan || 0) - 2 * (so.arka || 0);
      const bp = T.dist(p['12a'], p['12b']), fp = T.dist(p['14a'], p['14b']);
      const waistG = 2 * (T.polyLen(C.arkaBel) - bp + T.polyLen(C.onBel) - fp) + 4 * cutOff - 4 * (so.yan || 0) - 2 * (so.arka || 0);
      const lenG = p['2'].y - p['0'].y;
      const zones = [
        { id: 'bel', ad: 'Bel', tip: 'cevre', g: waistG, body: B.bel, ease: [0.3, 3], ideal: 1.5, sal: 4 * 0.8, al: 4 },
        { id: 'basen', ad: 'Basen', tip: 'cevre', g: hipG, body: B.basen, ease: [2, 6.5], ideal: 4, sal: 4 * 0.8 + 2 * 1.3, al: 6 },
        { id: 'boy', ad: 'Etek boyu', tip: 'boy', g: lenG, body: job.trueLen, ease: [-1, 1], ideal: 0, hemSa: 4 },
      ];
      if (B.karin) zones.push({ id: 'karin', ad: 'Ön bel / karın', tip: 'denge', ok: !!(job.M.notes && job.M.notes.karin), bad: 'Önde karın üstünde çapraz çekmeler var, etek önden yukarı kalkıyor. Ön pens fazla büyük kalmış.' });
      return zones;
    },
  };

  // ===== Kolsuz bluz (temel beden kalıbı) =====
  const bodCurves = {
    arkaYaka: (p) => T.quad(p['0'], P(p['8'].x, p['0'].y), p['9']),
    onYaka: (p) => T.quad(p['13'], P(p['13'].x, p['14'].y), p['14']),
    arkaKol: (p) => { const c = P(p['7'].x, p['1'].y); const d = T.add(c, T.mul(T.norm(P(1, -1)), 2.5)); return T.catmull([p['10'], p['7'], d, p['11']], 10); },
    onKol: (p) => { const c = P(p['16'].x, p['1'].y); const d = T.add(c, T.mul(T.norm(P(-1, -1)), 2)); return T.catmull([p['15'], p['16'], d, p['11']], 10); },
  };
  T.GARMENTS.bluz = {
    ad: 'Kolsuz bluz (temel beden kalıbından)', kisa: 'Kolsuz bluz', rank: 3, zorluk: 4, pay: [1500, 2200],
    kumas: ['pamuk', 'keten', 'ipek', 'saten'], kumasMetre: 1.2,
    meas: ['belIpi', 'gogus', 'bel', 'boyun', 'sirtBoyu', 'omuz', 'sirtGen', 'gogusGen'], obs: true,
    istek: () => T.pick(['Ceketin altına sade bir bluz.', 'Yazlık, kolsuz, vücudu saran ama sıkmayan.', 'Kızımın nişanında giyeceğim.']),
    draft: [
      info('Temel beden kalıbı terziliğin anahtarıdır: bluz, elbise ve ceket hep buradan türetilir. Yarım çiziyoruz: solda <b>arka</b>, sağda <b>ön</b>. Bu bir <b>yan pensli</b> sadeleştirilmiş sistem.'),
      calc('ko', 'Kol oyuntusu derinliği', (M) => M.gogus / 8 + 10, 'Ense noktasından koltuk altı hattına: <b>göğüs ÷ 8 + 10</b>', { why: 'Kol oyuntusu derinliği göğüs ölçüsüyle orantılıdır. Kolsuz giyside 1 cm daha derin istenirse buraya eklenir.' }),
      calc('gen', 'Yarım beden genişliği', (M) => M.gogus / 2 + 5, 'Çerçeve eni: <b>göğüs ÷ 2 + 5 cm</b> bolluk', { why: 'Toplam 10 cm göğüs bolluğu: kolsuz bluzda rahat hareket. Vücuda yapışık istense 6-7 cm alınır.' }),
      free('0', 'Kâğıdın sol üstüne <b>0</b> (arka orta, ense) noktasını koy. Üstte 5 cm boşluk bırak.', 6, 9),
      pt('1', '0', (p, V) => P(p['0'].x, p['0'].y + V.ko), '0\'dan aşağı <b>ko</b> → <b>1</b> (koltuk altı hattı).', { axis: 'v' }),
      pt('2', '0', (p, V, M) => P(p['0'].x, p['0'].y + M.sirtBoyu), '0\'dan aşağı <b>sırt boyu</b> → <b>2</b> (bel).', { axis: 'v' }),
      pt('3', '1', (p, V) => P(p['1'].x + V.gen, p['1'].y), '1\'den sağa <b>gen</b> → <b>3</b> (ön orta).', { axis: 'h' }),
      pt('4', '3', (p) => P(p['3'].x, p['0'].y), '3\'ten dik yukarı, 0 hizasına → <b>4</b>.', { axis: 'v' }),
      pt('5', '3', (p) => P(p['3'].x, p['2'].y), '3\'ten dik aşağı, bel hizasına → <b>5</b>.', { axis: 'v' }),
      ln(['0', '4'], 'yardim', 'Üst yardımcı çizgi 0 → 4.'),
      ln(['1', '3'], 'yardim', 'Koltuk altı hattı 1 → 3.'),
      ln(['2', '5'], 'yardim', 'Bel hattı 2 → 5.'),
      calc('arkaGen', 'Yarım sırt genişliği', (M) => M.sirtGen / 2 + 0.5, '<b>sırt genişliği ÷ 2 + 0,5</b>'),
      pt('6', '0', (p, V) => P(p['0'].x, p['0'].y + V.ko / 2), '0\'dan aşağı <b>ko ÷ 2</b> → <b>6</b> (sırt genişliği hattı).', { axis: 'v' }),
      pt('7', '6', (p, V) => P(p['6'].x + V.arkaGen, p['6'].y), '6\'dan sağa <b>arkaGen</b> → <b>7</b>.', { axis: 'h' }),
      calc('aboyun', 'Arka yaka eni', (M) => M.boyun / 5 - 0.2, 'Arka yaka eni: <b>boyun ÷ 5 − 0,2</b>'),
      pt('8', '0', (p, V) => P(p['0'].x + V.aboyun, p['0'].y), '0\'dan sağa <b>aboyun</b> → <b>8</b>.', { axis: 'h' }),
      pt('9', '8', (p) => P(p['8'].x, p['8'].y - 2), '8\'den <b>2 cm yukarı</b> → <b>9</b> (arka boyun yanı).', { axis: 'v' }),
      cv('arkaYaka', ['0', '9'], bodCurves.arkaYaka, 'Arka yaka eğrisi <b>0 → 9</b>: arka ortada yatay başlar.'),
      calc('dus', 'Omuz düşüklüğü', (M) => (M.notes && M.notes.dusukOmuz ? 5.5 : 4), 'Arka omuz eğimi: normalde <b>4 cm</b>. <b>Omuzlar düşük</b> notu aldıysan <b>5,5 cm</b>.', { why: 'Düşük omuzlu müşteride standart eğim kullanılırsa omuz ucundan koltuk altına çapraz kırışıklıklar oluşur.' }),
      pt('10', '9', (p, V, M) => P(p['9'].x + Math.sqrt(Math.pow(M.omuz + 1, 2) - V.dus * V.dus), p['9'].y + V.dus), '9\'dan başlayıp <b>dus</b> cm aşağı inen eğimle <b>omuz + 1 cm</b> uzunluğunda çiz → <b>10</b>. (Okuma: 9\'dan mesafe)', { dist: true, why: 'Arka omuz 1 cm uzun çizilir; dikilirken önle birleştirilip "çektirilir" ve kürek kemiğine yer açar.' }),
      ln(['9', '10'], 'kalip', 'Arka omuz çizgisi 9 → 10.'),
      pt('11', '1', (p, V) => P(p['1'].x + V.gen / 2 - 1, p['1'].y), 'Yan dikiş: 1\'den sağa <b>gen ÷ 2 − 1</b> → <b>11</b>.', { axis: 'h', why: 'Ön, göğüs için arkadan 2 cm daha geniş.' }),
      cv('arkaKol', ['10', '11'], bodCurves.arkaKol, 'Arka kol oyuntusu: <b>10 → 7 → 11</b>. Köşeyi 2,5 cm\'den kes.'),
      calc('oboyun', 'Ön yaka eni', (M) => M.boyun / 5 - 0.7, 'Ön yaka eni: <b>boyun ÷ 5 − 0,7</b>'),
      calc('oderin', 'Ön yaka derinliği', (M) => M.boyun / 5 + 0.5, 'Ön yaka derinliği: <b>boyun ÷ 5 + 0,5</b>'),
      pt('13', '4', (p, V) => P(p['4'].x - V.oboyun, p['4'].y), '4\'ten sola <b>oboyun</b> → <b>13</b> (ön boyun yanı).', { axis: 'h' }),
      pt('14', '4', (p, V) => P(p['4'].x, p['4'].y + V.oderin), '4\'ten aşağı <b>oderin</b> → <b>14</b> (ön yaka ortası).', { axis: 'v' }),
      cv('onYaka', ['13', '14'], bodCurves.onYaka, 'Ön yaka eğrisi: <b>13 → 14</b>. Ön ortaya yatay ulaşır.'),
      pt('15', '13', (p, V, M) => P(p['13'].x - Math.sqrt(M.omuz * M.omuz - Math.pow(V.dus + 1, 2)), p['13'].y + V.dus + 1), 'Ön omuz: 13\'ten <b>dus + 1</b> cm aşağı inen eğimle <b>omuz</b> boyu kadar sola çiz → <b>15</b>.', { dist: true }),
      ln(['13', '15'], 'kalip', 'Ön omuz 13 → 15.'),
      calc('onGen', 'Yarım göğüs genişliği', (M) => M.gogusGen / 2, '<b>göğüs genişliği ÷ 2</b>'),
      pt('16', '3', (p, V) => P(p['3'].x - V.onGen, (p['14'].y + p['1'].y) / 2), 'Ön orta çizgisinden sola <b>onGen</b>; yükseklik 14 ile 1 hattının <b>ortası</b> → <b>16</b>.'),
      cv('onKol', ['15', '11'], bodCurves.onKol, 'Ön kol oyuntusu: <b>15 → 16 → 11</b>. Ön oyuntu arkadan daha derin oyulur.'),
      calc('gp', 'Göğüs pensi', (M) => M.gogus / 20 - 1.5, 'Yan göğüs pensi genişliği: <b>göğüs ÷ 20 − 1,5</b>'),
      calc('gn', 'Göğüs ucu mesafesi', (M) => M.gogus / 20 + 5, 'Ön ortadan göğüs ucuna: <b>göğüs ÷ 20 + 5</b>'),
      pt('17', '3', (p, V) => P(p['3'].x - V.gn, p['1'].y + 2.5), 'Göğüs ucu (BP): 3\'ten sola <b>gn</b>, <b>2,5 cm aşağı</b> → <b>17</b>.'),
      calc('belFark', 'Yarım bel farkı', (M, V) => V.gen - (M.bel / 2 + 3), 'Belde alınacak toplam (yarım): <b>gen − (bel ÷ 2 + 3)</b>', { why: 'Belde yarımda 3 cm bolluk bırakıyoruz.' }),
      calc('yanAl', 'Her yan dikişten', (M, V) => V.belFark / 4, 'Farkın <b>dörtte biri</b> arka yandan, dörtte biri ön yandan alınır: belFark ÷ 4'),
      calc('bd', 'Bel pensi', (M, V) => V.belFark / 4, 'Kalan yarı ikiye bölünür: arka pens = ön pens = <b>belFark ÷ 4</b>'),
      pt('12y', '2', (p, V) => P(p['11'].x - V.yanAl, p['2'].y), 'Arka yan bel: 11\'in altından bel hattında <b>yanAl</b> kadar içeri (sola) → <b>12y</b>. (Okuma: 2\'den)', {}),
      pt('19y', '5', (p, V) => P(p['11'].x + V.yanAl, p['5'].y + V.gp), 'Ön yan bel: 11\'in altından <b>yanAl</b> kadar sağa, ön bel <b>gp kadar aşağıda</b> → <b>19y</b>. (Okuma: 5\'ten)', { why: 'Göğüs pensi kapanınca ön yan boyu kısalır; bu yüzden ön bel gp kadar indirilir.' }),
      pt('20', '5', (p, V) => P(p['5'].x, p['5'].y + V.gp), 'Ön orta bel: 5\'ten <b>gp kadar aşağı</b> → <b>20</b>.', { axis: 'v' }),
      ln(['0', '2', '12y', '11'], 'kalip', 'Arka: ön orta 0 → 2, bel 2 → 12y, yan 12y → 11.'),
      ln(['11', '19y', '20', '14'], 'kalip', 'Ön: yan 11 → 19y, bel 19y → 20, ön orta 20 → 14.'),
      pt('21', '11', (p) => T.lerpP(p['11'], p['19y'], 5 / T.dist(p['11'], p['19y'])), 'Göğüs pensi üst ağzı: yan dikişte 11\'den <b>5 cm aşağı</b> → <b>21</b>.', { tol: 1 }),
      pt('22', '21', (p, V) => T.lerpP(p['11'], p['19y'], (5 + V.gp) / T.dist(p['11'], p['19y'])), '21\'den yan çizgi boyunca <b>gp</b> aşağı → <b>22</b>.', { tol: 1 }),
      pt('23', '17', (p) => { const m = T.mid(p['21'], p['22']); return T.add(p['17'], T.mul(T.norm(T.sub(m, p['17'])), 2.5)); }, 'Pens ucu: göğüs ucundan (17) pens ağzına doğru <b>2,5 cm</b> geri çekil → <b>23</b>.', { tol: 0.8, dist: true }),
      ln(['21', '23', '22'], 'kalip', 'Göğüs pensini çiz: 21 → 23 → 22.'),
      pt('24', '2', (p) => P((p['2'].x + p['12y'].x) / 2, p['2'].y), 'Arka bel pensi ortası: 2 ile 12y\'nin <b>ortası</b> → <b>24</b>.', { axis: 'h' }),
      pt('25', '24', (p) => P(p['24'].x, p['1'].y + 3), 'Arka pens ucu: 24\'ten dik yukarı, koltuk altı hattının <b>3 cm altına</b> → <b>25</b>.', { axis: 'v' }),
      pt('26', '20', (p) => P(p['17'].x, p['20'].y + (p['19y'].y - p['20'].y) * ((p['20'].x - p['17'].x) / (p['20'].x - p['19y'].x))), 'Ön bel pensi: göğüs ucunun (17) tam altında, bel çizgisi üstünde → <b>26</b>.', { tol: 0.8 }),
      ln(['24', '25'], 'yardim', 'Arka pens orta çizgisi 24 → 25 (pens ağzı ±bd/2).'),
      ln(['26', '17'], 'yardim', 'Ön pens orta çizgisi 26 → 17 (uç BP\'nin 2,5 cm altında biter).'),
    ],
    pieces: (p, V, C) => {
      const bd = V.bd || 2;
      return [
        { id: 'arka', ad: 'Arka beden', adet: 2, grain: [P(p['0'].x + 4, p['6'].y), P(p['0'].x + 4, p['2'].y - 4)],
          edges: [E('Arka yaka', C.arkaYaka, 1), E('Omuz', [p['9'], p['10']], 1.5), E('Kol oyuntusu', C.arkaKol, 1), E('Yan dikiş', [p['11'], p['12y']], 1.5), E('Bel / etek ucu', [p['12y'], p['2']], 3), E('Arka orta (fermuar)', [p['2'], p['0']], 2)],
          marks: [{ t: 'pens', pts: [P(p['24'].x - bd / 2, p['24'].y), p['25'], P(p['24'].x + bd / 2, p['24'].y)] }] },
        { id: 'on', ad: 'Ön beden', adet: 1, kat: 1, grain: [P(p['3'].x - 4, p['16'].y), P(p['3'].x - 4, p['20'].y - 4)],
          edges: [E('Ön yaka', C.onYaka, 1), E('Ön orta (kumaş katı)', [p['14'], p['20']], 0, { kat: true }), E('Bel / etek ucu', [p['20'], p['19y']], 3), E('Yan dikiş', [p['19y'], p['11']], 1.5), E('Kol oyuntusu', rev(C.onKol), 1), E('Omuz', [p['15'], p['13']], 1.5)],
          marks: [{ t: 'pens', pts: [p['21'], p['23'], p['22']] }, { t: 'pens', pts: [P(p['26'].x - bd / 2, p['26'].y), P(p['17'].x, p['17'].y + 2.5), P(p['26'].x + bd / 2, p['26'].y)] }] },
      ];
    },
    ops: (job) => [
      { st: 'sew', ad: 'Göğüs pensini dik', geo: { kind: 'pens', w: job.V.gp || 3, len: 11 }, ayar: { dikis: 'duz', boy: [2, 2.6], ayak: 'duz', gerg: [3.5, 5] }, geri: 'bas', dugum: true, temsil: 'İki göğüs pensinden biri.', ders: 'Yan dikişteki ağızdan başla, BP\'ye 2,5 cm kala biten uca doğru incel. Uçta düğüm.', wiki: 'pens' },
      { st: 'sew', ad: 'Ön bel pensini dik', geo: { kind: 'pens', w: job.V.bd || 2, len: 14 }, ayar: { dikis: 'duz', boy: [2, 2.6], ayak: 'duz', gerg: [3.5, 5] }, geri: 'bas', dugum: true, temsil: 'Dört bel pensinden biri.', ders: 'Bel pensleri bel hattından başlayıp göğse doğru incelir.' },
      { st: 'utu', tur: 'pens', ad: 'Pensleri ütüle', ders: 'Göğüs pensi aşağı, bel pensleri ortaya doğru; jambon yastıkta.' },
      { st: 'sew', ad: 'Omuz dikişi', geo: { kind: 'duz', L: (job.M.omuz || 12) + 1, sa: 1.5 }, ayar: { dikis: 'duz', boy: [2.2, 2.8], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', temsil: 'İki omuzdan biri.', ders: 'Arka omuz 1 cm uzun: önle birleştirirken arkayı hafifçe "çektirerek" (bolluğu dağıtarak) dik.' },
      { st: 'sew', ad: 'Kenarları temizle', geo: { kind: 'overlok', L: 35 }, makine: 'kenar', temsil: 'Yan dikiş kenarlarından biri.', ders: 'İnce kumaşta overlok farkı belirgindir.' },
      { st: 'sew', ad: 'Gizli fermuarı tak (arka orta)', geo: { kind: 'fermuar', L: 30, gizli: true }, ayar: { dikis: 'duz', boy: [2, 2.8], ayak: T.S.owned.gizliAyak ? 'gizliFermuar' : 'fermuar', gerg: [3.5, 5] }, geri: 'iki', stopAt: true, temsil: 'Fermuarın bir tarafı.', ders: 'Fermuarın üst durdurucusu yaka dikiş çizgisinin 1 cm altında olsun. Sonda geri dikiş.', wiki: 'gizliFermuar' },
      { st: 'sew', ad: 'Yan dikiş', geo: { kind: 'piece', piece: 'on', edge: 'Yan dikiş' }, ayar: { dikis: 'duz', boy: [2.2, 2.8], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', fit: { seam: 'yan', count: 2 }, temsil: 'İki yan dikişten biri.', ders: 'Pens ağızlarını üst üste getir, koltuk altından bele 1,5 cm kılavuzunda dik.' },
      { st: 'prova', ad: 'Prova' },
      { st: 'sew', ad: 'Kol oyuntusuna biye dik', geo: { kind: 'piece', piece: 'on', edge: 'Kol oyuntusu', sa: 0.7 }, ayar: { dikis: 'duz', boy: [2, 2.6], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', temsil: 'İki kol oyuntusundan biri.', ders: 'Verev biyeyi oyuntuya yüz yüze koy, <b>0,7 cm</b> içeriden dik. Bu eğri dar: çok yavaş git, kumaşı sürekli hafifçe döndür.', wiki: 'biye' },
      { st: 'sew', ad: 'Etek ucunu dik (çember)', geo: { kind: 'kivirma', L: 90, d: 1.5, tube: true }, ayar: { dikis: 'duz', boy: [2.2, 2.8], ayak: 'duz', gerg: [3.5, 5] }, geri: 'yok', tube: true, ders: 'Çift kıvırıp yan dikişten başla, turu başlangıcın üstüne 1-2 cm bindirerek bitir.' },
      { st: 'utu', tur: 'genel', ad: 'Son ütü', ders: 'Göğüs bölgesini jambon yastıkta, kumaşın ısısına dikkat ederek ütüle.' },
    ],
    fit: (job) => {
      const p = job.P, B = job.B.s, V = job.V; const cutOff = job.cutOffset || 0; const so = job.sewOff || {};
      const bustG = 2 * (p['3'].x - p['1'].x) + 4 * cutOff - 4 * (so.yan || 0);
      const waistG = 2 * (T.dist(p['2'], p['12y']) - (V.bd || 0) + T.dist(p['20'], p['19y']) - (V.bd || 0)) + 4 * cutOff - 4 * (so.yan || 0);
      const zones = [
        { id: 'gogus', ad: 'Göğüs', tip: 'cevre', g: bustG, body: B.gogus, ease: [6, 13], ideal: 10, sal: 4 * 0.8, al: 8 },
        { id: 'bel', ad: 'Bel', tip: 'cevre', g: waistG, body: B.bel, ease: [3, 10], ideal: 6, sal: 4 * 0.8, al: 8 },
        { id: 'omuzD', ad: 'Omuz eğimi', tip: 'denge', ok: !B.dusukOmuz || !!(job.M.notes && job.M.notes.dusukOmuz), bad: 'Omuz ucundan koltuk altına doğru çapraz kırışıklıklar var; omuzda boşluk kalıyor.' },
      ];
      return zones;
    },
  };

  // ===== Tadilat: Paça kısaltma =====
  T.GARMENTS.paca = {
    ad: 'Pantolon paça kısaltma', kisa: 'Paça kısaltma', rank: 0, zorluk: 1, pay: [200, 300], tadilat: true, giysi: 'pantolon',
    kumas: ['kot', 'yun', 'keten', 'pamuk'],
    meas: ['pacaIsaret'],
    istek: () => T.pick(['Yeni aldım, çok uzun.', 'Ayakkabımla ölçün lütfen.', 'Paçalar yerde sürünüyor.']),
    draft: [
      info('Pantolonun bir paçası masada, ters yüzü üstte. Eski paça kıvrımını söktük ve ütüledik. Alttaki çizgi <b>mevcut paça ucu</b> (E1–E2).', { wiki: 'tadilatPaca' }),
      calc('k', 'Kısaltma miktarı', (M) => M.pacaIsaret, 'Ölçüde bulduğun <b>kısaltma miktarı</b> kaç cm?'),
      pt('a', 'E1', (p, V) => P(p.E1.x, p.E1.y - V.k), 'E1\'den dik <b>yukarı k</b> kadar → <b>a</b> (yeni paça kıvrım çizgisi).', { axis: 'v' }),
      pt('b', 'E2', (p, V) => P(p.E2.x, p.E2.y - V.k), 'E2\'den dik <b>yukarı k</b> kadar → <b>b</b>.', { axis: 'v' }),
      ln(['a', 'b'], 'kalip', 'Yeni kıvrım çizgisini tebeşirle çiz: a → b.'),
      calc('kp', 'Kıvırma payı', () => 4, 'Paça kıvırma payı klasik pantolonda kaç cm bırakılır?', { why: 'Kıvırma payı paçaya ağırlık verir, düz düşmesini sağlar. Kotta 2-2,5 cm (çift kıvırma), kumaş pantolonda 4 cm.' }),
      pt('c', 'a', (p, V) => P(p.a.x, p.a.y + V.kp), 'a\'dan dik <b>aşağı kp</b> kadar → <b>c</b> (kesim çizgisi).', { axis: 'v' }),
      pt('d', 'b', (p, V) => P(p.b.x, p.b.y + V.kp), 'b\'den dik <b>aşağı kp</b> → <b>d</b>.', { axis: 'v' }),
      ln(['c', 'd'], 'kesim', 'Kesim çizgisini çiz: c → d. Bunun altı kesilecek.'),
    ],
    bg: 'paca',
    ops: (job) => [
      { st: 'sew', ad: 'Paça kenarını temizle (çember)', geo: { kind: 'overlok', L: 44, tube: true }, makine: 'kenar', ders: 'Paça bir çemberdir. Kenarı overlokla veya zikzakla, başlangıcın üstünden birkaç cm geçerek bitir.' },
      { st: 'utu', tur: 'kivirma', ad: 'Paçayı kıvrım çizgisinden ütüle', L: 22, ders: 'Tebeşir çizgisinden içe kıvır ve buharla pres yap. Kıvrım keskin olmalı.' },
      { st: 'el', tur: 'gizliBaski', ad: 'Paçayı gizli baskıyla tuttur', ders: 'Kumaştan 1-2 iplik al, kıvrımın içinde 8-10 mm ilerle. Dışarıdan görünmemeli.', wiki: 'gizliBaski' },
      { st: 'utu', tur: 'genel', ad: 'Son ütü', ders: 'Paçayı ütü bezi ile pres yap, ön ütü çizgisini (pli) koru.' },
    ],
  };

  // ===== Tadilat: Fermuar değişimi =====
  T.GARMENTS.fermuar = {
    ad: 'Bozuk fermuar değişimi (etek)', kisa: 'Fermuar değişimi', rank: 1, zorluk: 2, pay: [280, 380], tadilat: true, giysi: 'etek',
    kumas: ['pamuk', 'yun', 'kot', 'keten'], meas: [],
    istek: () => T.pick(['Fermuarın dişi açıldı.', 'Fermuar kayıyor, değişsin.', 'Çekeceği koptu.']),
    ops: (job) => [
      { st: 'el', tur: 'sokum', ad: 'Eski fermuarı sök', ders: 'Sökücünün sivri ucunu ilmeğin altına sok, kırmızı toplu ucu kumaşa doğru tutarak kes. Hızlı giderken kumaşı kesebilirsin!' },
      { st: 'sew', ad: 'Yeni fermuarı tak', geo: { kind: 'fermuar', L: 18, gizli: false }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'fermuar', gerg: [3.5, 5] }, geri: 'iki', stopAt: true, temsil: 'Fermuarın bir tarafı.', ders: 'Fermuar ayağını tak. Dişlere 3 mm mesafeyle dik. Fermuar sonunda dur ve geri dikiş yap.' },
      { st: 'utu', tur: 'genel', ad: 'Ütüle', ders: 'Fermuar bölgesini bez ile ütüle; plastik dişlere doğrudan sıcak ütü değdirme.' },
    ],
  };

  // ===== Tadilat: Bel daraltma =====
  T.GARMENTS.daraltma = {
    ad: 'Etek belini daraltma', kisa: 'Bel daraltma', rank: 1, zorluk: 2, pay: [300, 420], tadilat: true, giysi: 'etek',
    kumas: ['pamuk', 'yun', 'kot'], meas: [],
    istek: () => T.pick(['Kilo verdim, etek belden bol geliyor.', 'Belden dönüyor, daralsın.']),
    ops: (job) => [
      { st: 'prova', ad: 'Prova: ne kadar alınacak?', tadilat: true },
      { st: 'el', tur: 'sokum', ad: 'Bel bandını arka ortadan sök', ders: 'Bandı arka ortadan 10 cm kadar sök ki arka orta dikişine ulaşabilesin.' },
      { st: 'sew', ad: 'Arka ortayı inceltilerek dik', geo: { kind: 'daralt', L: 18, amt: () => (job.takeIn || 2) / 2 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Tebeşir çizgisi belde alınacak miktarın yarısı kadar içeriden başlar, 15 cm aşağıda eski dikişe <b>yumuşakça</b> kavuşur. Kırık açı yapma.' },
      { st: 'utu', tur: 'acik', ad: 'Dikişi açık ütüle', ders: 'Fazla payı 1,5 cm bırakıp kes, açık ütüle.' },
      { st: 'sew', ad: 'Bel bandını yeniden dik', geo: { kind: 'duz', L: 20, sa: 1 }, ayar: { dikis: 'duz', boy: [2.2, 3], ayak: 'duz', gerg: [3.5, 5] }, geri: 'iki', ders: 'Bandı da aynı miktar kısaltıp eski dikiş izinden dik.' },
    ],
  };

  // ===== İlik ve düğme =====
  T.GARMENTS.dugme = {
    ad: 'Gömleğe ilik açma ve düğme dikme', kisa: 'İlik + düğme', rank: 0, zorluk: 1, pay: [150, 230], tadilat: true, giysi: 'gomlek',
    kumas: ['pamuk', 'keten'], meas: [],
    istek: () => T.pick(['Düğmeleri döküldü, ilikleri de bozuk.', 'Yeni diktirdim ama ilikler açılmadı.']),
    ops: (job) => [
      { st: 'sew', ad: 'İlik aç (tek adımlı)', geo: { kind: 'ilik', L: 1.6 }, ayar: { dikis: 'ilik', boy: [0.3, 0.8], en: [3.5, 5], ayak: 'ilik', gerg: [2.5, 4] }, ilik: true, temsil: 'Altı ilikten biri.', ders: 'İlik boyu = düğme çapı + 0,3 cm. Janome 1522 ilikleri tek adımda açar: R ilik ayağını tak, düğmeyi ayağın arkasındaki tutucuya koy, ilik kolunu sonuna kadar indir ve pedala bas. Makine iki kenarı ve iki punterizi kendisi diker. Üst gerginliği biraz düşür.' },
      { st: 'el', tur: 'dugme', ad: 'Düğme dik (saplı)', temsil: 'Altı düğmeden biri.', ders: 'Altına kibrit çöpü koy, karşılıklı deliklerden 4-6 kez geç. Çöpü çek, ipliği düğmenin altında sararak sap yap, tersten düğümle.', wiki: 'dugme' },
    ],
  };

  // Rütbeler
  T.RANKS = [
    { ad: 'Çırak', rep: 0 }, { ad: 'Kalfa', rep: 25 }, { ad: 'Usta', rep: 70 }, { ad: 'Baş Usta', rep: 140 },
  ];
  T.rankIndex = () => { let r = 0; T.RANKS.forEach((k, i) => { if (T.S.rep >= k.rep) r = i; }); return r; };
})();
