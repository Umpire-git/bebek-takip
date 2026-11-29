'use strict';
/* MAKİNE İSTASYONU (3D) — Janome 1522 kılavuz prosedürleri */
(function () {
  const T = window.T;
  const old = T.stations.machine;
  T.stations.machine2d = old;
  T.PHASES = { igne: 'İğne', masura: 'Masura', iplik: 'Üst iplik', alt: 'Alt ipliği çıkar', bakim: 'Bakım', overlok: 'Overlok iplikleri' };
  T.machineIssues = () => {
    const m = T.S.machine; const out = [];
    if (!m.needle) out.push('igne');
    if (!m.bobbinIn || m.bobbin <= 0.02) out.push('masura');
    if (!m.threaded) out.push('iplik');
    if (!m.bobbinUp) out.push('alt');
    return out;
  };

  T.stations.machine = (cfg = {}) => {
    if (!T.G3 || !T.G3.on() || !T.Janome || !T.Janome.group) return old(cfg);
    const ph0 = cfg.phases || T.machineIssues();
    if (ph0.includes('overlok')) {
      const rest = ph0.filter((p) => p !== 'overlok');
      return old(Object.assign({}, cfg, { phases: ['overlok'] })).then((r1) => rest.length ? T.stations.machine(Object.assign({}, cfg, { phases: rest })).then((r2) => ({ score: (r1.score + r2.score) / 2 })) : r1);
    }
    return new Promise((resolve) => {
      const G = T.G3, J = T.Janome, A = T.Atelier, m = T.S.machine;
      const fab = cfg.fabric ? T.FABRICS[cfg.fabric] : null;
      let phases = cfg.phases || T.machineIssues(); if (!phases.length) phases = ['iplik', 'alt'];
      let ph = 0; const scores = {}; let sc = 100; let stepIdx = 0; let steps = [];
      if (m.power === undefined) m.power = true;
      const L = T.layout({ title: 'Janome 1522', station: 'Makine başı', sub: 'Mekanik ev tipi makine · 22 desen · önden masuralı' });
      T.mount(L.root);
      G.attach(L.canvasWrap);
      const st = J.state;
      // makinenin kalıcı durumu ile görsel durumu eşle
      Object.assign(st, { foot: 'down', ext: true, hook: false, caseIn: true, threader: false, bh: false, spool: true, bobbinTop: false, spindleRight: false });
      st.wheel = 0; J.update();
      J.setThread(m.threaded ? ['makara', 'iplikKilavuzu', 'disk', 'yay', 'kol', 'kilavuz2', 'igne', 'uc'] : []);
      const W = (x, y, z) => { const v = J.group.localToWorld(new THREE.Vector3(x, y, z)); return [v.x, v.y, v.z]; };
      const CAMS = {
        front: () => [W(2, 30, 62), W(0, 15, 0), 36], needle: () => [W(-9, 18, 26), W(-15, 11, 3), 40], top: () => [W(6, 52, 26), W(8, 28, -2), 40],
        hook: () => (T.Janome.shellLoaded ? [W(-9, 10, 40), W(-14, 4.2, 15), 34] : [W(-7, 9, 26), W(-13.5, 3.6, 5.5), 36]), right: () => [W(48, 24, 30), W(20, 18, 0), 38], back: () => [W(-30, 26, -40), W(-15, 17, -6), 40],
        threadv: () => [W(-2, 26, 46), W(-11, 20, 4), 38], left: () => [W(-52, 26, 22), W(-20, 20, 2), 38],
      };
      // hedef parçaların dünya merkezi (gizli dokunma alanları dahil)
      const tapBox = (names) => {
        const b = new THREE.Box3(); J.group.updateMatrixWorld(true);
        J.group.traverse((o) => { if (o.isMesh && names.includes(o.userData.hot)) { let v = true; for (let q = o; q && q !== J.group; q = q.parent) if (!q.visible) v = false; if (v) b.expandByObject(o); } });
        return b.isEmpty() ? null : b;
      };
      const cam = (k, ms = 700, tap) => {
        const c = CAMS[k](); let pos = c[0], look = c[1];
        const b = tap && tapBox(tap);
        if (b) {
          const ctr = b.getCenter(new THREE.Vector3()); const d = [ctr.x - look[0], ctr.y - look[1], ctr.z - look[2]]; pos = pos.map((v, i) => v + d[i]); look = [ctr.x, ctr.y, ctr.z];
          // büyük parça kadraja sığsın: gerekirse geri çekil
          const r = b.getSize(new THREE.Vector3()).length() / 2; const dir = new THREE.Vector3(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]); const dist = dir.length();
          const need = r / Math.sin(c[2] * Math.PI / 360) * 1.25; if (need > dist) { dir.multiplyScalar(need / dist); pos = [look[0] + dir.x, look[1] + dir.y, look[2] + dir.z]; }
        }
        G.view(pos, look, ms, c[2]);
      };
      // hedef işareti: nabız atan halka + parça adı; parça da hafifçe parlar
      const mark = T.h('div', { class: 'm3mark' }, T.h('i'), T.h('span'));
      const arrow = T.h('div', { class: 'm3arrow', text: '➜' });
      L.canvasWrap.append(mark, arrow);
      let markOn = null, glowed = [];
      const unglow = () => { glowed.forEach(([o, m0]) => { o.material = m0; }); glowed = []; G.dirty = true; };
      const setMark = (names) => {
        unglow(); markOn = names && names.length ? names : null;
        mark.style.display = markOn ? '' : 'none'; arrow.style.display = 'none';
        if (!markOn) return;
        mark.querySelector('span').textContent = markOn.map((n) => PART_TR[n] || n).join(' / ');
        J.group.traverse((o) => {
          if (!o.isMesh || !markOn.includes(o.userData.hot)) return;
          const m0 = o.material; const arr = Array.isArray(m0) ? m0 : [m0];
          if (!arr.some((x) => x.visible !== false)) return;
          const cl = arr.map((x) => { const c2 = x.clone(); if (c2.emissive) { c2.emissive = new THREE.Color('#ffb02e'); c2.emissiveIntensity = 0.55; } return c2; });
          o.material = Array.isArray(m0) ? cl : cl[0]; glowed.push([o, m0]);
        });
        G.dirty = true;
      };
      let raf = 0;
      const trackMark = () => {
        raf = requestAnimationFrame(trackMark);
        const cs = steps[stepIdx];
        if (cs && cs.thread) {
          const nx = ORDER.find((n) => !(st.visited || []).includes(n));
          if (!nx) { mark.style.display = 'none'; return; }
          const a = J.group.localToWorld(J.anchor(nx).clone()); const q = G.project(a);
          mark.style.display = ''; arrow.style.display = 'none'; mark.querySelector('span').textContent = (st.visited.length + 1) + '. ' + ({ iplikKilavuzu: 'iplik kılavuzu', disk: 'gerginlik diskleri', yay: 'yay tutucu', kol: 'iplik kolu', kilavuz2: 'iğne mili kılavuzu' })[nx];
          mark.style.transform = `translate(${q.x}px,${q.y}px)`; mark.firstChild.style.width = mark.firstChild.style.height = '40px'; return;
        }
        if (!markOn) return;
        const b = tapBox(markOn); if (!b) { mark.style.display = 'none'; return; }
        const ctr = b.getCenter(new THREE.Vector3()); const pr = ctr.clone().project(G.camera);
        const w = G.w, h = G.h; const x = (pr.x + 1) / 2 * w, y = (1 - pr.y) / 2 * h;
        const inside = pr.z < 1 && x > 10 && x < w - 10 && y > 10 && y < h - 10;
        // ekrandaki boyuta göre halka çapı
        const sz = b.getSize(new THREE.Vector3()).length(); const dist = G.camera.position.distanceTo(ctr);
        const px = T.clamp(sz / dist / Math.tan(G.camera.fov * Math.PI / 360) * h * 0.5, 34, 140);
        mark.style.display = inside ? '' : 'none'; arrow.style.display = inside ? 'none' : '';
        if (inside) { mark.style.transform = `translate(${x}px,${y}px)`; mark.firstChild.style.width = mark.firstChild.style.height = px + 'px'; }
        else { const ax = T.clamp(pr.z < 1 ? x : w - x, 30, w - 30), ay = T.clamp(pr.z < 1 ? y : h - y, 30, h - 30); const ang = Math.atan2(ay - h / 2, ax - w / 2); arrow.style.transform = `translate(${ax}px,${ay}px) rotate(${ang}rad)`; }
      };
      trackMark();
      G.onCleanup(() => { cancelAnimationFrame(raf); unglow(); mark.remove(); arrow.remove(); });
      cam('front', 900);
      G.onCleanup(() => { Object.assign(st, { foot: 'down', ext: true, hook: false, caseIn: true, threader: false, bh: false, bobbinTop: false, spindleRight: false }); st.wheel = 0; J.update(); J.setThread(T.S.machine.threaded ? ['makara', 'iplikKilavuzu', 'disk', 'yay', 'kol', 'kilavuz2', 'igne', 'uc'] : []); });

      // ---- yardımcılar ----
      const needleUp = () => { const a = ((st.wheel % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return a < 0.35 || a > 2 * Math.PI - 0.35; };
      const takeUpTop = () => { const a = (((st.wheel + 0.5) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return a < 0.45 || a > 2 * Math.PI - 0.45; };
      const fault = (f) => { if (!m.faults.includes(f)) m.faults.push(f); };
      const clearFaults = (list) => { m.faults = m.faults.filter((f) => !list.includes(f)); };
      const penalty = (n, msg) => { sc -= n; if (msg) L.say(msg, 'warn'); };

      // ---- adım tanımları ----
      const PH = {};
      PH.igne = () => [
        { t: 'Güç düğmesini <b>kapat</b> (sağ yanda). İğne değiştirirken makine kapalı olmalı.', cam: 'right', tap: ['gucDugmesi'], do: () => { m.power = false; }, skip: 'Kapatmadan devam et', onSkip: () => penalty(15, 'Kılavuz: iğne bölgesinde iş yaparken güç kapalı olmalı. Bu sefer şanslıydın.') },
        { t: '<b>Volanı kendine doğru</b> çevirerek iğneyi en üste al. (Volanı aşağı doğru sürükle.)', cam: 'right', wheel: true, check: needleUp },
        { t: 'Baskı ayağını <b>indir</b> (arkadaki ayak kaldırma kolu).', cam: 'back', tap: ['ayakKaldirici'], pre: () => { st.foot = 'up'; J.update(); }, do: () => { st.foot = 'down'; } },
        { t: 'İğne kelepçe vidasını <b>saat yönünün tersine</b> çevirip gevşet.', cam: 'needle', tap: ['igneVidasi'] },
        { t: 'Eski iğneyi kelepçeden çıkar.', cam: 'needle', tap: ['igne'], do: () => { J.needleMesh.visible = false; }, auto: () => !m.needle },
        { t: 'Yeni iğneyi seç ve yönünü belirle.', cam: 'needle', panel: 'needlePick', focus: ['igneMili'] },
        { t: 'İğneyi kelepçeye sok ve <b>durdurucu pime dayanana kadar yukarı it</b>.', cam: 'needle', tap: ['igneMili', 'igne'], do: () => { J.needleMesh.visible = true; st.pushed = true; }, skip: 'Yarım takılı bırak', onSkip: () => { st.pushed = false; } },
        { t: 'Kelepçe vidasını <b>sıkıca</b> sık.', cam: 'needle', tap: ['igneVidasi'], do: () => { st.screw = true; }, skip: 'Elle sıktım, yeter', onSkip: () => { st.screw = false; } },
        { t: 'Gücü tekrar <b>aç</b>.', cam: 'right', tap: ['gucDugmesi'], do: () => { m.power = true; }, auto: () => m.power },
        { finish: () => {
          if (!st.needleSel) st.needleSel = 'u80';
          T.S.needles[st.needleSel] = Math.max(0, (T.S.needles[st.needleSel] || 0) - 1); m.needle = st.needleSel; m.needleWear = 0;
          m.needleOrient = st.orient === 'arka' && st.pushed ? 'ok' : 'hata';
          clearFaults(['vida']); if (!st.screw) fault('vida');
          if (m.needleOrient !== 'ok') sc -= 40; if (!st.screw) sc -= 30;
          if (fab && !fab.igne.includes(st.needleSel)) sc -= 25;
          T.learn('igneTak');
        } },
      ];
      PH.masura = () => [
        { t: 'Makara pimini yukarı çek ve makarayı tak (iplik makaranın <b>arkasından</b> gelsin).', cam: 'top', tap: ['makaraPimi', 'makara'], do: () => { st.spool = true; }, auto: () => st.spool },
        { t: 'İpliği makaradan çekip <b>masura sarma kılavuzunun</b> etrafından dolandır.', cam: 'top', tap: ['sariciKilavuzu'], do: () => J.setThread(['makara', 'sariciKilavuzu']) },
        { t: 'İpliği masuranın deliğinden <b>içten dışa</b> geçir ve masurayı <b>sarma miline</b> tak.', cam: 'top', tap: ['sariciMili'], do: () => { st.bobbinTop = true; st.bobbinFill = 0.05; J.setThread(['makara', 'sariciKilavuzu', 'bobin']); } },
        { t: 'Sarma milini <b>sağa</b> it.', cam: 'top', tap: ['sariciMili', 'sariciDurdurucu'], do: () => { st.spindleRight = true; J.refreshThread(); } },
        { t: 'İpliğin serbest ucunu tutarak pedala bas; <b>birkaç tur</b> sonra dur ve ucu deliğin dibinden kes.', cam: 'top', panel: 'wind1', focus: ['sariciMili'] },
        { t: 'Pedala tekrar bas. Masura <b>dolunca</b> durdurucu sarmayı keser; pedalı bırak.', cam: 'top', panel: 'wind2', focus: ['sariciMili'] },
        { t: 'Sarma milini <b>sola</b> geri al ve ipliği kes.', cam: 'top', tap: ['sariciMili', 'sariciDurdurucu'], do: () => { st.spindleRight = false; J.setThread([]); } , skip: 'Mili sağda bırak', onSkip: () => { st.clutch = true; } },
        { t: '<b>Uzatma tablasını</b> sola çekerek çıkar.', cam: 'hook', tap: ['uzatmaTablasi'], do: () => { st.ext = false; } },
        { t: '<b>Çağanoz kapağını</b> aç.', cam: 'hook', tap: ['mekikKapagi'], do: () => { st.hook = true; } },
        { t: 'Volanı kendine doğru çevirip iğneyi <b>en üste</b> al.', cam: 'right', wheel: true, check: needleUp },
        { t: '<b>Masura mekiğini</b> mandalından tutup çıkar.', cam: 'hook', tap: ['masuraKutusu'], do: () => { st.caseIn = false; } },
        { t: 'Yeni masurayı masura mekiğine yerleştir: iplik hangi yöne <b>açılmalı</b>?', cam: 'hook', panel: 'caseDir', focus: ['masuraKutusu'] },
        { t: 'İpliği masura mekiğinin <b>yarığına</b> çek.', cam: 'hook', panel: 'caseSlot', focus: ['masuraKutusu'] },
        { t: 'İpliği <b>gerginlik yayının altından</b> besleme deliğine çek; ~10 cm uç bırak.', cam: 'hook', panel: 'caseSpring', focus: ['masuraKutusu'] },
        { t: 'Masura mekiğini takarken <b>boynuzunu</b> çağanoz yuvasındaki girintiye oturt.', cam: 'hook', panel: 'caseHorn', focus: ['masuraKutusu','cagnoz'] },
        { t: 'Çağanoz kapağını <b>kapat</b>.', cam: 'hook', tap: ['mekikKapagi', 'masuraKutusu'], do: () => { st.hook = false; st.caseIn = true; } },
        { t: '<b>Uzatma tablasını</b> serbest kola geri tak.', cam: 'hook', tap: ['serbestKol', 'uzatmaTablasi'], focus: ['uzatmaTablasi'], do: () => { st.ext = true; } },
        { finish: () => {
          m.bobbin = st.bobbinFill || 1; m.bobbinIn = true; m.bobbinUp = false; m.overfill = false;
          m.bobbinDir = st.caseDir === 'ok' ? 'ok' : 'ters';
          clearFaults(['masuraGerginlik', 'kutu', 'debriyaj', 'kuyruk']);
          if (!st.slot || !st.spring) { fault('masuraGerginlik'); sc -= 25; }
          if (!st.horn) { fault('kutu'); sc -= 30; }
          if (st.clutch) { fault('debriyaj'); sc -= 15; }
          if (st.tail) { fault('kuyruk'); sc -= 8; }
          if (m.bobbinDir !== 'ok') sc -= 25;
          T.learn('masura');
        } },
      ];
      PH.iplik = () => [
        { t: '<b>Volanı kendine doğru</b> çevirip <b>iplik kolunu en üste</b> al.', cam: 'threadv', wheel: true, check: takeUpTop },
        { t: 'Baskı ayağını <b>kaldır</b> (arkadaki kol). Ayak kalkınca gerginlik diskleri açılır.', cam: 'back', tap: ['ayakKaldirici'], do: () => { st.foot = 'up'; }, skip: 'Ayak inikken devam et', onSkip: () => { st.footDownThread = true; } },
        { t: 'Makara takılı mı? İplik makaranın arkasından gelmeli.', cam: 'top', tap: ['makara', 'makaraPimi'], do: () => { st.spool = true; }, auto: () => st.spool },
        { t: 'Kalemle ipliği <b>sırayla</b> geçir: iplik kılavuzu → aşağı gerginlik bölgesi → yay tutucusunun etrafı → yukarı iplik kolu (sağdan sola) → aşağı soldaki iğne mili kılavuzu. Noktalara dokunarak ya da sürükleyerek ilerle.', cam: 'threadv', thread: true },
        { t: 'İğne deliğinden geçir: elle <b>önden arkaya</b> ya da <b>iğne iplik geçiricisiyle</b>.', cam: 'needle', panel: 'needleEye', focus: ['igne'] },
        { finish: () => {
          const v = st.visited; const idx = (n) => v.indexOf(n); const f = [];
          if (idx('disk') < 0 || st.footDownThread) { f.push('disk'); sc -= 40; }
          if (idx('kol') < 0 || idx('kol') < idx('disk')) { f.push('kol'); sc -= 40; } else if (!st.leverTop) { f.push('kolAlt'); sc -= 15; }
          if (idx('yay') < 0) { f.push('yay'); sc -= 15; }
          if (idx('iplikKilavuzu') < 0 || idx('kilavuz2') < 0) { f.push('kilavuz'); sc -= 15; }
          clearFaults(['disk', 'kol', 'kolAlt', 'yay', 'kilavuz']); f.forEach(fault);
          m.threaded = true; m.bobbinUp = false; T.learn('ipGecir');
          st.foot = 'down'; J.setThread(['makara', 'iplikKilavuzu', 'disk', 'yay', 'kol', 'kilavuz2', 'igne', 'uc']);
        } },
      ];
      PH.alt = () => [
        { t: 'Baskı ayağını <b>kaldır</b>.', cam: 'back', tap: ['ayakKaldirici'], do: () => { st.foot = 'up'; }, auto: () => st.foot !== 'down' },
        { t: 'Üst ipliğin ucunu sol elinle <b>hafifçe tut</b>.', cam: 'needle', panel: 'hold', focus: ['igne'] },
        { t: 'Volanı yavaşça <b>kendine doğru</b> çevir: iğne inip kalksın, iplik kolu en üste gelsin (bir tam tur).', cam: 'right', wheel: true, check: () => st.turned >= 2 * Math.PI * 0.95 && takeUpTop() },
        { t: 'Üst ipliği hafifçe çek: alt iplik <b>ilmek</b> olarak yukarı çıksın.', cam: 'needle', panel: 'loop', focus: ['ignePlakasi'] },
        { t: 'İki ipliği <b>10 cm</b> kadar baskı ayağının altından <b>arkaya</b> al.', cam: 'needle', panel: 'back', focus: ['baskiAyagi'] },
        { finish: () => { m.bobbinUp = true; st.foot = 'down'; } },
      ];
      PH.bakim = () => [
        { t: 'Gücü <b>kapat</b>.', cam: 'right', tap: ['gucDugmesi'], do: () => { m.power = false; } },
        { t: 'İğneyi en üste al (volan).', cam: 'right', wheel: true, check: needleUp },
        { t: 'Uzatma tablasını çıkar ve <b>çağanoz kapağını</b> aç.', cam: 'hook', tap: ['uzatmaTablasi', 'mekikKapagi'], focus: ['uzatmaTablasi'], do: () => { st.ext = false; st.hook = true; } },
        { t: 'Masura mekiğini mandalını açarak çıkar.', cam: 'hook', tap: ['masuraKutusu'], do: () => { st.caseIn = false; } },
        { t: '<b>Çağanoz</b> bölgesini sök, temizle ve doğru tak (yakın plan).', cam: 'hook', panel: 'shuttle', focus: ['cagnoz'] },
        { t: 'Besleme dişleri: iğneyi ve ayağı çıkar, <b>plaka vidasını</b> sök, plakayı kaldır, dişleri fırçala, plakayı geri tak.', cam: 'needle', panel: 'feed', focus: ['ignePlakasi'] },
        { t: 'Masura mekiğini tak, kapağı kapat, tablayı tak.', cam: 'hook', tap: ['mekikKapagi', 'serbestKol', 'masuraKutusu'], focus: ['masuraKutusu'], do: () => { st.caseIn = true; st.hook = false; st.ext = true; } },
        { t: 'Gücü aç.', cam: 'right', tap: ['gucDugmesi'], do: () => { m.power = true; } },
        { finish: () => { m.lint = st.lintLeft || 0; T.learn('bakim'); clearFaults(['mekik', 'yag']); if (st.shuttleBad) { fault('mekik'); sc -= 35; } m.threaded = false; m.bobbinUp = false; } },
      ];

      // ---- giriş: dokunma, volan, iplik ----
      const el = G.renderer.domElement; let drag = null;
      // ince parçalar (iğne, iğne mili, vida) için cömert dokunma: parçanın ekrandaki kutusu + 28 px, ya da işaret halkasının içi
      const nearTarget = (e, names) => {
        const r = el.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top; const pad = 28;
        if (mark.style.display !== 'none' && markOn && names.some((n) => markOn.includes(n))) {
          const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(mark.style.transform || '');
          if (m && Math.hypot(px - +m[1], py - +m[2]) < Math.max(36, (parseFloat(mark.firstChild.style.width) || 48) / 2 + 10)) return true;
        }
        return names.some((n) => {
          const b = tapBox([n]); if (!b) return false;
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(G.camera); if (v.z > 1) return false; const x = (v.x + 1) / 2 * G.w, y = (1 - v.y) / 2 * G.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          return px > x0 - pad && px < x1 + pad && py > y0 - pad && py < y1 + pad;
        });
      };
      const hitPart = (e) => { const h = G.pick(e.clientX, e.clientY, J.hotList(), false); return h ? { name: h.object.userData.hot, point: h.point } : null; };
      const onDown = (e) => {
        if (e.target !== el) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
        const s = steps[stepIdx]; if (!s) return;
        const h = hitPart(e);
        if (s.thread) { drag = { thread: true }; threadVisit(e); return; }
        if (h && h.name === 'volan') { drag = { wheel: true, y: e.clientY, x: e.clientX }; return; }
        if (s.tap && nearTarget(e, s.tap)) { T.beep(700, 0.03, 'sine', 0.04); doStep(); return; }
        if (s.tap && h) {
          if (s.tap.includes(h.name)) { T.beep(700, 0.03, 'sine', 0.04); doStep(); }
          else { T.beep(220, 0.05, 'square', 0.02); L.say(`Bu <b>${PART_TR[h.name] || h.name}</b>. Aradığın: <b>${s.tap.map((n) => PART_TR[n] || n).join(' / ')}</b>.`, 'warn'); }
          return;
        }
        if (h) L.say(`Bu: <b>${PART_TR[h.name] || h.name}</b>.`);
      };
      const onMove = (e) => {
        if (!drag) return;
        if (drag.wheel) { const d = (e.clientY - drag.y) * 0.025 + (drag.x - e.clientX) * 0.0; drag.y = e.clientY; st.wheel += d; st.turned = (st.turned || 0) + d; if (d < -0.02) st.backTurn = true; J.update(); J.refreshThread(); checkWheel(); }
        if (drag.thread) threadVisit(e);
      };
      const onUp = () => { if (drag && drag.thread) renderPanel(); drag = null; };
      el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
      G.onCleanup(() => { el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); });
      const PART_TR = { volan: 'volan', gucDugmesi: 'güç düğmesi', ayakKaldirici: 'ayak kaldırma kolu', igneVidasi: 'iğne kelepçe vidası', igne: 'iğne', igneMili: 'iğne mili', makaraPimi: 'makara pimi', makara: 'makara', sariciKilavuzu: 'masura sarma kılavuzu', sariciMili: 'masura sarma mili', sariciDurdurucu: 'masura durdurucusu', uzatmaTablasi: 'uzatma tablası', mekikKapagi: 'çağanoz kapağı', masuraKutusu: 'masura mekiği', cagnoz: 'çağanoz', serbestKol: 'serbest kol', iplikKilavuzu: 'iplik kılavuzu', gerginlik: 'üst gerginlik düğmesi', iplikKolu: 'iplik kolu', yayTutucu: 'gerginlik yayı tutucusu', igneMiliKilavuzu: 'iğne mili kılavuzu', baskiAyagi: 'baskı ayağı (zikzak A)', ignePlakasi: 'iğne plakası', iplikGecirici: 'iğne iplik geçirici', ilikKolu: 'ilik kolu', basincDugmesi: 'ayak basınç düğmesi', iplikKesici: 'iplik kesici', desenDugmesi: 'desen seçme düğmesi', boyDugmesi: 'dikiş boyu düğmesi', enDugmesi: 'dikiş eni düğmesi', geriKolu: 'geri dikiş kolu', 'uzatmaTablasi ': '' };
      const checkWheel = () => { const s = steps[stepIdx]; if (s && s.wheel && s.check && s.check()) { T.beep(880, 0.04, 'sine', 0.04); if (st.backTurn) penalty(5, 'Volanı ters çevirdin; her zaman <b>kendine doğru</b> çevir.'); doStep(); } };
      // iplik geçirme: kalem çapalara yaklaştıkça sırayla kaydet
      const ORDER = ['iplikKilavuzu', 'disk', 'yay', 'kol', 'kilavuz2'];
      const threadVisit = (e) => {
        const r = el.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top;
        ORDER.forEach((n) => {
          if (st.visited.includes(n)) return;
          const a = J.group.localToWorld(J.anchor(n).clone()); const s = G.project(a);
          if (Math.hypot(s.x - px, s.y - py) < 26) {
            st.visited.push(n); T.beep(480 + st.visited.length * 90, 0.03, 'sine', 0.04);
            if (n === 'disk' && st.foot === 'down') st.footDownThread = true;
            if (n === 'kol') st.leverTop = takeUpTop();
            J.setThread(['makara', ...st.visited]);
            if (st.visited.length >= ORDER.length) { setTimeout(doStep, 250); }
            renderPanel();
          }
        });
      };

      // ---- akış ----
      const startPhase = () => {
        const p = phases[ph]; sc = 100; stepIdx = 0; st.visited = []; st.turned = 0; st.backTurn = false;
        Object.assign(st, { needleSel: null, orient: null, pushed: false, screw: false, caseDir: null, slot: false, spring: false, horn: false, clutch: false, tail: false, footDownThread: false, leverTop: false, holding: false, shuttleBad: false });
        steps = PH[p](); runStep();
      };
      const runStep = () => {
        let s = steps[stepIdx];
        while (s && s.auto && s.auto()) { stepIdx++; s = steps[stepIdx]; }
        if (!s) return;
        if (s.finish) { s.finish(); J.update(); T.save(); scores[phases[ph]] = T.clamp(sc, 0, 100); ph++; if (ph >= phases.length) return finish(); return startPhase(); }
        if (s.pre) s.pre();
        if (s.wheel) { st.turned = 0; st.backTurn = false; if (s.check()) { stepIdx++; return runStep(); } }
        const tg = s.focus || s.tap || null; cam(s.cam, 700, tg); setMark(s.focus || s.tap || (s.wheel ? ['volan'] : null)); if (s.thread) { mark.style.display = ''; } renderPanel();
      };
      const doStep = () => { const s = steps[stepIdx]; if (s.do) s.do(); J.update(); stepIdx++; runStep(); };
            T._m3 = { doStep: () => doStep(), cur: () => steps[stepIdx], ph: () => phases[ph] }; // test kancası
      const skipStep = () => { const s = steps[stepIdx]; if (s.onSkip) s.onSkip(); stepIdx++; runStep(); };

      // ---- panel ----
      const renderPanel = () => {
        const p = phases[ph]; const s = steps[stepIdx]; if (!s) return;
        const chips = phases.map((x, i) => `<span class="chip ${i < ph ? 'done' : i === ph ? 'on' : ''}">${T.PHASES[x]}</span>`).join('');
        const list = steps.filter((x) => !x.finish).map((x, i) => `<li class="${i < stepIdx ? 'done' : i === stepIdx ? 'on' : ''}">${x.t.replace(/<[^>]+>/g, '').split('.')[0]}</li>`).join('');
        L.setTask(`<div class="chips">${chips}</div><p>${s.t}</p>${s.thread ? `<p class="how">Geçilen: ${(st.visited || []).map((n) => ({ iplikKilavuzu: 'kılavuz', disk: 'gerginlik', yay: 'yay tutucu', kol: 'iplik kolu', kilavuz2: 'iğne mili kılavuzu' })[n]).join(' → ') || '—'}</p>` : ''}<details class="sheet"><summary>Adımlar</summary><ol class="olist">${list}</ol></details>`);
        L.controls.innerHTML = '';
        const row = T.h('div', { class: 'row' });
        if (s.wheel) L.controls.append(T.h('p', { class: 'how', html: 'Volanın üstüne kalemi ya da parmağını koyup <b>aşağı</b> sürükle (kendine doğru).' }), T.h('div', { class: 'row' }, T.h('span', { class: 'pill ' + (needleUp() ? 'g' : 'w'), text: 'İğne: ' + (needleUp() ? 'en üstte' : 'aşağıda') }), T.h('span', { class: 'pill ' + (takeUpTop() ? 'g' : 'w'), text: 'İplik kolu: ' + (takeUpTop() ? 'en üstte' : 'aşağıda') })));
        if (s.panel) PANELS[s.panel](row);
        if (s.thread) row.append(T.btn('Baştan', () => { st.visited = []; J.setThread(['makara']); renderPanel(); }, 'ghost'));
        if (s.skip) row.append(T.btn(s.skip, skipStep, 'ghost'));
        L.controls.append(row);
        L.controls.append(T.h('div', { class: 'row' }, T.btn('Kamera: genel', () => cam('front'), 'ghost small'), T.btn('Yakın', () => cam(s.cam, 700, s.focus || s.tap), 'ghost small')));
        const wk = { igne: 'igneTak', masura: 'masura', iplik: 'ipGecir', alt: 'ipGecir', bakim: 'bakim' }[p];
        if (wk) L.controls.append(T.btn('Usta defteri', () => { const w = T.wiki(wk); T.learn(wk); T.modal({ title: w.b, body: `<p>${w.m}</p>` }); }, 'ghost'));
      };
      const pedalBtn = (label, onTick, onStop) => {
        const b = T.h('button', { class: 'btn primary big', text: label }); let iv = null;
        const stop = () => { if (iv) { clearInterval(iv); iv = null; onStop && onStop(); } };
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); iv = setInterval(() => { if (onTick() === false) stop(); }, 50); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
        T.onUnmount(stop); return b;
      };
      const PANELS = {
        needlePick: (row) => {
          const cards = T.h('div', { class: 'cards' }, Object.keys(T.NEEDLES).map((id) => T.h('button', { class: 'card' + (st.needleSel === id ? ' on' : '') + (T.S.needles[id] ? '' : ' disabled'), onclick: () => { if (!T.S.needles[id]) { T.toast('Stokta yok; dükkândan al.', 'warn'); return; } st.needleSel = id; renderPanel(); } }, T.h('b', { text: T.NEEDLES[id].ad }), T.h('span', { text: T.NEEDLES[id].uygun }), T.h('small', { text: 'Stok: ' + (T.S.needles[id] || 0) }))));
          L.controls.append(cards, T.h('div', { class: 'lbl', text: 'İğnenin düz yüzü nereye bakacak?' }), T.seg([{ v: 'arka', l: 'Arkaya' }, { v: 'on', l: 'Öne' }], st.orient, (v) => { st.orient = v; }));
          row.append(T.btn('Seçtim', () => { if (!st.needleSel || !st.orient) { T.toast('İğne ve yön seç.', 'warn'); return; } doStep(); }, 'primary'));
          if (fab) L.controls.append(T.h('p', { class: 'muted', text: `Kumaş: ${fab.ad}. Kılavuz: genel dikişte 11/75–14/90; kalın kumaşta 14/90–16/100; streç ve sentetikte mavi uçlu (jarse) iğne dikiş atlamayı önler.` }));
        },
        wind1: (row) => {
          const bar = T.h('div', { class: 'bar' }, T.h('i', { style: `width:${Math.round((st.bobbinFill || 0) * 100)}%` }));
          L.controls.append(bar);
          row.append(pedalBtn('PEDAL', () => { st.bobbinFill = Math.min(0.12, (st.bobbinFill || 0) + 0.004); J.update(); bar.firstChild.style.width = Math.round(st.bobbinFill * 100) + '%'; T.beep(200, 0.02, 'sawtooth', 0.01); }, () => {}),
            T.btn('Ucu kes', () => { if ((st.bobbinFill || 0) < 0.07) { T.toast('Önce birkaç tur sar.', 'warn'); return; } st.tailCut = true; doStep(); }), T.btn('Kesmeden devam', () => { st.tail = true; doStep(); }, 'ghost'));
        },
        wind2: (row) => {
          const bar = T.h('div', { class: 'bar' }, T.h('i', { style: `width:${Math.round((st.bobbinFill || 0) * 100)}%` }));
          L.controls.append(bar);
          row.append(pedalBtn('PEDAL', () => { if (st.bobbinFill >= 1) return false; st.bobbinFill = Math.min(1, (st.bobbinFill || 0) + 0.012); J.update(); bar.firstChild.style.width = Math.round(st.bobbinFill * 100) + '%'; T.beep(200 + st.bobbinFill * 80, 0.02, 'sawtooth', 0.01); if (st.bobbinFill >= 1) { T.toast('Masura doldu; durdurucu sarmayı kesti.', 'good'); return false; } }, () => {}),
            T.btn('Bırak', () => { if ((st.bobbinFill || 0) < 0.4) { T.toast('Masura neredeyse boş.', 'warn'); return; } doStep(); }));
        },
        caseDir: (row) => {
          L.controls.append(T.h('p', { class: 'how', html: 'Masura mekiğinin açık tarafından bakıyorsun. İpliği çektiğinde masura hangi yöne dönmeli?' }));
          row.append(T.btn('Saat yönünde', () => { st.caseDir = 'ok'; doStep(); }), T.btn('Saat yönünün tersine', () => { st.caseDir = 'ters'; doStep(); }));
        },
        caseSlot: (row) => row.append(T.btn('Yarığa çek', () => { st.slot = true; doStep(); }, 'primary'), T.btn('Atla', () => { st.slot = false; doStep(); }, 'ghost')),
        caseSpring: (row) => row.append(T.btn('Yayın altından deliğe', () => { st.spring = true; doStep(); }, 'primary'), T.btn('Doğrudan bırak', () => { st.spring = false; doStep(); }, 'ghost')),
        caseHorn: (row) => row.append(T.btn('Boynuz girintide, tık sesi geldi', () => { st.horn = true; st.caseIn = true; doStep(); }, 'primary'), T.btn('İçeri ittim', () => { st.horn = false; st.caseIn = true; doStep(); }, 'ghost')),
        needleEye: (row) => {
          row.append(T.btn('Elle: önden arkaya', () => { st.visited.push('igne'); J.setThread(['makara', ...st.visited, 'igne']); doStep(); }, 'primary'));
          row.append(T.btn('İplik geçiriciyle', () => threaderMini()));
        },
        hold: (row) => row.append(T.btn('İpliği tuttum', () => { st.holding = true; doStep(); }, 'primary')),
        loop: (row) => row.append(T.btn('Hafifçe çek', () => doStep(), 'primary')),
        back: (row) => row.append(T.btn('Arkaya aldım', () => doStep(), 'primary'), T.btn('Ön tarafta bıraktım', () => { fault('ipOnde'); sc -= 10; doStep(); }, 'ghost')),
        shuttle: () => shuttleMini(),
        feed: () => feedMini(),
      };
      // iğne iplik geçirici mini adımları (kılavuz s.11)
      const threaderMini = () => {
        const seq = [
          ['İğneyi en üste al', () => needleUp()],
          ['Geçirici topuzunu sonuna kadar indir', () => { st.threader = true; J.update(); return true; }],
          ['Topuzu senden uzağa çevir (kanca iğne deliğinden arkadan çıkar)', () => true],
          ['İpliği kılavuzun etrafından kancanın altına dolandır', () => true],
          ['Topuzu kendine çevir ve yavaşça bırak: ilmek iğne deliğinden çıkar', () => { st.threader = false; J.update(); return true; }],
        ];
        let i = 0;
        const box = T.h('div', { class: 'pcbox' }); L.controls.prepend(box);
        const draw = () => {
          box.innerHTML = ''; box.append(T.h('div', { class: 'pchead', text: 'İğne iplik geçirici' }), T.h('ol', { class: 'olist', html: seq.map((x, k) => `<li class="${k < i ? 'done' : k === i ? 'on' : ''}">${x[0]}</li>`).join('') }));
          if (i < seq.length) box.append(T.btn(seq[i][0], () => { if (!seq[i][1]()) { L.say('İğne en üstte değil! Geçiricinin kancası iğneye çarpar. Önce volanla iğneyi yukarı al.', 'warn'); return; } i++; if (i >= seq.length) { st.visited.push('igne'); J.setThread(['makara', ...st.visited, 'igne']); T.toast('İplik iğne deliğinden geçti.', 'good'); doStep(); } else draw(); }, 'primary'));
        };
        draw();
      };
      // mekik yuvası yakın planı
      const shuttleMini = () => {
        const cv = T.h('canvas', { class: 'mini' }); cv.width = 560; cv.height = 360; const c = cv.getContext('2d');
        const S = { holders: [false, false], ring: true, shuttle: true, lint: [], shAng: T.rnd(30, 300), ringAng: T.rnd(40, 300), stage: 0 };
        for (let i = 0; i < 6 + Math.round(m.lint / 12); i++) S.lint.push({ a: T.rnd(0, 6.28), r: T.rnd(40, 95), s: T.rnd(6, 13) });
        const stages = ['Halka tutucularını aç (iki tırnağa dokun)', 'Çağanoz yuva halkasını çıkar', 'Çağanozu çıkar', 'Yuvayı fırçala (tüylerin üstünden geç)', 'Çağanozu ortadaki piminden tutup yerleştir: sürücüyle tam daire oluşmalı (döndür)', 'Halkayı tak: alttaki pim çentiğe otursun (döndür)', 'Tutucuları kapat'];
        const info = T.h('p', { class: 'how' });
        const ctrl = T.h('div', { class: 'row' });
        const draw = () => {
          c.fillStyle = '#26292d'; c.fillRect(0, 0, 560, 360); const cx = 280, cy = 180;
          c.fillStyle = '#5c636b'; c.beginPath(); c.arc(cx, cy, 130, 0, 7); c.fill(); c.fillStyle = '#3d4248'; c.beginPath(); c.arc(cx, cy, 108, 0, 7); c.fill();
          S.lint.forEach((l) => { if (l.s < 2) return; c.fillStyle = 'rgba(210,200,185,0.9)'; c.beginPath(); c.arc(cx + Math.cos(l.a) * l.r, cy + Math.sin(l.a) * l.r, l.s, 0, 7); c.fill(); });
          // sürücü (sabit) ve mekik
          c.strokeStyle = '#9aa3ad'; c.lineWidth = 10; c.beginPath(); c.arc(cx, cy, 88, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
          if (S.shuttle) { c.strokeStyle = '#d4d8dc'; c.lineWidth = 10; const a = S.shAng * Math.PI / 180; c.beginPath(); c.arc(cx, cy, 88, a + Math.PI * 0.85 - Math.PI * 0.85, a + Math.PI * 0.85 + Math.PI * 1.3 - Math.PI * 0.85); c.stroke(); c.fillStyle = '#d4d8dc'; c.beginPath(); c.arc(cx, cy, 14, 0, 7); c.fill(); }
          if (S.ring) { c.strokeStyle = '#b8bec4'; c.lineWidth = 8; c.beginPath(); c.arc(cx, cy, 122, 0, 7); c.stroke(); const ra = S.ringAng * Math.PI / 180 + Math.PI / 2; c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + Math.cos(ra) * 122, cy + Math.sin(ra) * 122, 6, 0, 7); c.fill(); }
          c.fillStyle = '#c8343a'; c.beginPath(); c.moveTo(cx - 8, cy + 136); c.lineTo(cx + 8, cy + 136); c.lineTo(cx, cy + 124); c.fill(); c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.fillText('çentik', cx + 12, cy + 140);
          [[-1, 0], [1, 1]].forEach(([sg, i]) => { const x = cx + sg * 140, y = cy - 40; c.save(); c.translate(x, y); c.rotate(S.holders[i] ? sg * 1.2 : 0); c.fillStyle = '#e1e4e7'; c.fillRect(-8, -30, 16, 40); c.restore(); });
        };
        cv.addEventListener('pointerdown', (e) => {
          const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) * 560 / r.width, y = (e.clientY - r.top) * 360 / r.height;
          if (S.stage === 0) { [[-1, 0], [1, 1]].forEach(([sg, i]) => { if (Math.hypot(x - (280 + sg * 140), y - 140) < 40) S.holders[i] = true; }); if (S.holders[0] && S.holders[1]) S.stage = 1; }
          else if (S.stage === 1 && Math.abs(Math.hypot(x - 280, y - 180) - 122) < 20) { S.ring = false; S.stage = 2; }
          else if (S.stage === 2 && Math.hypot(x - 280, y - 180) < 100) { S.shuttle = false; S.stage = 3; }
          else if (S.stage === 6) { [[-1, 0], [1, 1]].forEach(([sg, i]) => { if (Math.hypot(x - (280 + sg * 140), y - 140) < 40) S.holders[i] = false; }); if (!S.holders[0] && !S.holders[1]) done(); }
          scrubbing = S.stage === 3; upd();
        });
        let scrubbing = false;
        cv.addEventListener('pointermove', (e) => { if (!scrubbing || !(e.buttons || e.pressure)) return; const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) * 560 / r.width, y = (e.clientY - r.top) * 360 / r.height; S.lint.forEach((l) => { if (Math.hypot(280 + Math.cos(l.a) * l.r - x, 180 + Math.sin(l.a) * l.r - y) < l.s + 14) l.s = Math.max(0, l.s - 0.8); }); if (S.lint.every((l) => l.s < 2)) { S.stage = 4; S.shuttle = true; scrubbing = false; } upd(); });
        const upd = () => {
          draw(); info.innerHTML = `<b>${Math.min(S.stage + 1, 7)}/7:</b> ${stages[Math.min(S.stage, 6)]}`; ctrl.innerHTML = '';
          if (S.stage === 3) ctrl.append(T.btn('Fırçalamayı bitir', () => { st.lintLeft = S.lint.filter((l) => l.s >= 2).length * 4; S.stage = 4; S.shuttle = true; upd(); }, 'ghost'));
          if (S.stage === 4) ctrl.append(T.btn('↺', () => { S.shAng = (S.shAng - 15 + 360) % 360; upd(); }), T.btn('↻', () => { S.shAng = (S.shAng + 15) % 360; upd(); }), T.btn('Yerleştir', () => { S.shOk = S.shAng % 360 < 8 || S.shAng % 360 > 352; S.stage = 5; S.ring = true; upd(); }, 'primary'));
          if (S.stage === 5) ctrl.append(T.btn('↺', () => { S.ringAng = (S.ringAng - 15 + 360) % 360; upd(); }), T.btn('↻', () => { S.ringAng = (S.ringAng + 15) % 360; upd(); }), T.btn('Halkayı oturt', () => { S.ringOk = S.ringAng % 360 < 8 || S.ringAng % 360 > 352; S.stage = 6; upd(); }, 'primary'));
        };
        const done = () => { st.shuttleBad = !(S.shOk && S.ringOk); if (st.lintLeft == null) st.lintLeft = S.lint.filter((l) => l.s >= 2).length * 4; if (st.shuttleBad) L.say('Takıldı... (Bir şey ters gibi ama makine bilir.)'); else L.say('Çağanoz bölgesi tertemiz ve doğru takıldı.', 'good'); doStep(); };
        L.controls.prepend(T.h('div', { class: 'pcbox' }, T.h('div', { class: 'pchead', text: 'Çağanoz (yakın plan)' }), info, cv, ctrl));
        upd();
      };
      const feedMini = () => {
        const seq = ['İğneyi çıkar (vida gevşet)', 'Baskı ayağını çıkar (ayak tutucudaki kola bas)', 'İğne plakası vidasını sök', 'Plakayı kaldır', 'Besleme dişlerini fırçala', 'Plakayı yerine koy ve vidala', 'Ayağı tak (pim oluğa)', 'İğneyi tak: düz yüz arkaya, sonuna kadar, vidayı sık'];
        let i = 0; const box = T.h('div', { class: 'pcbox' });
        const draw = () => { box.innerHTML = ''; box.append(T.h('div', { class: 'pchead', text: 'Besleme dişi temizliği' }), T.h('ol', { class: 'olist', html: seq.map((x, k) => `<li class="${k < i ? 'done' : k === i ? 'on' : ''}">${x}</li>`).join('') }));
          if (i < seq.length) box.append(T.btn(seq[i], () => { i++; if (i === 1) { J.needleMesh.visible = false; } if (i === 2) J.foot.visible = false; if (i === 4) J.plate.visible = false; if (i === 6) J.plate.visible = true; if (i === 7) J.foot.visible = true; if (i === 8) J.needleMesh.visible = true; G.dirty = true; if (i >= seq.length) doStep(); else draw(); }, 'primary')); };
        draw(); L.controls.prepend(box);
      };

      const finish = () => {
        const vals = Object.values(scores); const score = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 100;
        T.gainXP('makine', score); T.save();
        resolve({ score, scores });
      };
      L.say(cfg.intro || 'Makineyi döndürmeden incele: parçalara dokununca adlarını söylerim. Adımlar sağda.');
      setTimeout(startPhase, 60);
    });
  };
})();
