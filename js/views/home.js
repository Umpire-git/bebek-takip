// Bugün: uyku tahmini, "sırada ne var" akışı, tek dokunuşla kayıt, öneriler ve günün özeti
import { baby, per, recs, last } from '../store.js';
import { age, dayStats, suppToday, vaccinesDue, nextCheckup, leapInfo, medWindow } from '../calc.js';
import { predictSleep, predictFeed, CONF, routine } from '../predict.js';
import { dayFlow, ahead } from '../routine.js';
import { insights } from '../insights.js';
import { recRow } from '../entry.js';
import { sec, insightHTML, empty } from '../ui.js';
import { icon } from '../icons.js';
import { esc, fmtTime, fmtDur, ago, inDays, HOUR, MIN, DAY, round1, fmtDate, startOfDay, rangeTxt, clamp } from '../util.js';

export const babyHeader = (b = baby()) => `<div class="top">
  <button class="avatar" data-act="go" data-to="settings" aria-label="Profil">${b.gender === 'F' ? '👧' : '👦'}</button>
  <div class="grow"><h1 class="ell">${esc(b.name)}</h1><div class="muted small">${age().text} · ${age().weeks}. hafta</div></div>
  <button class="icon-btn" data-act="go" data-to="settings" aria-label="Ayarlar">⚙️</button></div>`;

export const confDots = (c) => `<span class="conf" title="${CONF[c]}">${[1, 2, 3].map((i) => `<i class="${i <= { low: 1, mid: 2, high: 3 }[c] ? 'on' : ''}"></i>`).join('')}</span>`;
export const napName = (p) => (p.kind === 'night' ? (p.back ? 'Gece uykusuna dönüş' : 'Gece uykusu') : p.idx != null ? `${p.idx + 1}. gündüz uykusu` : 'Sıradaki uyku');
const rel = (ts) => { const d = ts - Date.now(); return d > 0 ? `${fmtDur(d)} sonra` : d > -2 * MIN ? 'şimdi' : `${fmtDur(-d)} gecikti`; };

function ring(p, win, mid) {
  const C = 2 * Math.PI * 42, pp = clamp(p, 0, 1);
  const w = win ? `<circle class="win" cx="50" cy="50" r="42" stroke-dasharray="${(clamp(win[1], 0, 1) - clamp(win[0], 0, 1)) * C} ${C}" stroke-dashoffset="${-clamp(win[0], 0, 1) * C}"/>` : '';
  return `<div class="ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/>${w}<circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pp)}"/></svg><div class="mid"><div>${mid}</div></div></div>`;
}

