'use strict';
/* Açılış, menü, ayarlar */
(function () {
  const T = window.T;
  T.setBarTitle = (t) => { const e = T.$('#barTitle'); if (e) e.textContent = t; };

  const menu = () => {
    T.modal({ title: 'Menü', dismiss: true, body: T.h('div', { class: 'menu' },
      T.btn('Atölye', () => { close(); T.home(); }),
      T.btn('Okul (dersler)', () => { close(); T.school(); }),
      T.btn('Usta defteri', () => { close(); T.wikiScreen(); }),
      T.btn('Dükkân', () => { close(); T.shop(); }),
      T.btn('Geçmiş işler', () => { close(); history(); }),
      T.btn('Ayarlar ve kayıt', () => { close(); settings(); })),
    buttons: [{ label: 'Kapat', value: null }] });
    const close = () => { const w = document.querySelector('.mwrap:last-child'); if (w) w.remove(); };
  };
  const history = () => {
    const root = T.h('div', { class: 'home' }); const col = T.h('section', { class: 'col wide' });
    col.append(T.h('div', { class: 'eyebrow', text: 'Defter' }), T.h('h2', { text: `Teslim edilen işler (${T.S.done})` }));
    col.append(T.h('table', { class: 'tbl', html: '<tr><th>Gün</th><th>İş</th><th>Müşteri</th><th>Kalite</th><th>Ödeme</th></tr>' + T.S.history.map((h) => `<tr><td>${h.day}</td><td>${h.ad}</td><td>${h.musteri}</td><td>${h.q} ${T.stars(h.q)}</td><td>${T.money(h.pay)}</td></tr>`).join('') }));
    col.append(T.h('p', { class: 'muted', text: `Toplam ${T.S.stats.stitches.toLocaleString('tr-TR')} ilmek, ${T.fmt(T.S.stats.cm / 100, 1)} m dikiş.` }));
    col.append(T.h('div', { class: 'row' }, T.btn('Geri', T.home, 'primary')));
    root.append(col); T.mountHome(root); T.setBarTitle('Defter');
  };
  const settings = () => {
    const root = T.h('div', { class: 'home' }); const col = T.h('section', { class: 'col wide' });
    const tg = (lbl, key, desc) => { const cb = T.h('input', { type: 'checkbox', id: 'set-' + key }); cb.checked = !!T.S.settings[key]; cb.addEventListener('change', () => { T.S.settings[key] = cb.checked; T.save(); if (T.G3) T.G3.dirty = true; }); return T.h('label', { class: 'check' }, cb, T.h('span', { html: `<b>${lbl}</b><br><small>${desc}</small>` })); };
    const code = T.h('textarea', { class: 'savecode', id: 'savecode', rows: 4, placeholder: 'Kayıt kodu' });
    col.append(T.h('div', { class: 'eyebrow', text: 'Ayarlar' }), T.h('h2', { text: 'Ayarlar ve kayıt' }),
      tg('Parmakla çiz', 'finger', 'Apple Pencil yoksa aç: tek parmak çizer, iki parmak kaydırır/yakınlaştırır.'),
      tg('Ses', 'sound', 'Makine ve alet sesleri.'),
      tg('Piksel grafik', 'pixel', '3D sahneyi piksel sanat tarzında çizer (kâğıt ve kumaş net kalır). Daha hafif çalışır.'),
      T.h('h3', { class: 'gh', text: 'Kayıt yedeği' }), T.h('p', { class: 'muted', text: 'Oyun bu cihazda otomatik kaydedilir. Başka cihaza taşımak veya yedeklemek için kodu kopyala; yüklemek için kodu yapıştırıp "Yükle"ye bas.' }),
      code,
      T.h('div', { class: 'row' },
        T.btn('Kodu oluştur', () => { code.value = T.exportSave(); code.select(); try { navigator.clipboard.writeText(code.value).then(() => T.toast('Kopyalandı.', 'good'), () => {}); } catch (e) {} }),
        T.btn('Yükle', () => { try { T.importSave(code.value); T.toast('Kayıt yüklendi.', 'good'); T.home(); } catch (e) { T.toast('Kod geçersiz.', 'warn'); } }),
        T.btn('Sıfırdan başla', async () => { const v = await T.choice('Emin misin?', '<p>Tüm ilerleme silinir.</p>', [{ label: 'Vazgeç', value: 0, primary: true }, { label: 'Sil ve başla', value: 1 }]); if (v === 1) { T.S = T.defaultSave(); T.save(); boot(true); } }, 'danger')),
      T.h('div', { class: 'row' }, T.btn('Geri', T.home, 'primary')));
    root.append(col); T.mountHome(root); T.setBarTitle('Ayarlar');
  };

  const intro = async () => {
    await T.modal({ title: 'Babaannenin dükkânı', wide: true, body: `
      <p>Babaannen yıllarca bu mahallede terzilik yaptı. Dükkân artık senin: eski ama sağlam bir dikiş makinesi, bir ütü, bir makas ve bir rafta tebeşirler.</p>
      <p>Babaannenin çırağı <b>Nazmiye Usta</b> her gün uğrayıp sana yol gösterecek. Mahalleli de seni deniyor: önce küçük işler, ün kazandıkça daha zor siparişler.</p>
      <p class="muted">Kalemle çiz, kes, dik. Parmakla kaydır ve yakınlaştır. Kariyerde zaman ve para var; <b>Okul</b>'da ise her şeyi serbestçe deneyebilirsin.</p>` });
    const v = await T.choice('Nereden başlamak istersin?', '<p>Hiç makine kullanmadıysan önce Okul\'daki makine derslerini öneririm.</p>', [{ label: 'Okul: makine dersleri', value: 1, primary: true }, { label: 'Doğrudan atölye', value: 0 }]);
    T.S.introDone = true; T.save();
    if (v === 1) T.school(); else T.home();
  };

  let booted = false;
  const boot = (force) => {
    if (booted && force !== true) return; booted = true;
    const bar = T.$('#bar'); bar.innerHTML = '';
    bar.append(T.h('div', { class: 'brand' }, T.h('span', { class: 'logo', text: 'TERZİ ATÖLYESİ' }), T.h('span', { id: 'barTitle', class: 'btitle', text: '' })),
      T.h('div', { id: 'barStats', class: 'stats' }),
      T.h('div', { class: 'barbtns' }, T.btn('Okul', () => T.school(), 'ghost small'), T.btn('Atölye', () => T.home(), 'ghost small'), T.btn('Menü', menu, 'small')));
    T.updateBar();
    if (!T.S.introDone) { T.home(); intro(); } else T.home();
  };
  // iOS çift dokunma yakınlaştırmasını ve uzun basma menüsünü engelle
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  window.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') setTimeout(boot, 0);
})();
