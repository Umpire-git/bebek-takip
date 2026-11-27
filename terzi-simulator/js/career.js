'use strict';
/* KARİYER — dükkân, iş ilanları, iş akışı, gün döngüsü, alışveriş */
(function () {
  const T = window.T; const P = T.P;
  const RENT = 110;
  const HOURS = { olcu: 0.5, kalip: 1.4, serim: 0.4, tebesir: 0.5, kesim: 0.7, sew: 0.4, el: 0.4, utu: 0.2, prova: 0.5, makine: 0.3 };

  // ---------- iş üretimi ----------
  T.genJob = () => {
    const rank = T.rankIndex();
    const pool = Object.entries(T.GARMENTS).filter(([, g]) => g.rank <= rank);
    const weights = pool.map(([, g]) => (g.rank === rank ? 3 : 1.4));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0); let gid = pool[0][0];
    for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { gid = pool[i][0]; break; } }
    const G = T.GARMENTS[gid];
    const female = gid === 'paca' ? T.chance(0.5) : true;
    const name = (female ? T.pick(T.NAMES_F) + ' Hanım' : T.pick(T.NAMES_M) + ' Bey');
    const s = T.genBody(); const kumas = T.pick(G.kumas);
    const traits = [];
    if (T.chance(0.22)) traits.push('acele');
    if (T.chance(0.2)) traits.push('titiz');
    const kumasMusteri = !G.tadilat && T.chance(0.55);
    let pay = T.rint(G.pay[0], G.pay[1]); if (traits.includes('acele')) pay *= 1.3; if (traits.includes('titiz')) pay *= 1.2;
    const job = {
      id: 'j' + Date.now().toString(36) + Math.floor(Math.random() * 1000), gid, musteri: { ad: name, female }, body: s, kumas, traits,
      kumasMusteri, kumasBoyu: kumasMusteri ? Math.round((G.kumasMetre || 1.3) * 100 * T.rnd(0.92, 1.15)) : null,
      pay: Math.round(pay / 10) * 10, deadline: T.S.day + (traits.includes('acele') ? 1 : T.rint(2, 3)), istek: G.istek(),
      hem: G.meas && G.meas.includes('etekBoyu') ? T.pick(T.HEM_REQ) : null,
      paca: gid === 'paca' ? T.pick(T.PACA_REQ) : null,
      obj: gid === 'kirlent' ? { w: T.pick([40, 45, 50]), h: 0 } : null,
      stage: 0, results: {}, hours: 0,
    };
    if (job.obj) job.obj.h = T.chance(0.7) ? job.obj.w : T.pick([30, 35, 40]);
    return job;
  };
  const hydrate = (job) => { job.G = T.GARMENTS[job.gid]; job.B = T.makeBody(job.body); return job; };
  T.jobStages = (job) => {
    const G = T.GARMENTS[job.gid]; const st = [];
    if (G.meas && G.meas.length) st.push({ k: 'olcu', ad: 'Ölçü' });
    if (G.draft) st.push({ k: 'kalip', ad: G.tadilat ? 'Tebeşirle işaretleme' : 'Kalıp' });
    if (!G.tadilat) st.push({ k: 'serim', ad: 'Serim' }, { k: 'tebesir', ad: 'Tebeşir' });
    if (G.draft) st.push({ k: 'kesim', ad: 'Kesim' });
    st.push({ k: 'ops', ad: 'Dikim' });
    return st;
  };

  // ---------- zaman ----------
  T.addHours = (h) => { T.S.hour += h; T.save(); T.updateBar(); };
  const endDay = async (forced) => {
    const S = T.S; const lines = [`<li>Dükkân kirası ve giderler: <b>−${T.money(RENT)}</b></li>`];
    S.money -= RENT;
    if (S.job && S.job.deadline < S.day + 1) lines.push(`<li>${S.job.musteri.ad}'ın teslim günü geçti! Ücret düşecek.</li>`);
    S.day += 1; S.hour = 9; S.board = []; T.save();
    await T.modal({ title: forced ? 'Mesai bitti' : 'Günü kapattın', body: `<ul>${lines.join('')}</ul><p>Yeni gün: <b>${S.day}</b>. Kasada ${T.money(S.money)}.</p>${S.money < 0 ? '<p><b>Kasa ekside!</b> Borçla çalışıyorsun; işleri aksatma.</p>' : ''}` });
    T.home();
  };

  // 3D atölye arka planlı menü ekranı
  T.mountHome = (root) => {
    const on = T.G3 && T.G3.on();
    const bg = T.h('div', { class: 'bg3d' });
    const wrap = T.h('div', { class: 'homewrap' + (on ? '' : ' flat') }, bg, root);
    T.mount(wrap);
    if (on) { try { T.Atelier.showHome(bg); } catch (e) { console.error(e); wrap.classList.add('flat'); } }
  };
  // ---------- ANA DÜKKÂN EKRANI ----------
  T.home = () => {
    const S = T.S;
    if (S.boardDay !== S.day || !S.board.length) { S.board = [T.genJob(), T.genJob(), T.genJob()]; S.boardDay = S.day; T.save(); }
    const rank = T.RANKS[T.rankIndex()]; const nextRank = T.RANKS[T.rankIndex() + 1];
    const root = T.h('div', { class: 'home' });
    const left = T.h('section', { class: 'col' });
    const right = T.h('section', { class: 'col' });
    root.append(left, right);
    // aktif iş
    if (S.job) {
      const job = hydrate(S.job); const st = T.jobStages(job);
      left.append(T.h('div', { class: 'jobcard active' },
        T.h('div', { class: 'eyebrow', text: 'Tezgâhtaki iş' }), T.h('h2', { text: job.G.ad }),
        T.h('div', { class: 'meta', html: `${job.musteri.ad} · ${T.FABRICS[job.kumas].ad} · teslim: <b>${job.deadline <= S.day ? 'BUGÜN' : (job.deadline - S.day) + ' gün'}</b> · ${T.money(job.pay)}` }),
        T.h('div', { class: 'stages' }, st.map((x, i) => T.h('span', { class: 'chip ' + (i < job.stage ? 'done' : i === job.stage ? 'on' : ''), text: x.ad }))),
        T.h('div', { class: 'row' }, T.btn(job.stage === 0 ? 'İşe başla' : 'Devam et', () => runJob(), 'primary big'), T.btn('İşi bırak', async () => { const v = await T.choice('İşi bırak?', '<p>Müşteri gider, ünün düşer (−5).</p>', [{ label: 'Vazgeç', value: 0, primary: true }, { label: 'Bırak', value: 1 }]); if (v === 1) { S.rep = Math.max(0, S.rep - 5); S.job = null; T.save(); T.home(); } }, 'ghost'))));
    } else left.append(T.h('div', { class: 'jobcard empty' }, T.h('div', { class: 'eyebrow', text: 'Tezgâh boş' }), T.h('p', { text: 'Sağdaki siparişlerden birini kabul et.' })));
    // dükkân özeti
    const skills = T.h('div', { class: 'skills' }, Object.entries(T.SKILLS).map(([k, ad]) => T.h('div', { class: 'skill' }, T.h('span', { text: ad }), T.h('b', { text: 'Sv ' + T.level(k) }), T.h('div', { class: 'bar' }, T.h('i', { style: `width:${Math.round(T.levelProgress(k) * 100)}%` })))));
    left.append(T.h('div', { class: 'panelbox' }, T.h('div', { class: 'eyebrow', text: 'Terzi' }), T.h('h3', { text: `${rank.ad}${nextRank ? ` → ${nextRank.ad} için ${nextRank.rep - S.rep} ün` : ''}` }), skills));
    const m = S.machine; const issues = T.machineIssues();
    left.append(T.h('div', { class: 'panelbox' }, T.h('div', { class: 'eyebrow', text: 'Makine' }),
      T.h('p', { html: `${issues.length ? '<b>Hazır değil:</b> ' + issues.map((x) => T.PHASES[x]).join(', ') : 'Dikişe hazır.'} · İğne: ${m.needle ? T.NEEDLES[m.needle].kisa : '—'} · Masura: %${Math.round(m.bobbin * 100)} · Tüy: ${m.lint > 50 ? 'çok' : m.lint > 25 ? 'orta' : 'az'}` }),
      T.h('div', { class: 'row' }, T.btn('Makineyi hazırla', async () => { await T.stations.machine({ phases: issues.length ? issues : ['iplik', 'alt'] }); T.home(); }), T.btn('Bakım yap', async () => { await T.stations.machine({ phases: ['bakim'] }); T.addHours(0.5); T.home(); }, 'ghost'), m.needle ? T.btn('İğne değiştir', async () => { m.needle = null; m.threaded = false; m.bobbinUp = false; await T.stations.machine({ phases: ['igne', 'iplik', 'alt'] }); T.home(); }, 'ghost') : null,
        S.owned.overlok && !m.overlokThreaded ? T.btn('Overlok iplikleri', async () => { await T.stations.machine({ phases: ['overlok'] }); T.home(); }, 'ghost') : null)));
    // ilanlar
    right.append(T.h('div', { class: 'eyebrow', text: 'Bugünün siparişleri' }));
    S.board.forEach((jb, i) => {
      const G = T.GARMENTS[jb.gid];
      right.append(T.h('div', { class: 'jobcard' },
        T.h('div', { class: 'jhead' }, T.h('h3', { text: G.kisa }), T.h('b', { class: 'price', text: T.money(jb.pay) })),
        T.h('p', { class: 'quote', text: `“${jb.istek}”` }),
        T.h('div', { class: 'meta', html: `${jb.musteri.ad} · ${T.FABRICS[jb.kumas].ad}${jb.kumasMusteri ? ' (kumaş müşteriden, ' + T.fmt(jb.kumasBoyu / 100, 2) + ' m)' : G.tadilat ? '' : ' (kumaşı sen alacaksın)'} · teslim ${jb.deadline - S.day} gün · ${'●'.repeat(G.zorluk)}${'○'.repeat(5 - G.zorluk)}` }),
        jb.traits.length ? T.h('div', { class: 'tags' }, jb.traits.map((t) => T.h('span', { class: 'tag', text: t === 'acele' ? 'Acil' : 'Titiz müşteri' }))) : null,
        T.h('div', { class: 'row' }, T.btn(S.job ? 'Tezgâh dolu' : 'Kabul et', () => { if (S.job) return; S.job = jb; S.board.splice(i, 1); T.save(); T.toast('Sipariş alındı.', 'good'); T.home(); }, S.job ? 'disabled' : 'primary'))));
    });
    right.append(T.h('div', { class: 'row' }, T.btn('Dükkân / Alışveriş', shop), T.btn('Usta defteri', T.wikiScreen, 'ghost'), T.btn('Günü bitir', () => endDay(false), 'ghost')));
    T.mountHome(root);
    T.setBarTitle('Atölye');
  };

  // ---------- İŞ AKIŞI ----------
  const runJob = async () => {
    const S = T.S; const job = hydrate(S.job); const stages = T.jobStages(job);
    const save = () => { const { G, B, ...rest } = job; S.job = rest; T.save(); };
    try {
      while (job.stage < stages.length) {
        const k = stages[job.stage].k;
        if (S.hour >= 19) { await endDay(true); return; }
        if (k === 'olcu') {
          await introCustomer(job);
          const r = await T.stations.measure({ body: job.B, keys: job.G.meas, job, obs: !!job.G.obs, obj: job.obj });
          job.M = r.M; job.results.olcu = r.score; job.trueLen = job.hem ? job.B.waistH - (job.B.kneeH + job.hem.off) : null;
          T.gainXP('olcu', r.score); T.addHours(HOURS.olcu);
        } else if (k === 'kalip') {
          const r = await T.stations.draft({ garment: job.G, garmentId: job.gid, M: job.M || {}, job });
          job.P = r.P; job.V = r.V; job.C = r.C; job.draft = { pieces: r.pieces, lines: r.lines }; job.results.kalip = r.score;
          T.gainXP('kalip', r.score); T.addHours(HOURS.kalip);
        } else if (k === 'serim') {
          job.draft.pieces = rebuildPieces(job);
          const r = await T.stations.layout({ job }); job.lay = r; job.results.serim = r.score; job.grainMax = r.grainMax; job.napOk = r.napOk;
          if (r.cost) { S.money -= r.cost; T.toast(`Kumaş alındı: −${T.money(r.cost)}`); }
          T.gainXP('kesim', r.score * 0.5); T.addHours(HOURS.serim);
        } else if (k === 'tebesir') {
          job.draft.pieces = rebuildPieces(job);
          const lay = job.lay; // örnekler bellekte
          const r = await T.stations.chalk({ job, layout: lay }); job.chalk = r; job.results.tebesir = r.score; if (!r.chalkOk) job.chalkStain = true;
          T.gainXP('kesim', r.score * 0.5); T.addHours(HOURS.tebesir);
        } else if (k === 'kesim') {
          let r;
          if (job.G.tadilat) { const ln = (job.draft.lines || []).filter((l) => l.kind === 'kesim').map((l) => ({ pts: l.pts || [job.P[l.a], job.P[l.b]] })); const drawn = (job.draft.lines || []).map((l) => ({ kind: l.kind, pts: l.pts || [job.P[l.a], job.P[l.b]] })); r = await T.stations.cut({ job, lines: ln.length ? ln : [{ pts: [job.P.c, job.P.d] }], drawn }); }
          else r = await T.stations.cut({ job, layout: job.lay, chalk: job.chalk });
          job.cutOffset = r.signed; job.results.kesim = r.score; T.gainXP('kesim', r.score); T.addHours(HOURS.kesim);
          if (!job.G.tadilat) { delete job.lay; }
        } else if (k === 'ops') {
          const done = await runOps(job, save); if (!done) return;
        }
        job.stage++; save();
      }
      await deliver(job);
    } catch (e) { console.error(e); T.toast('Bir hata oluştu: ' + e.message, 'warn'); save(); T.home(); }
  };
  // serim/tebeşir yeniden başlarsa (sayfa yenilenmesi) parçaları kalıptan yeniden kur
  const rebuildPieces = (job) => {
    if (job.draft && job.draft.pieces && job.draft.pieces[0] && job.draft.pieces[0].cut) return job.draft.pieces;
    const pcs = job.G.pieces(job.P, job.V, job.C); pcs.forEach((pc) => { pc.edges.forEach((e) => { e.saChosen = e.sa; }); pc.cut = T.cutOutline(pc.edges.map((e) => ({ pts: e.pts, sa: e.sa }))); }); return pcs;
  };
  const introCustomer = async (job) => {
    const t = job.traits.includes('titiz') ? '<p><i>Titiz bir müşteri: kalite beklentisi yüksek.</i></p>' : '';
    let req = '';
    if (job.hem) req = `<p>Etek ucu: <b>${job.hem.ad}</b></p>`;
    if (job.paca) req = `<p>Paça boyu: <b>${job.paca.ad}</b></p>`;
    if (job.obj) req = '<p>Yastığın iç ölçüsünü almalısın.</p>';
    await T.modal({ title: job.musteri.ad, body: `<p class="quote">“${job.istek}”</p>${req}${t}` });
  };
  const opHours = (op) => HOURS[op.st] || 0.4;
  const runOps = async (job, save) => {
    const ops = job.G.ops(job);
    job.opIdx = job.opIdx || 0; job.sewOff = job.sewOff || {}; job.opScores = job.opScores || [];
    while (job.opIdx < ops.length) {
      if (T.S.hour >= 19) { save(); await endDay(true); return false; }
      const op = ops[job.opIdx]; let r;
      if (op.st === 'sew') {
        // makine hazırlığı
        const kenarOv = op.makine === 'kenar' && T.S.owned.overlok;
        if (kenarOv && !T.S.machine.overlokThreaded) { await T.stations.machine({ phases: ['overlok'], fabric: job.kumas }); T.addHours(HOURS.makine); }
        if (!kenarOv) {
          let issues = T.machineIssues();
          const m = T.S.machine; const fab = T.FABRICS[job.kumas];
          if (m.needle && !fab.igne.includes(m.needle) && !job.needleAsked) { job.needleAsked = true; const v = await T.choice('İğne kontrolü', `<p>Makinede <b>${T.NEEDLES[m.needle].ad}</b> takılı. Kumaş: ${fab.ad}. İğne değiştirmek ister misin?</p>`, [{ label: 'Değiştir', value: 1, primary: true }, { label: 'Böyle devam', value: 0 }]); if (v === 1) { m.needle = null; m.threaded = false; m.bobbinUp = false; issues = T.machineIssues(); } }
          if (m.lint > 70 && !job.lintAsked) { job.lintAsked = true; T.toast('Makine tıkırdıyor... bakım zamanı gelmiş olabilir.', 'warn'); }
          if (issues.length) { await T.stations.machine({ phases: issues, fabric: job.kumas }); T.addHours(HOURS.makine); }
        }
        r = await T.stations.sew({ op, job });
        if (r.redo) { T.addHours(0.2); if (r.fix && r.fix.length) { await T.stations.machine({ phases: r.fix, fabric: job.kumas, intro: 'Arızayı gider, sonra dikişe baştan başla.' }); T.addHours(HOURS.makine); } save(); continue; }
        if (op.fit && op.fit.seam) job.sewOff[op.fit.seam] = r.signed;
      } else if (op.st === 'el') r = await T.stations.hand({ op, job });
      else if (op.st === 'utu') r = await T.stations.press({ op, job });
      else if (op.st === 'prova') { r = await T.stations.fit({ job, tadilat: !!op.tadilat }); job.fit = { score: r.fitScore, zones: r.zones.map((z) => ({ ad: z.ad, final: z.final })) }; job.results.prova = r.score; T.addHours(r.hours || 0); }
      job.opScores.push({ ad: op.ad, st: op.st, score: r.score });
      T.addHours(opHours(op));
      job.opIdx++; save();
    }
    return true;
  };
  const deliver = async (job) => {
    const S = T.S; const res = job.results; const ops = job.opScores || [];
    const parts = [];
    ['olcu', 'kalip', 'serim', 'tebesir', 'kesim'].forEach((k) => { if (res[k] != null) parts.push({ w: k === 'kalip' ? 1.5 : 1, v: res[k] }); });
    ops.forEach((o) => parts.push({ w: o.st === 'sew' ? 1.6 : o.st === 'prova' ? 2.5 : 1, v: o.score }));
    let q = parts.reduce((s, p) => s + p.w * p.v, 0) / parts.reduce((s, p) => s + p.w, 0);
    const notes = [];
    if (job.grainMax > 2) { q -= 8; notes.push('Düz boy kaymış: giysi giyildikçe dönüyor.'); }
    if (job.napOk === false) { q -= 10; notes.push('Kadife parçalarda tüy yönü farklı: renk tonu farklı görünüyor.'); }
    if (job.chalkStain) { q -= 6; notes.push('Tebeşir izi kumaşta kaldı.'); }
    q = T.clamp(q, 0, 100);
    const late = S.day > job.deadline; const titiz = job.traits.includes('titiz');
    let mult = 0.35 + (q / 100) * 0.85; if (titiz && q < 75) mult *= 0.75; if (late) mult *= 0.7;
    const pay = Math.round(job.pay * mult / 10) * 10;
    let dRep = Math.round((q - 55) / 7) + (late ? -3 : 0) + (titiz && q >= 80 ? 3 : 0);
    S.money += pay; S.rep = Math.max(0, S.rep + dRep); S.done++;
    S.history.unshift({ day: S.day, ad: job.G.kisa, musteri: job.musteri.ad, q: Math.round(q), pay }); S.history = S.history.slice(0, 30);
    const reaction = q >= 88 ? 'Ellerinize sağlık! Herkese sizi önereceğim.' : q >= 72 ? 'Çok güzel olmuş, teşekkür ederim.' : q >= 55 ? 'İdare eder... Bir dahakine daha dikkatli olun.' : 'Bu böyle mi olacaktı? Parasının hepsini vermem.';
    const prevRank = T.rankIndex();
    S.job = null; T.save();
    await T.modal({ title: 'Teslim · ' + T.grade(q), wide: true, body: `<p class="quote">“${reaction}”</p><p>Kalite: <b>${Math.round(q)}</b> ${T.stars(q)} · Ödeme: <b>${T.money(pay)}</b>${late ? ' (geç teslim)' : ''} · Ün: <b>${dRep >= 0 ? '+' : ''}${dRep}</b></p>${notes.length ? '<ul>' + notes.map((x) => `<li>${x}</li>`).join('') + '</ul>' : ''}<table class="tbl small"><tr><th>Aşama</th><th>Puan</th></tr>${Object.entries(res).map(([k, v]) => `<tr><td>${k}</td><td>${Math.round(v)}</td></tr>`).join('')}${ops.map((o) => `<tr><td>${o.ad}</td><td>${Math.round(o.score)}</td></tr>`).join('')}</table>` });
    const nr = T.rankIndex(); if (nr > prevRank) await T.modal({ title: 'Terfi: ' + T.RANKS[nr].ad + '!', body: `<p>Nazmiye Usta: "Artık sana ${nr === 1 ? 'lastikli etek, fermuar ve bel daraltma işleri' : nr === 2 ? 'düz etek siparişleri' : 'bluz ve beden kalıbı işleri'} de gelecek. Eline sağlık."</p>` });
    T.home();
  };

  // ---------- DÜKKÂN ----------
  const shop = () => {
    const S = T.S;
    const L = T.h('div', { class: 'home' });
    const col = T.h('section', { class: 'col wide' });
    col.append(T.h('div', { class: 'eyebrow', text: 'Malzemeci' }), T.h('h2', { text: 'Dükkân · Kasa ' + T.money(S.money) }));
    const grid = T.h('div', { class: 'shopgrid' });
    T.SHOP.forEach((it) => {
      const owned = it.chalk ? S.chalk[it.id] : S.owned[it.id];
      grid.append(T.h('div', { class: 'jobcard' }, T.h('div', { class: 'jhead' }, T.h('h3', { text: it.ad }), T.h('b', { class: 'price', text: owned ? 'Sende var' : T.money(it.fiyat) })), T.h('p', { text: it.aciklama }),
        owned ? null : T.btn('Satın al', () => { if (S.money < it.fiyat) { T.toast('Kasada yeterli para yok.', 'warn'); return; } S.money -= it.fiyat; if (it.chalk) S.chalk[it.id] = true; else S.owned[it.id] = true; T.save(); T.toast(it.ad + ' alındı.', 'good'); shop(); }, 'primary')));
    });
    Object.entries(T.NEEDLES).forEach(([id, n]) => {
      grid.append(T.h('div', { class: 'jobcard' }, T.h('div', { class: 'jhead' }, T.h('h3', { text: n.ad + ' (3\'lü)' }), T.h('b', { class: 'price', text: T.money(n.fiyat) })), T.h('p', { text: n.uygun + ' · Stok: ' + (S.needles[id] || 0) }),
        T.btn('Satın al', () => { if (S.money < n.fiyat) { T.toast('Para yetmiyor.', 'warn'); return; } S.money -= n.fiyat; S.needles[id] = (S.needles[id] || 0) + 3; T.save(); shop(); }, 'primary')));
    });
    col.append(grid, T.h('div', { class: 'row' }, T.btn('Atölyeye dön', T.home, 'primary')));
    L.append(col); T.mountHome(L); T.setBarTitle('Dükkân');
  };
  T.shop = shop;
})();