function hero(ps) {
  const now = Date.now(), n = ps.next;
  if (ps.empty) {
    return `<div class="hero"><div class="top-row"><div class="grow"><div class="lbl">Merhaba</div><div class="big" style="font-size:30px">Uykuyu kaydedin</div><div class="hint">Bebeğiniz uyuduğunda ve uyandığında dokunun; birkaç kayıttan sonra uyku saatlerini tahmin etmeye başlarım.</div></div></div>
      <div class="predict">${icon('clock')}<div>Bu yaşta ideal uyanıklık aralığı <b>${rangeTxt(ps.norm.wake)}</b></div></div>
      <div class="actions"><button class="hbtn" data-act="sleepToggle">🌙 Uyudu</button><button class="hbtn alt" data-act="rec" data-type="sleep">Elle gir</button></div></div>`;
  }
  if (ps.asleep) {
    const total = Math.max(1, n.at - ps.since), left = n.at - now;
    const nx = ps.plan.find((p) => !p.done && !p.live);
    return `<div class="hero asleep"><div class="top-row"><div class="grow"><div class="lbl">Uyuyor</div><div class="big"><span data-since="${ps.since}" data-fmt="dur">${fmtDur(now - ps.since)}</span></div><div class="hint">Uyudu: ${fmtTime(ps.since)}</div></div>
      ${ring((now - ps.since) / total, null, left > 2 * MIN ? `<b>${fmtTime(n.at)}</b>uyanış` : '<b>☀️</b>her an')}</div>
      <div class="predict">${icon('sun')}<div>${left > 2 * MIN ? `Tahmini uyanış <b>≈ ${fmtTime(n.at)}</b> · ${fmtDur(left)} sonra` : 'Olağan süresini doldurdu, <b>her an uyanabilir</b>'}${confDots(n.conf)}${nx ? `<br><span style="opacity:.85">Sonra: ${napName(nx)} ≈ ${fmtTime(nx.start)}</span>` : ''}</div></div>
      ${ps.forgot ? `<div class="predict">${icon('alert')}<div><b>Sayaç açık mı kaldı?</b> Uyku olağandan çok uzun sürüyor. Uyandıysa saatini onaylayın.</div></div>` : ''}
      <div class="actions">${ps.forgot ? `<button class="hbtn" data-act="forgotWake" data-at="${ps.forgot.at}">~${fmtTime(ps.forgot.at)}’de uyandı</button><button class="hbtn alt" data-act="sleepToggle">Şimdi</button>` : '<button class="hbtn" data-act="sleepToggle">☀️ Uyandı</button>'}<button class="hbtn alt" data-act="sleepEditStart">Düzenle</button></div></div>`;
  }
  const span = Math.max(1, n.to - ps.since), awake = now - ps.since;
  const st = ps.state, mins = Math.round((n.at - now) / MIN);
  const mid = st === 'late' ? '<b>Geç</b>kaldı' : st === 'now' ? '<b>Şimdi</b>ideal' : `<b>${mins >= 60 ? `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}` : mins + ' dk'}</b>kaldı`;
  const title = { early: `${napName(n)} <b>≈ ${fmtTime(n.at)}</b>`, soon: `${napName(n)} yaklaşıyor · <b>${fmtTime(n.at)}</b>`, now: `<b>Uyku penceresi açık</b> · ${fmtTime(n.from)}–${fmtTime(n.to)}`, late: `<b>Uyku zamanı geçti</b> · ideal ${fmtTime(n.from)}–${fmtTime(n.to)}` }[st];
  const sub = { early: `Pencere ${fmtTime(n.from)}–${fmtTime(n.to)}${n.dur ? ` · ~${fmtDur(n.dur * MIN)} uyur` : ''}`, soon: 'Ortamı loşlaştırın, sakin bir geçiş başlatın', now: 'Uyku işaretleri: esneme, göz ovuşturma, dalgın bakış', late: 'Aşırı yorulmuş olabilir; uyarıları azaltıp hemen yatırın' }[st];
  return `<div class="hero s-${st}"><div class="top-row"><div class="grow"><div class="lbl">Uyanık</div><div class="big"><span data-since="${ps.since}" data-fmt="dur">${fmtDur(awake)}</span></div><div class="hint">${ps.assumed.length || ps.assumedWake ? `~${fmtTime(ps.since)}’den beri · tahmini` : `Son uyanış: ${fmtTime(ps.since)}`}</div></div>
    ${ring(awake / span, [(n.from - ps.since) / span, 1], mid)}</div>
    <div class="predict">${icon('moon')}<div>${title}${confDots(n.conf)}<br><span style="opacity:.85">${sub}</span></div></div>
    <div class="actions"><button class="hbtn" data-act="sleepToggle">🌙 Uyudu</button><button class="hbtn alt" data-act="go" data-to="hub/sleep">Uyku planı</button></div></div>`;
}

// Bugünün uyku şeridi: gerçekleşen (dolu), süren (yanıp sönen) ve tahmin edilen (taralı) uykular
export function planStrip(ps) {
  const s0 = startOfDay(), pos = (ts) => clamp(((ts - s0) / DAY) * 100, 0, 100);
  const blk = (a, b, cls) => (b > s0 && a < s0 + DAY ? `<i class="${cls}" style="left:${pos(a).toFixed(2)}%;width:${Math.max(0.6, pos(b) - pos(a)).toFixed(2)}%"></i>` : '');
  const done = dayStats(Date.now()).blocks.map(([a, b]) => blk(a, b, '')).join('');
  const pred = ps.plan.filter((p) => !p.done && p.kind !== 'wake').map((p) => (p.live ? blk(Math.max(Date.now(), p.start), p.end, 'p') : blk(p.start, p.end || p.start + (ps.model.nightMin || 600) * MIN, 'p'))).join('');
  const m = ps.model, hm = (x) => `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(Math.round(x % 60)).padStart(2, '0')}`;
  const learned = m.samples.days >= 3 && !m.newborn;
  return `<div class="plan24">${done}${pred}<em style="left:${pos(Date.now()).toFixed(2)}%"></em></div><div class="day24-ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    <p class="tiny muted" style="margin-top:8px">${learned ? `Kendi düzeni: uyanış ~${hm(m.wakeClock)} · ${m.typicalN} gündüz uykusu · yatış ~${hm(m.bedClock)}` : 'Taralı alanlar tahmindir; kayıt arttıkça bebeğinizin kendi düzenine göre keskinleşir.'}</p>`;
}

