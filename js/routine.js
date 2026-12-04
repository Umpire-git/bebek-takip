// Günlük rutin: öğünler, hatırlatıcılar ve "Bugün" akışı.
// Amaç: kayıt girilmeyen anlarda da gün boş görünmesin. Rutine göre beklenen adımlar
// "muhtemelen oldu" diye gösterilir ve tek dokunuşla onaylanır (kayıt est:true işaretlenir).
import { db, save, recs, addRec, delRec, per, mine, addTo, updateIn, delFrom, age } from './store.js';
import { predictSleep, predictFeed, routine, hmToMin } from './predict.js';
import { suppToday, medWindow, vaccinesDue, nextCheckup } from './calc.js';
import { on, openForm, toast, closeSheet } from './ui.js';
import { MIN, HOUR, DAY, startOfDay, dayKey, fmtTime, fmtDur, fmtDate, inDays, esc, pad } from './util.js';

const hourOf = (ts) => { const d = new Date(ts); return d.getHours() + d.getMinutes() / 60; };
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const hm = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(Math.round(min % 60))}`;

// --- Öğünler ---
export const MEAL_OPTS = [['breakfast', 'Kahvaltı'], ['lunch', 'Öğle'], ['dinner', 'Akşam'], ['snack', 'Ara öğün']];
const MEALS = [['breakfast', 'Kahvaltı', 8.5 * 60, 'wakeBreakfast'], ['lunch', 'Öğle yemeği', 12.5 * 60], ['dinner', 'Akşam yemeği', 18 * 60]];
export const mealByHour = (ts) => { const h = hourOf(ts); return h < 10.5 ? 'breakfast' : h < 15.5 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };
export const mealOf = (r) => r.meal || mealByHour(r.ts);
export const mealLabel = (k) => MEAL_OPTS.find((x) => x[0] === k)?.[1] || '';
export const tracksMeals = () => age().exactMonths >= 5.5 && (recs('solid').length > 0 || routine().breakfast);

// Her öğünün olağan saati: rutin (girildiyse) + son 14 günün kayıtları
function mealClock(k, def) {
  const R = routine(), user = hmToMin(R[k]);
  const s = recs('solid').filter((r) => r.ts > Date.now() - 14 * DAY && !r.est && mealOf(r) === k).map((r) => Math.round(hourOf(r.ts) * 60));
  const prior = user ?? def, n = s.length, kk = user != null ? 4 : 2;
  return n ? (n * median(s) + kk * prior) / (n + kk) : prior;
}
export function mealsToday() {
  const s0 = startOfDay(), today = recs('solid').filter((r) => r.ts >= s0);
  return MEALS.map(([k, l, def]) => {
    const at = s0 + mealClock(k, def) * MIN, done = today.filter((r) => mealOf(r) === k);
    return { k, l, at, done: done[done.length - 1] || null, n: done.length };
  });
}

// --- Hatırlatıcılar ---
export function remindersToday() {
  const now = Date.now(), s0 = startOfDay(), k = dayKey(), out = [];
  for (const r of mine('reminders')) {
    if (r.daily) { const m = hmToMin(r.daily); if (m == null) continue; out.push({ r, at: s0 + m * MIN, done: !!r.doneDays?.[k] }); }
    else if (r.at && !r.done && r.at < s0 + 7 * DAY) out.push({ r, at: r.at, done: false, later: r.at >= s0 + DAY });
  }
  return out.sort((a, b) => a.at - b.at).filter((x) => x.at > now - 2 * DAY);
}
const REM_FIELDS = [
  { k: 'text', l: 'Ne hatırlatayım?', t: 'text', req: true, ph: 'örn. D vitamini, krem sür, aşı randevusu' },
  { k: 'mode', l: 'Tekrar', t: 'chips', opts: [['daily', 'Her gün'], ['once', 'Bir kez']], def: 'daily' },
  { k: 'daily', l: 'Her gün saat', t: 'time' },
  { k: 'at', l: 'Bir kez: tarih ve saat', t: 'dt' },
];
function remForm(x) {
  openForm({
    title: x ? 'Hatırlatıcı' : 'Yeni hatırlatıcı', fields: REM_FIELDS,
    values: x ? { ...x, mode: x.daily ? 'daily' : 'once' } : { mode: 'daily', daily: '09:00', at: Date.now() + HOUR },
    onSave: (v) => {
      const d = { text: v.text, daily: v.mode === 'daily' ? v.daily || '09:00' : null, at: v.mode === 'once' ? v.at : null };
      if (d.at == null && !d.daily) { toast('Saat seçin'); return false; }
      x ? updateIn('reminders', x.id, d) : addTo('reminders', { ...d, doneDays: {} });
      toast('Hatırlatıcı kaydedildi ✓');
    },
    onDelete: x ? () => delFrom('reminders', x.id) : null,
  });
}
on('remAdd', () => remForm());
on('remEdit', (d) => remForm(mine('reminders').find((r) => r.id === d.id)));
on('remDone', (d) => {
  const r = mine('reminders').find((x) => x.id === d.id); if (!r) return;
  if (r.daily) { r.doneDays = r.doneDays || {}; const k = dayKey(); r.doneDays[k] ? delete r.doneDays[k] : (r.doneDays[k] = Date.now()); }
  else r.done = true;
  save(); toast('Tamamlandı ✓');
});

// --- Rutin ayarı ---
const ROUTINE_FIELDS = [
  { row: [{ k: 'wake', l: 'Sabah uyanış', t: 'time' }, { k: 'bed', l: 'Gece yatış', t: 'time' }] },
  { k: 'breakfast', l: 'Kahvaltı', t: 'time' }, { row: [{ k: 'lunch', l: 'Öğle', t: 'time' }, { k: 'dinner', l: 'Akşam', t: 'time' }] },
];
on('routineEdit', () => {
  const R = routine();
  openForm({
    title: 'Günlük rutin',
    intro: '<p class="small muted" style="margin-bottom:14px">Yaklaşık saatler yeterli. Kayıt girmediğiniz anlarda Pıtır günü bu rutine göre tamamlar; kayıt girdikçe bebeğinizin gerçek düzenini öğrenir.</p>',
    fields: ROUTINE_FIELDS, values: { wake: '07:00', bed: '20:00', breakfast: '08:30', lunch: '12:30', dinner: '18:00', ...R },
    onSave: (v) => { Object.assign(R, v); save(); toast('Rutin kaydedildi ✓'); },
  });
});

// --- Onaylar (tahmini kayıtlar) ---
on('okWake', (d) => {
  const wake = Number(d.at), bed = startOfDay(wake) - DAY + (hmToMin(routine().bed) ?? 20 * 60) * MIN;
  const r = addRec('sleep', { ts: bed, end: wake, est: true });
  toast(`Gece uykusu ${fmtTime(bed)}–${fmtTime(wake)} varsayıldı`, () => delRec(r.id));
});
on('okNap', (d) => { const r = addRec('sleep', { ts: Number(d.start), end: Number(d.end), est: true }); toast('Uyku eklendi ✓', () => delRec(r.id)); });
on('noNap', (d) => { const f = per('flags'); f.noNap = { [d.from]: 1 }; save(); toast('Tamam, uyumadı olarak not edildi'); });
on('okMeal', (d) => { const r = addRec('solid', { ts: Number(d.at), meal: d.k, est: true }); toast(`${mealLabel(d.k)} kaydedildi ✓`, () => delRec(r.id)); });
on('fixTime', (d) => { closeSheet(); import('./entry.js').then((m) => m.openRecord(d.type, null, d.type === 'solid' ? { meal: d.k, ts: Number(d.at) } : { ts: Number(d.start), end: Number(d.end) || undefined })); });
on('forgotWake', (d) => {
  const t = per('timers'); if (!t.sleep) return;
  const start = t.sleep.start, end = Number(d.at); delete t.sleep;
  addRec('sleep', { ts: start, end: Math.max(end, start + 10 * MIN) });
  toast(`Uyandı: ${fmtTime(end)} olarak kaydedildi`);
});

// --- Bugünün akışı: geçmiş (yapıldı / kaydedilmedi) + gelecek (plan) tek zaman çizgisinde ---
// Her öğe: { at, c, ic, t, s, st: done|miss|now|plan|late, btn }
export function dayFlow(ps = predictSleep()) {
  const now = Date.now(), s0 = startOfDay(), items = [];
  const add = (o) => items.push(o);

  // Uyanış
  const wakeDone = ps.plan.find((p) => p.kind === 'wake' && p.done);
  if (wakeDone) add({ at: wakeDone.start, c: 'sleep', ic: 'sun', t: 'Uyandı', s: 'Güne başladı', st: 'done' });
  else if (ps.assumedWake && ps.assumedWake < now - 10 * MIN) add({ at: ps.assumedWake, c: 'sleep', ic: 'sun', t: 'Uyandı mı?', s: 'Sabah kaydı yok · her zamanki saati', st: 'miss', btn: `<button class="go" data-act="okWake" data-at="${ps.assumedWake}">✓ Oldu</button><button class="go alt" data-act="fixTime" data-type="sleep" data-start="${ps.assumedWake - 10 * HOUR}" data-end="${ps.assumedWake}">Saat</button>` });

  // Uykular
  ps.plan.filter((p) => p.kind !== 'wake').forEach((p, i) => {
    const name = p.kind === 'night' ? (p.back ? 'Gece uykusuna dönüş' : 'Gece uykusu') : `${(p.idx ?? i) + 1}. uyku`;
    if (p.done) add({ at: p.start, c: 'sleep', ic: 'moon', t: name, s: `${fmtTime(p.start)}–${fmtTime(p.end)} · ${fmtDur(p.end - p.start)}`, st: 'done' });
    else if (p.assumed) add({ at: p.start, c: 'sleep', ic: 'moon', t: `${name} kaydedilmedi`, s: `Rutine göre ~${fmtTime(p.start)}–${fmtTime(p.end)}`, st: 'miss', btn: `<button class="go" data-act="okNap" data-start="${p.start}" data-end="${p.end}">✓ Uyudu</button><button class="go alt" data-act="fixTime" data-type="sleep" data-start="${p.start}" data-end="${p.end}">Saat</button><button class="go alt" data-act="noNap" data-from="${p.from}">Uyumadı</button>` });
    else if (p.live) add({ at: p.start, c: 'sleep', ic: 'moon', t: `${name} · uyuyor`, s: `${fmtTime(p.start)}’den beri · uyanış ~${fmtTime(p.end)}`, st: 'now' });
    else {
      const isNext = ps.next && !ps.asleep && Math.abs((ps.next.at ?? ps.next.start) - p.start) < MIN;
      add({ at: p.start, c: 'sleep', ic: 'moon', t: name, s: p.back ? 'Loş ışık, az uyaran' : p.kind === 'night' ? `Rutine ${fmtTime(p.start - 30 * MIN)} gibi başlayın` : `~${fmtDur(p.end - p.start)} · pencere ${fmtTime(p.from)}–${fmtTime(p.to)}`, st: isNext && ps.state === 'late' ? 'late' : 'plan', next: isNext, btn: isNext ? '<button class="go" data-act="sleepToggle">Uyudu</button>' : '' });
    }
  });

  // Öğünler
  if (tracksMeals()) for (const m of mealsToday()) {
    if (m.done) add({ at: m.done.ts, c: 'solid', ic: 'bowl', t: m.l, s: (m.done.foods || []).join(', ') || (m.done.est ? 'Yedi' : 'Kaydedildi'), st: 'done', btn: !(m.done.foods || []).length ? `<button class="go alt" data-act="rec" data-type="solid" data-id="${m.done.id}">Ne yedi?</button>` : '' });
    else if (m.at < now - 45 * MIN) add({ at: m.at, c: 'solid', ic: 'bowl', t: `${m.l} yedi mi?`, s: `Genelde ~${fmtTime(m.at)} · kayıt yok`, st: 'miss', btn: `<button class="go" data-act="okMeal" data-k="${m.k}" data-at="${m.at}">✓ Yedi</button><button class="go alt" data-act="fixTime" data-type="solid" data-k="${m.k}" data-at="${m.at}">Detay</button>` });
    else add({ at: m.at, c: 'solid', ic: 'bowl', t: m.l, s: m.at < now ? 'Şimdi' : `~${fmtTime(m.at)}`, st: 'plan', btn: `<button class="go" data-act="fixTime" data-type="solid" data-k="${m.k}" data-at="${Math.min(now, Math.max(m.at, now))}">Yedi</button>` });
  }

  // Süt beslenmesi (yalnızca sıradaki)
  const pf = predictFeed();
  if (pf) { const lf = recs(['breast', 'bottle'])[0]; add({ at: pf.at, c: 'feed', ic: lf?.type === 'bottle' ? 'bottle' : 'nurse', t: lf?.type === 'bottle' ? 'Biberon' : 'Emzirme', s: `Son: ${fmtTime(pf.last)} · genelde ${fmtDur(pf.gap * MIN)} arayla`, st: pf.due && now - pf.at > 30 * MIN ? 'late' : 'plan', btn: `<button class="go" data-act="${lf?.type === 'bottle' ? 'rec' : 'breastMenu'}" data-type="bottle">Başla</button>` }); }

  // Takviyeler, ilaçlar, hatırlatıcılar
  suppToday().forEach((x) => { const ok = x.given >= (x.perDay || 1); add({ at: null, c: 'care', ic: 'drop', t: esc(x.name), s: ok ? 'Bugün verildi' : esc(x.dose || 'Bugün verilecek'), st: ok ? 'done' : 'plan', btn: ok ? '' : `<button class="go" data-act="suppGive" data-name="${esc(x.name)}" data-dose="${esc(x.dose || '')}">Verildi</button>` }); });
  medWindow().filter((m) => m.nextAt > now - 2 * HOUR).forEach((m) => add({ at: m.nextAt, c: 'health', ic: 'pill', t: esc(m.name), s: m.nextAt > now ? 'Bu saatten önce tekrar verilmemeli' : 'Doz aralığı doldu', st: 'plan' }));
  remindersToday().filter((x) => !x.later).forEach(({ r, at, done }) => add({ at, c: 'brand', ic: 'flag', t: esc(r.text), s: done ? 'Yapıldı' : at < now ? 'Zamanı geldi' : 'Hatırlatıcı', st: done ? 'done' : at < now - 30 * MIN ? 'late' : 'plan', act: `data-act="remEdit" data-id="${r.id}"`, btn: done ? '' : `<button class="go" data-act="remDone" data-id="${r.id}">Tamam</button>` }));

  // Zamansız öğeleri şimdinin hemen sonrasına koy
  return items.map((x) => ({ ...x, sort: x.at ?? now + MIN })).sort((a, b) => a.sort - b.sort).filter((x) => x.sort >= s0 - 6 * HOUR);
}

// Bugünden sonraki günlerde yaklaşanlar (aşı, randevu, tek seferlik hatırlatıcı)
export function ahead() {
  const out = [];
  vaccinesDue().slice(0, 2).forEach((v) => out.push({ at: v.due, c: v.state === 'overdue' ? 'bad' : 'care', i: '💉', t: v.name, s: v.dose, go: 'hub/vaccines' }));
  const ck = nextCheckup();
  if (ck.upcoming) out.push({ at: ck.upcoming.ts, c: 'health', i: '🩺', t: ck.upcoming.title || 'Doktor randevusu', s: fmtDate(ck.upcoming.ts) + (ck.upcoming.time ? ' · ' + ck.upcoming.time : ''), go: 'hub/visits' });
  remindersToday().filter((x) => x.later).forEach(({ r, at }) => out.push({ at, c: 'brand', i: '🔔', t: r.text, s: `${fmtDate(at)} ${fmtTime(at)}`, rem: r.id }));
  return out.sort((a, b) => a.at - b.at).map((x) => ({ ...x, when: inDays(x.at) }));
}
export { db };
