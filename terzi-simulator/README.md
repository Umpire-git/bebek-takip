# Terzi Atölyesi

iPad + Apple Pencil için terzilik simülasyonu. Ölçü almaktan kalıp çizmeye, kumaş serimi, tebeşir, kesim, makine hazırlığı, dikiş, el dikişleri, ütü ve provaya kadar terziliği uygulayarak öğretir.

## Nasıl oynanır

- **Kalem:** çizer, keser, diker, yönlendirir. Basınç da kullanılır: mezura gerginliği ve ütü bastırması.
- **Parmak:** kaydırır, iki parmakla yakınlaştırır. Dikişte sol el pedal, GERİ, AYAK ve İĞNE tuşlarını kullanır.
- Kalemin yoksa: Menü → Ayarlar → "Parmakla çiz".

### Modlar

- **Atölye (kariyer):** Babaannenden kalan dükkân. Her gün yeni siparişler gelir. Para, zaman, kira, ün ve rütbe (Çırak → Kalfa → Usta → Baş Usta) var.
- **Okul:** 25 ders ve sınav. Ücretsizdir, zaman harcamaz.
- **Usta defteri:** 44 maddelik terzilik ansiklopedisi. Öğrendiklerin işaretlenir.

### İstasyonlar

| İstasyon | Ne öğretir |
|---|---|
| Ölçü | Bel ipi, çevre ölçülerinde mezura gerginliği, boy ölçüleri, duruş gözlemi (karın, düşük omuz) |
| Kalıp | Formüllü adım adım çizim, gönye, pistole eğrileri, bolluk, pens, dikiş payı |
| Serim | Düz boy, kumaş katı, kenar şeridi, tüylü kumaş yönü, fire |
| Tebeşir | Toplu iğne (az iğne = kalıp kayar), tebeşir türü ile kumaş uyumu, pens ve çıt işaretleri |
| Kesim | Çizgiye sadakat, hız (tırtık), makas kaldırma, çıt atma |
| Makine | İğne seçimi ve yönü, masura sarma/yönü, 7 noktalı üst iplik, alt iplik, bakım ve yağ, overlok sırası |
| Dikiş | Pedal, geri dikiş, plaka kılavuzu, köşe dönme, eğri, pens ucu düğümü, fermuar ayağı, 4 adımlı ilik, gerginlik, kayan kumaş, toplu iğne |
| Arızalar | Kuş yuvası, iplik çıkması, masura sıkışması, iğne kırılması, dikiş atlama ve teşhis |
| El dikişi | Gizli baskı, teyel, saplı düğme, kopça, lastik geçirme, köşe kırpma, söküm |
| Ütü | Isı, buhar, ütü bezi; bastır-kaldır (kaydırma cezası), yanık/parlama |
| Prova | Kırışıklık okuma (yatay = dar, dikey = bol, çapraz = denge), salma, alma, kısaltma |

Hatalar birbirine taşınır: yanlış ölçü kalıba, kalıp ve kesim hatası provaya, dikiş payı seçimi salma payına yansır. Aynı işte üç kez 80 puan üstü alınca o adım için **ustalık kısayolu** açılır; böylece tekrar azalır.

### Giysiler ve işler

Kırlent kılıfı, lastikli etek, düz (kalem) etek, kolsuz bluz (temel beden kalıbı); tadilat işleri olarak paça kısaltma, fermuar değişimi, bel daraltma, ilik ve düğme.

## Çalıştırma

Derleme gerekmez. `index.html` dosyasını bir tarayıcıda aç ya da klasörü herhangi bir statik sunucuda yayınla (GitHub Pages olabilir). iPad'de Safari → Paylaş → **Ana Ekrana Ekle**.

`app.html` sayfanın gövdesidir. `./build.sh` bu dosyadan tam sayfa `index.html` üretir.

## Yapı

```
js/core.js        matematik, geometri, kayıt, arayüz, tuval (kalem/dokunma)
js/data.js        kumaşlar, iğneler, dükkân, ansiklopedi, sınavlar
js/garments.js    vücut modeli, müşteri üretimi, ölçüler, kalıp adımları (formüller), parçalar, dikim sıraları, prova bölgeleri
js/st_*.js        istasyonlar (ölçü, kalıp, serim/tebeşir/kesim, makine, dikiş, el, ütü, prova)
js/career.js      kariyer: sipariş, iş akışı, gün, para, dükkân
js/school.js      dersler, sınavlar, usta defteri
js/main.js        açılış ve menü
```

Bilgi katmanı (`data.js` ve `garments.js`) motordan bağımsız, saf veridir. Kalıp formülleri, dikiş payları, dikim sırası, arıza ve teşhis kuralları başka bir motora (Unity, Godot, Unreal) olduğu gibi taşınabilir. Kalıp formülleri bu proje için yazılmış sadeleştirilmiş bir sistemdir.

## Yol haritası

- Pantolon kalıbı (ön/arka ağ eğrisi, ütü çizgisi)
- Kol kalıbı ve kol takma, yakalar (gömlek yakası, şal yaka)
- Erkek ceketi: tela, kanvas, pad stitch, astar
- Örme kumaşlar için overlokla dikim; gelinlik/abiye (dantel, korse)
- Kalıbı 1:1 ölçekli PDF olarak yazdırma (gerçek hayatta dikmek için)
- 3D prova görünümü