// "Bugün" akışı: olanlar ✓, kaydedilmeyenler "oldu mu?", sıradakiler plan olarak
function flow(ps) {
  const now = Date.now(), items = dayFlow(ps);
  if (!items.length) return '';
  // Geçmiş: tamamlananların son 3'ü + kaydedilmeyenlerin hepsi (kronolojik); sonra "şimdi" çizgisi ve sıradakiler
  const isPast = (x) => (x.st === 'done' || x.st === 'miss') && (x.at == null || x.at <= now);
  const pastAll = items.filter(isPast), rest = items.filter((x) => !isPast(x));
  const done = pastAll.filter((x) => x.st === 'done'), keep = new Set(done.slice(-3));
  const past = done, shownPast = pastAll.filter((x) => x.st === 'miss' || keep.has(x));
  const row = (x) => `<div class="f c-${x.c} st-${x.st}${x.next ? ' nx' : ''}" ${x.act || ''}><span class="tm">${x.at ? fmtTime(x.at) : '•'}<small>${x.st === 'done' ? '✓' : x.st === 'miss' ? 'kayıt yok' : x.st === 'now' ? 'şimdi' : x.at && x.at - now > MIN ? fmtDur(x.at - now) : x.at ? (x.st === 'late' ? 'gecikti' : 'şimdi') : 'bugün'}</small></span><span class="tile sm">${icon(x.ic)}</span><span class="grow"><div class="t">${x.t}</div><div class="s">${x.s}</div>${x.btn && x.st === 'miss' ? `<div class="btns">${x.btn}</div>` : ''}</span>${x.btn && x.st !== 'miss' ? x.btn : ''}</div>`;
  return `${sec('Bugün', '<button data-act="remAdd">＋ Hatırlatıcı</button>')}<div class="list flow">
    ${past.length > keep.size ? `<button class="f more" data-act="go" data-to="log"><span class="tm">…</span><span class="grow s">${past.length - keep.size} tamamlanan adım daha</span></button>` : ''}
    ${shownPast.map(row).join('')}${rest.length ? '<div class="nowline"><span>Şimdi ' + fmtTime(now) + '</span></div>' : ''}${rest.slice(0, 8).map(row).join('')}</div>`;
}

// "Bir sıkıntı var mı?" — tek bakışta cevap
function concern(list) {
  const prob = list.filter((x) => (x.c === 'bad' || x.c === 'warn') && x.pri >= 40 && !(x.go === 'hub/sleep' && x.c !== 'bad'));
  if (!prob.length) {
    const d = dayStats(Date.now());
    const bits = [d.solidN && `${d.solidN} öğün`, d.feeds && `${d.feeds} süt beslenmesi`, d.sleepMs && `${round1(d.sleepMs / HOUR)} sa uyku`, d.diapers && `${d.diapers} bez`].filter(Boolean);
    return `<div class="okcard"><span class="ic">✓</span><div class="grow"><div class="t">Bir sıkıntı görünmüyor</div><div class="s">${bits.length ? `Bugün: ${bits.join(' · ')}` : 'Kayıtlara göre her şey yolunda'}</div></div><button class="lnk" data-act="aiInsights">Analiz ›</button></div>`;
  }
  return `<div class="stack-sm">${prob.slice(0, 2).map(insightHTML).join('')}${prob.length > 2 ? `<button class="lnk" style="padding:4px 2px" data-act="aiInsights">+${prob.length - 2} konu daha ›</button>` : ''}</div>`;
}

function timersHTML() {
  const t = per('timers'), now = Date.now(); let h = '';
  if (t.breast) {
    const b = t.breast, ms = (s) => b[s] + (b.side === s ? now - b.since : 0);
    const clock = (s) => `<span ${b.side === s ? `data-since="${b.since}" data-plus="${b[s]}"` : ''}>${String(Math.floor(ms(s) / 60000)).padStart(2, '0')}:${String(Math.floor((ms(s) % 60000) / 1000)).padStart(2, '0')}</span>`;
    h += `<div class="timer c-feed" style="flex-wrap:wrap"><span class="pulse"></span><div class="grow"><div class="b">Emzirme sürüyor</div><div class="small muted">Başlangıç ${fmtTime(b.start)}${b.side ? '' : ' · duraklatıldı'}</div></div>
      <button class="btn sm" data-act="breastDone">Bitir</button><button class="btn sm ghost" data-act="breastCancel" aria-label="İptal">✕</button>
      <div class="two" style="width:100%"><button class="btn ${b.side === 'L' ? '' : 'ghost'}" data-act="breastStart" data-side="L">Sol · ${clock('L')}</button><button class="btn ${b.side === 'R' ? '' : 'ghost'}" data-act="breastStart" data-side="R">Sağ · ${clock('R')}</button></div></div>`;
  }
  if (t.tummy) h += `<div class="timer c-play"><span class="pulse"></span><div class="grow"><div class="b">Karın üstü zamanı</div></div><span class="clock" data-since="${t.tummy.start}">–</span><button class="btn sm" data-act="tummyToggle">Bitir</button></div>`;
  return h ? `<div class="stack-sm">${h}</div>` : '';
}

// Alışkanlıklardan türeyen tek dokunuşluk kısayollar
function shortcuts() {
  const out = [], lb = last('bottle');
  if (lb?.ml) out.push(`<button class="c-feed" data-act="quickBottle" data-ml="${lb.ml}" data-kind="${lb.kind || 'formula'}"><span class="tile">${icon('bottle')}</span>${lb.ml} ml ${lb.kind === 'milk' ? 'anne sütü' : lb.kind === 'water' ? 'su' : 'mama'}</button>`);
  out.push(`<button class="c-diaper" data-act="quickDiaper" data-kind="wet"><span class="tile">${icon('diaper')}</span>Islak bez</button>`, `<button class="c-diaper" data-act="quickDiaper" data-kind="dirty"><span class="tile">${icon('diaper')}</span>Kirli bez</button>`);
  if (age().exactMonths < 9 && !per('timers').tummy) out.push(`<button class="c-play" data-act="tummyToggle"><span class="tile">${icon('move')}</span>Karın üstü başlat</button>`);
  out.push(`<button class="c-growth" data-act="rec" data-type="growth"><span class="tile">${icon('ruler')}</span>Ölçüm</button>`, `<button class="c-note" data-act="rec" data-type="note"><span class="tile">${icon('note')}</span>Not</button>`);
  return `<div class="short">${out.join('')}</div>`;
}

const QUICK = [['breastMenu', 'nurse', 'Emzir', 'feed'], ['rec:bottle', 'bottle', 'Biberon', 'feed'], ['rec:solid', 'bowl', 'Ek gıda', 'solid'], ['diaperMenu', 'diaper', 'Bez', 'diaper'], ['rec:temp', 'thermo', 'Ateş', 'health'], ['rec:med', 'pill', 'İlaç', 'health'], ['rec:care', 'lotion', 'Bakım', 'care'], ['addMenu', 'plus', 'Tümü', 'brand']];
const quick = () => `<div class="quick">${QUICK.map(([act, i, l, c]) => { const [a, type] = act.split(':'); return `<button class="c-${c}" data-act="${a}" ${type ? `data-type="${type}"` : ''}><span class="tile">${icon(i)}</span>${l}</button>`; }).join('')}</div>`;

function upcoming() {
  const items = ahead().map((x) => `<button class="item c-${x.c}" ${x.rem ? `data-act="remEdit" data-id="${x.rem}"` : `data-act="go" data-to="${x.go}"`}><span class="tile sm">${x.i}</span><span class="grow"><div class="t">${esc(x.t)}</div><div class="s">${esc(x.s || '')}</div></span><span class="badge">${x.when}</span></button>`);
  const lp = leapInfo();
  if (lp.current) items.push(`<button class="item c-play" data-act="go" data-to="hub/leaps"><span class="tile sm">⚡</span><span class="grow"><div class="t">Gelişim atağı: ${esc(lp.current.name)}</div><div class="s ell">${esc(lp.current.signs)}</div></span></button>`);
  return items.length ? `${sec('Önümüzdeki günler')}<div class="list">${items.join('')}</div>` : '';
}

function todayStats() {
  const d = dayStats(Date.now());
  const cell = (v, k, sub = '') => `<div class="stat"><div class="v num">${v}</div><div class="k">${k}</div><div class="d">${sub}</div></div>`;
  return `<div class="stats">
    ${cell(d.feeds, 'Beslenme', [d.breastN && `${d.breastN} emzirme`, d.bottleMl && `${d.bottleMl} ml`].filter(Boolean).join(' · ') || '&nbsp;')}
    ${cell(d.sleepMs ? round1(d.sleepMs / HOUR) + '<small> sa</small>' : '0', 'Uyku', d.naps ? `${d.naps} gündüz uykusu` : '&nbsp;')}
    ${cell(d.diapers, 'Bez', d.diapers ? `${d.wet} ıslak · ${d.dirty} kirli` : '&nbsp;')}
    ${cell(d.solidN, 'Ek gıda', d.tummyMin ? `${d.tummyMin} dk karın üstü` : '&nbsp;')}</div>`;
}

export function render() {
  const all = insights(), rs = recs().slice(0, 5), ps = predictSleep();
  const tips = all.filter((x) => !(x.c === 'bad' || x.c === 'warn')).slice(0, 2);
  const R = routine();
  return `${babyHeader()}
  <div class="cols"><div class="stack">${hero(ps)}${timersHTML()}
    ${quick()}${shortcuts()}
    <div>${sec('Bir sıkıntı var mı?')}${concern(all)}</div>
    <div>${flow(ps)}</div></div>
  <div>${!R.wake ? `<button class="card row" style="width:100%;text-align:left;margin-top:14px" data-act="routineEdit"><span class="tile c-brand">${icon('clock')}</span><span class="grow"><div class="b">Günlük rutini girin</div><div class="small muted">Uyanış, öğün ve yatış saatleri. Kayıt girmeyi unuttuğunuzda günü buna göre tamamlarım.</div></span>›</button>` : ''}
  ${upcoming()}
  ${ps.empty ? '' : `${sec('Uyku haritası', '<button data-act="go" data-to="hub/sleep">Uyku planı ›</button>')}<div class="card">${planStrip(ps)}${ps.basis[0] && !/öğrenildi/.test(ps.basis[0]) ? `<p class="small" style="margin-top:6px">💡 ${esc(ps.basis[0])}</p>` : ''}</div>`}
  ${tips.length ? `${sec('Öneriler', '<button data-act="go" data-to="ai">Asistana sor ›</button>')}<div class="stack-sm">${tips.map(insightHTML).join('')}</div>` : ''}
  ${sec('Bugünün özeti', '<button data-act="go" data-to="stats">Analiz ›</button>')}${todayStats()}
  ${sec('Son kayıtlar', '<button data-act="go" data-to="log">Tümü ›</button>')}
  ${rs.length ? `<div class="list">${rs.map((r) => recRow(r, true)).join('')}</div>` : `<div class="card">${empty('🍼', 'Henüz kayıt yok. Yukarıdaki düğmelerle ilk kaydı ekleyin.')}</div>`}</div></div>
  <p class="disc">Tahminler kayıtlarınıza, rutininize ve yaş ortalamalarına dayanır; “tahmini” işaretli kayıtlar sizin onayınızla eklenmiştir. Pıtır tıbbi tavsiye yerine geçmez.</p>`;
}
