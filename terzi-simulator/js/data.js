'use strict';
/* Kumaşlar, iğneler, dükkân, ansiklopedi, sınav soruları */
(function () {
  const T = window.T;

  // isi: ütü noktası (1 • naylon/ipek, 2 •• yün/ipek, 3 ••• pamuk, 4 •••• keten)
  T.FABRICS = {
    pamuk: { ad: 'Pamuklu poplin', en: 150, fiyat: 140, isi: 3, buhar: true, bez: false, igne: ['u80', 'u70'], kayma: 0.1, kalin: 1, esnek: false, tuylu: false, tebesir: ['kil', 'kalem', 'sabun'], renk: '#c9d6e3', desen: 'duz',
      not: 'Düzgün, kaymayan, dikmesi kolay bir dokuma. Başlangıç için ideal. Yıkamada %2-3 çekebilir, kesimden önce yıkanmalı.' },
    keten: { ad: 'Keten', en: 145, fiyat: 260, isi: 4, buhar: true, bez: false, igne: ['u90', 'u80'], kayma: 0.15, kalin: 1.3, esnek: false, tuylu: false, tebesir: ['kil', 'kalem', 'sabun'], renk: '#cbbd98', desen: 'keten',
      not: 'Çok kolay saçaklanır, kenarları mutlaka temizlenmeli. Yüksek ısı ve bol buhar ister. Kırışır.' },
    yun: { ad: 'Yün gabardin', en: 150, fiyat: 480, isi: 2, buhar: true, bez: true, igne: ['u90', 'u80'], kayma: 0.2, kalin: 1.6, esnek: false, tuylu: false, tebesir: ['sabun', 'kil'], renk: '#5d6474', desen: 'twill',
      not: 'Ütüyle şekil alır, terzinin en sevdiği kumaş. Doğrudan ütülenirse parlar; mutlaka ütü bezi kullan.' },
    ipek: { ad: 'İpek şifon', en: 140, fiyat: 650, isi: 1, buhar: false, bez: true, igne: ['u70'], kayma: 0.75, kalin: 0.5, esnek: false, tuylu: false, tebesir: ['sabun'], renk: '#efd3d6', desen: 'duz',
      not: 'Çok kaygandır, kesimde ve dikimde kayar. İnce iğne (70), kısa dikiş, bol toplu iğne ve teyel gerekir. Su lekesi bırakabilir: buhar yok.' },
    saten: { ad: 'Polyester saten', en: 150, fiyat: 180, isi: 1, buhar: false, bez: true, igne: ['u70', 'u80'], kayma: 0.55, kalin: 0.7, esnek: false, tuylu: false, tebesir: ['sabun', 'kalem'], renk: '#c8b7df', desen: 'parlak',
      not: 'Sentetik: yüksek ısıda erir. Kaygan; iğne izini gösterir, toplu iğneyi dikiş payına tak.' },
    jarse: { ad: 'Pamuklu jarse (örme)', en: 170, fiyat: 160, isi: 2, buhar: true, bez: false, igne: ['j90'], kayma: 0.25, kalin: 1, esnek: true, tuylu: false, tebesir: ['kalem', 'sabun'], renk: '#9db8a4', desen: 'orme',
      not: 'Örme kumaş esner ve saçaklanmaz. Yuvarlak uçlu (jarse) iğne ve esneyen dikiş (zikzak/overlok) gerekir; düz dikiş giyerken patlar.' },
    kot: { ad: 'Kot (denim)', en: 150, fiyat: 220, isi: 4, buhar: true, bez: false, igne: ['k100'], kayma: 0.05, kalin: 3, esnek: false, tuylu: false, tebesir: ['kil', 'kalem'], renk: '#3e5b82', desen: 'twill',
      not: 'Kalın ve sert. Kot iğnesi (100/16), uzun dikiş (3-3,5) ve yavaş hız ister. İnce iğne kırılır.' },
    kadife: { ad: 'Pamuklu kadife', en: 140, fiyat: 340, isi: 2, buhar: true, bez: true, igne: ['u80', 'u90'], kayma: 0.35, kalin: 1.8, esnek: false, tuylu: true, tebesir: ['sabun', 'kalem'], renk: '#7a2e3a', desen: 'kadife',
      not: 'Tüylü kumaş: tüm parçalar aynı yöne bakmalı, yoksa ışıkta farklı renkte görünür. Tüyler ezilmesin diye tersten, havlu üstünde ütülenir.' },
    dosemelik: { ad: 'Döşemelik pamuk-keten', en: 140, fiyat: 200, isi: 3, buhar: true, bez: false, igne: ['u90', 'k100'], kayma: 0.08, kalin: 2.2, esnek: false, tuylu: false, tebesir: ['kil', 'kalem'], renk: '#b78a5b', desen: 'keten',
      not: 'Kalın ve sağlam. 90 veya kalın iğne, 3 mm dikiş.' },
  };

  T.NEEDLES = {
    u70: { ad: 'Universal 70/10', kisa: '70 U', fiyat: 40, uygun: 'İnce kumaşlar: ipek, saten, şifon', kalin: 70 },
    u80: { ad: 'Universal 80/12', kisa: '80 U', fiyat: 40, uygun: 'Orta kalınlık: poplin, pamuk, kadife', kalin: 80 },
    u90: { ad: 'Universal 90/14', kisa: '90 U', fiyat: 40, uygun: 'Orta-kalın: keten, yün, döşemelik', kalin: 90 },
    j90: { ad: 'Jarse (yuvarlak uç) 90/14', kisa: '90 J', fiyat: 55, uygun: 'Örme kumaşlar: jarse, penye, likralı', kalin: 90, top: true },
    k100: { ad: 'Kot 100/16', kisa: '100 K', fiyat: 60, uygun: 'Kot, kanvas, kalın döşemelik', kalin: 100 },
  };

  T.SHOP = [
    { id: 'overlok', ad: 'Overlok makinesi (4 iplik)', fiyat: 4200, kat: 'Makine', aciklama: 'Kenarları keserek temizler. Zikzakla kenar temizlemeye göre çok daha düzgün ve hızlı; örme kumaşlarda dikiş de yapar. İplik geçirme sırası önemli!' },
    { id: 'sanayi', ad: 'Sanayi tipi düz makine', fiyat: 7500, kat: 'Makine', aciklama: 'Çok hızlı ve dikiş kalitesi yüksek (kalite +%8). Sadece düz dikiş yapar; zikzak ve ilik için ev makinesi hâlâ gerekir.' },
    { id: 'gizliAyak', ad: 'Gizli fermuar ayağı', fiyat: 180, kat: 'Ayak', aciklama: 'Gizli fermuarın dişlerini açarak dişin tam dibinden dikmeni sağlar. Normal fermuar ayağıyla gizli fermuar takılırsa fermuar görünür.' },
    { id: 'pistole', ad: 'Pistole ve eğri cetvel seti', fiyat: 280, kat: 'Kalıp', aciklama: 'Yaka, kol oyuntusu ve basen eğrilerini düzgün çizmeye yarar. Kalıpta eğri çizme toleransın artar.' },
    { id: 'doner', ad: 'Döner bıçak + kesim matı', fiyat: 650, kat: 'Kesim', aciklama: 'Uzun düz kesimlerde makastan hızlı ve düzgün. Hızlı keserken titreme az olur.' },
    { id: 'buhar', ad: 'Buhar kazanlı ütü', fiyat: 2300, kat: 'Ütü', aciklama: 'Güçlü ve sürekli buhar: ütü puanın +%6. Yünde şekil vermek çok kolaylaşır.' },
    { id: 'manken', ad: 'Ayarlanabilir terzi mankeni', fiyat: 1600, kat: 'Prova', aciklama: 'Provadan önce giysiyi mankende denersin: sorunlu bölgeler önceden işaretlenir.' },
    { id: 'kalem', ad: 'Terzi kalemi (silinebilir)', fiyat: 90, kat: 'Kesim', aciklama: 'İnce, keskin çizgi. Açık renk pamuk/jarse için iyi; ipekte iz bırakabilir.', chalk: true },
  ];

  T.CHALKS = {
    kil: { ad: 'Kil tebeşir (üçgen)', kalinlik: 0.25, not: 'Klasik terzi tebeşiri. Fırçayla silinir. İpekte leke yapabilir.' },
    sabun: { ad: 'Kuru sabun parçası', kalinlik: 0.2, not: 'Yün ve ipekte en güvenlisi: buharla iz bırakmadan kaybolur.' },
    kalem: { ad: 'Terzi kalemi', kalinlik: 0.12, not: 'En ince çizgi. Silinebilir mürekkep; sentetiklerde ütüyle kalıcı olabilir.' },
  };

  T.NAMES_F = ['Ayşe', 'Fatma', 'Zeynep', 'Elif', 'Hatice', 'Emine', 'Selin', 'Derya', 'Gülay', 'Sevgi', 'Nermin', 'Burcu', 'Esra', 'Merve', 'Şule', 'Tülay', 'Leyla', 'Aslı', 'Melek', 'Canan', 'Pınar', 'Yasemin', 'Hülya', 'Nur'];
  T.NAMES_M = ['Mehmet', 'Ahmet', 'Mustafa', 'Hasan', 'Ali', 'Murat', 'Kemal', 'Osman', 'Emre', 'Serkan', 'Burak', 'Halil', 'Yusuf', 'İsmail', 'Okan'];
  T.SURN = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Koç', 'Kurt', 'Özdemir', 'Polat', 'Erdem', 'Tekin'];

  // ---------------- Ansiklopedi (Usta Defteri) ----------------
  T.WIKI = [
    { id: 'duzboy', kat: 'Kumaş', b: 'Düz boy (çözgü yönü)', m: 'Kumaşın kenarına (kenar = selvedge, fabrika kenarı) paralel giden iplik yönü. En az esneyen ve en sağlam yöndür. Kalıptaki düz boy oku <b>her zaman</b> kumaş kenarına paralel yerleştirilir. 2–3 derece bile kaysa etek bacakta döner, pantolon yan dikişi öne kayar.' },
    { id: 'atki', kat: 'Kumaş', b: 'Atkı yönü (en)', m: 'Kenara dik, enine giden iplik. Düz boydan biraz daha esnektir.' },
    { id: 'verev', kat: 'Kumaş', b: 'Verev', m: 'Düz boya 45° açılı yön. Dokuma kumaş en çok bu yönde esner ve dökümlüdür. Biye (şerit) verevden kesilir, böylece eğrileri (kol oyuntusu, yaka) kırışmadan döner.' },
    { id: 'kenar', kat: 'Kumaş', b: 'Kumaş kenarı (selvedge)', m: 'Dokuma tezgâhında oluşan sıkı kenar. Daha sert dokunduğu için çeker; kalıplar kenarın 1–2 cm içine yerleştirilir.' },
    { id: 'kat', kat: 'Kumaş', b: 'Kumaş katı (kat yeri)', m: 'Kumaş ikiye katlanınca oluşan kıvrım. Simetrik parçalar (ön etek, ön beden) yarım çizilir ve ön ortası kat yerine konarak tek parça kesilir. Kat yerine dikiş payı eklenmez!' },
    { id: 'tuy', kat: 'Kumaş', b: 'Tüylü kumaş (hav)', m: 'Kadife, süet, kaşmir gibi kumaşlarda tüyler bir yöne yatar. Parçalar farklı yönlere konursa ışıkta iki farklı renk gibi görünür. Kural: tüm parçalar aynı yöne, genelde tüy aşağı bakacak şekilde.' },
    { id: 'olcuKural', kat: 'Ölçü', b: 'Ölçü almanın kuralları', m: 'Müşteri dik ve rahat durur, nefesini tutmaz. Mezura vücuda değer ama bastırmaz: altına bir parmak sığmalı. Çevre ölçüleri yere paralel alınır. Önce bele ince bir ip (bel ipi) bağlanır; böylece bütün boy ölçüleri aynı bel hattından alınır.' },
    { id: 'belIpi', kat: 'Ölçü', b: 'Bel ipi', m: 'Belin en ince yerine bağlanan ip. İp, vücudun doğal belini kendiliğinden bulur ve boy ölçülerinin (sırt boyu, bel–basen, etek boyu) hep aynı çizgiden alınmasını sağlar.' },
    { id: 'bolluk', kat: 'Kalıp', b: 'Bolluk payı', m: 'Vücut ölçüsüne eklenen hareket payı. Dar etekte basene toplam 4 cm, bele 1–2 cm eklenir. Bolluk olmasa müşteri oturamaz, yürüyemez. Bolluk dikiş payı değildir!' },
    { id: 'dikisPayi', kat: 'Kalıp', b: 'Dikiş payı', m: 'Dikiş çizgisi ile kesim çizgisi arasındaki pay. Tipik: yan dikiş 1,5 cm (sonradan bollaştırma payı), bel ve yaka 1 cm (eğri, kırpılacak), fermuarlı arka orta 2 cm, etek ucu 3–4 cm, kat yeri 0. Payı az bırakırsan provada salamazsın.' },
    { id: 'pens', kat: 'Kalıp', b: 'Pens', m: 'Kumaştaki fazlalığı üçgen şeklinde alarak düz kumaşa vücut kavisi veren dikiş. Uç (tepe) noktasına doğru incelir. Uçta geri dikiş yapılmaz, iplik düğümlenir; yoksa uçta kabarcık ve sertlik olur.' },
    { id: 'pensYeri', kat: 'Kalıp', b: 'Pens yerleşimi', m: 'Ön etek pensi kısa (8–10 cm) çünkü karın kavisi yüksektir; arka pens uzun (13–15 cm) çünkü kalça kavisi aşağıdadır. Karnı belirgin müşteride ön pens küçültülür, fark yan dikişe verilir.' },
    { id: 'belDusuk', kat: 'Kalıp', b: 'Arka bel düşüklüğü', m: 'Arka ortada bel 1 cm indirilir. Çoğu insanda bel arkadan hafif aşağı iner; indirilmezse arka belde yatay kırışıklık oluşur.' },
    { id: 'yanKavis', kat: 'Kalıp', b: 'Yan bel yükseltmesi', m: 'Yan dikişte bel yaklaşık 1–1,25 cm yükseltilir: kalça kavisi yan dikişi uzatır. Yükseltilmezse yan belde etek aşağı çöker.' },
    { id: 'pistole', kat: 'Alet', b: 'Pistole', m: 'Kalıpçının eğri cetveli. Yaka, kol oyuntusu ve kalça eğrileri onunla çizilir. Eğrinin uçları kesiştiği çizgilere dik olmalı ki kumaş birleşince sivri uç oluşmasın.' },
    { id: 'gonye', kat: 'Alet', b: 'Gönye', m: 'Dik açı cetveli. Kalıpta "dik indir" ve "dik çık" komutları gönyeyle yapılır.' },
    { id: 'tebesir', kat: 'Alet', b: 'Terzi tebeşiri', m: 'Kalıbı kumaşa çizmek için kullanılır. Kil tebeşir klasik; sabun yün ve ipekte iz bırakmaz; terzi kalemi en ince çizgiyi verir. Tebeşiri her kullanımdan önce kenarından sivrilt; kör tebeşir çizgiyi 3 mm kalınlaştırır.' },
    { id: 'toplu', kat: 'Alet', b: 'Toplu iğne ile sabitleme', m: 'Kalıp kumaşa toplu iğneyle tutturulmadan tebeşirlenirse kayar. İğneler dikiş payına, kesim hattına dik takılır. Kaygan kumaşta sık iğne gerekir.' },
    { id: 'makas', kat: 'Alet', b: 'Terzi makası', m: 'Uzun ağızlı, eğik saplı makas. Alt ağız masada kayar, kumaş kaldırılmaz. Ağzı sonuna kadar kapatma: ucu kumaşta tırtık yapar. Kâğıt kesme; ağzı körelir.' },
    { id: 'cit', kat: 'Kesim', b: 'Çıt', m: 'Kesim kenarına atılan 3–4 mm\'lik küçük çentik. Parçaların nereden birleşeceğini gösterir (pens ağzı, fermuar sonu, kalça hattı). Dikiş payını geçmemeli.' },
    { id: 'igneTak', kat: 'Makine', b: 'İğne takma', m: 'Ev makinesinde iğnenin düz yüzü <b>arkaya</b> bakar, uzun oluğu öne. İğne yuvasına sonuna kadar itilir, vida sıkılır. Ters ya da yarım takılan iğne dikiş atlar.' },
    { id: 'ipGecir', kat: 'Makine', b: 'Üst ipliği geçirme', m: 'Sıra: makara pimi → üst iplik kılavuzu → gerginlik diskleri (aşağı) → U dönüşü → iplik kolu (yukarı) → aşağı kanal → iğne mili kılavuzu → iğne deliği (önden arkaya). <b>Baskı ayağı kalkık olmalı</b> (diskler açılır, iplik araya oturur) ve iplik kolu en üstte olmalı (volanı kendine doğru çevir).' },
    { id: 'kusYuvasi', kat: 'Arıza', b: 'Kuş yuvası (alt tarafta iplik yumağı)', m: 'Kumaşın altında iplik birikmesi. Neredeyse hep <b>üst iplik</b> sorunudur: iplik gerginlik disklerine oturmamıştır (ayak inikken geçirilmiş) veya iplik kolundan geçmemiştir. Çözüm: üst ipliği ayak kalkıkken baştan geçir.' },
    { id: 'atlama', kat: 'Arıza', b: 'Dikiş atlama', m: 'Bazı ilmeklerin oluşmaması. Sebepler: yanlış iğne türü (örmede universal), ters/eksik takılmış iğne, kör iğne, çağanoz bölgesinde toz. İlk iş: iğneyi değiştir.' },
    { id: 'gerginlik', kat: 'Makine', b: 'İplik gerginliği', m: 'Ev makinelerinde normal değer 4 civarı. Üst gerginlik yüksekse alt iplik üste çıkar ve kumaş büzülür; düşükse üst iplik alta ilmek yapar. Doğru dikişte iki iplik kumaşın tam ortasında kilitlenir.' },
    { id: 'dikisBoyu', kat: 'Makine', b: 'Dikiş boyu', m: 'Normal dikiş 2,5 mm. İnce kumaş 2, kot/kalın 3–3,5. Teyel ve büzgü için en uzun (4–5). Çok kısa dikiş ince kumaşı keser, çok uzun dikiş zayıf olur.' },
    { id: 'geriDikis', kat: 'Makine', b: 'Geri dikiş (sağlamlama)', m: 'Dikişin başında ve sonunda 3–4 ilmek geri gidip tekrar ileri dikmek. Dikişin sökülmesini önler. Pens uçlarında ve kenara kadar devam eden overlokta yapılmaz.' },
    { id: 'koseDonme', kat: 'Makine', b: 'Köşe dönme', m: 'Köşeye gelince dur, <b>iğneyi kumaşa indir</b>, baskı ayağını kaldır, kumaşı iğne etrafında çevir, ayağı indir ve devam et. İğne yukarıdayken çevirirsen köşe yuvarlanır ya da kayar.' },
    { id: 'kilavuz', kat: 'Makine', b: 'Plaka kılavuz çizgileri', m: 'İğne plakasındaki çizgiler iğneden uzaklığı gösterir (1; 1,5; 2 cm...). Kumaş kenarını ilgili çizgide tutarsan dikiş payı kendiliğinden doğru olur. Gözün iğnede değil, kılavuz çizgisinde olmalı.' },
    { id: 'bakim', kat: 'Makine', b: 'Makine bakımı', m: 'Her 8–10 saat dikişte iğne plakası açılır, besleme dişleri ve çağanoz bölgesi fırçalanır. Janome 1522 kullanıcı tarafından yağlanmaz (kılavuz yağlama istemez). Çağanoz sökülüp temizlendikten sonra doğru takılmazsa makine takırdar ve sıkışır. İğne her 8 saatte bir değiştirilir.' },
    { id: 'masura', kat: 'Makine', b: 'Masura', m: 'Alt ipliğin sarıldığı küçük makara. %90 doldurulur; ağzına kadar dolarsa yuvaya sıkışır. Janome 1522’de masura önden takılan <b>masura mekiğine</b> konur: iplik çekildiğinde masura saat yönünde dönmeli, iplik mekiğin yarığından ve gerginlik yayının altından geçirilir, mekiğin boynuzu çağanoz yuvasındaki girintiye oturtulur.' },
    { id: 'overlok', kat: 'Makine', b: 'Overlok', m: 'Kenarı keserek iplikle sarar. 4 iplikli overlokta geçirme sırası: <b>alt lüper → üst lüper → sağ iğne → sol iğne</b>. Lüperler iğneden sonra geçirilirse ilmekler tutmaz. Örme kumaşta diferansiyel 1,5–2 yapılır ki kenar dalgalanmasın.' },
    { id: 'gizliFermuar', kat: 'Dikim', b: 'Gizli fermuar', m: 'Dışarıdan sadece ince bir dikiş gibi görünen fermuar. Etek dikilmeden önce, açık parçalara takılır. Gizli fermuar ayağı dişleri açar; dişin dibine kadar dikilir, fermuar sonu çıtında geri dikiş yapılır.' },
    { id: 'aciUtu', kat: 'Ütü', b: 'Ütü ile pres arasındaki fark', m: 'Terzi ütüyü kaydırmaz, <b>bastırır ve kaldırır</b>. Ütüyü sürtmek dikişi ve verevi esnetir, kumaşı çarpıtır. Önce parmakla açılır, sonra buharla pres yapılır.' },
    { id: 'utuIsi', kat: 'Ütü', b: 'Ütü ısıları', m: '• Sentetik/ipek (110 °C) — •• Yün/ipek (150 °C) — ••• Pamuk (200 °C) — •••• Keten (220 °C). Yün ve koyu kumaşa ütü bezi konur, yoksa parlar. Sentetik yüksek ısıda erir.' },
    { id: 'dikisUtu', kat: 'Ütü', b: 'Her dikişten sonra ütü', m: 'Altın kural: bir dikişi başka bir dikişle kesmeden önce ütüle. Önce dikişi olduğu gibi ütüle (ilmekler oturur), sonra aç ve ütüle.' },
    { id: 'gizliBaski', kat: 'El dikişi', b: 'Gizli baskı', m: 'Etek ucunun dışarıdan görünmeden elle tutturulması. İğne ana kumaştan sadece 1–2 iplik alır, sonra kıvrımın içinde 7–10 mm ilerler. Sık ve sıkı çekilirse dışarıdan çukurlar görünür.' },
    { id: 'teyel', kat: 'El dikişi', b: 'Teyel', m: 'Uzun, geçici el dikişi (1–1,5 cm). Kaygan kumaşları veya prova öncesi parçaları tutturur. Makine dikişinden sonra sökülür.' },
    { id: 'dugme', kat: 'El dikişi', b: 'Düğme dikme ve sap', m: 'Düğme kumaşa yapışık dikilmez: altına kibrit çöpü konur, 4–6 tur dikilir, çöp alınır ve ip düğmenin altında 5–6 kez sarılarak "sap" yapılır. Sap olmazsa düğme ilikten zor geçer ve kumaşı çeker.' },
    { id: 'provaOku', kat: 'Prova', b: 'Kırışıklıkları okumak', m: 'Kırışıklık sorunu işaret eder: <b>yatay çekme çizgileri</b> → o bölge dar. <b>Dikey sarkan kıvrımlar</b> → bol. <b>Çapraz çekmeler</b> → düz boy kaymış ya da denge bozuk. Etek ucu yer ile paralel değilse bel hattı ya da kalça dengesi yanlıştır.' },
    { id: 'salma', kat: 'Prova', b: 'Salma (bollaştırma)', m: 'Dar gelen giysi dikiş payından salınarak genişletilir. Her yan dikiş en fazla (dikiş payı − 0,7 cm) kadar salınabilir. Bu yüzden yan dikişte 1,5 cm pay bırakılır.' },
    { id: 'tadilatPaca', kat: 'Tadilat', b: 'Paça kısaltma', m: 'Müşteri giydiği ayakkabıyla ölçülür. Klasik pantolon: önde ayakkabıya hafif değer, arkada topuğun 1–2 cm üstü. Yeni ucun altına 4 cm kıvırma payı bırakılır, fazlası kesilir, kenar overloklanır ve gizli baskıyla tutturulur.' },
    { id: 'biye', kat: 'Dikim', b: 'Biye ile temizleme', m: 'Verev şeritle kol oyuntusu ve yaka kenarını temizleme. Biye eğriye hafif gergin dikilir ki yatsın. Dikiş payı kırpılır, biye içe çevrilip baskı yapılır.' },
    { id: 'lastik', kat: 'Dikim', b: 'Lastik tüneli', m: 'Lastik bel çevresinin ~%90\'ı kadar kesilir. Tünel lastik eninden 0,5–1 cm geniş olmalı. Çengelli iğneyle geçirilir, uçlar üst üste bindirilip zikzakla dikilir.' },
  ];
  T.wiki = (id) => T.WIKI.find((w) => w.id === id);

  // ---------------- Sınavlar ----------------
  T.QUIZ = {
    aletler: { ad: 'Terzi aletleri', q: [
      { s: 'Kalıpta kol oyuntusu gibi eğrileri çizmek için hangisi kullanılır?', a: ['Gönye', 'Pistole', 'Mezura', 'Rulet'], c: 1, w: 'Pistole eğri cetvelidir; gönye dik açı içindir.' },
      { s: 'Yün kumaşa çizgi çekerken iz bırakmayan en güvenli seçenek?', a: ['Tükenmez kalem', 'Kil tebeşir', 'Kuru sabun', 'Keçeli kalem'], c: 2, w: 'Sabun buharla kaybolur, lekelemez.' },
      { s: 'Terzi makasıyla neden kâğıt kesilmez?', a: ['Kâğıt kayar', 'Ağız körelir', 'Makas paslanır', 'Kural yok'], c: 1, w: 'Kâğıttaki lifler ağzı hızla köreltir; kalıp için ayrı makas kullan.' },
      { s: 'Kumaş keserken makasın alt ağzı ne yapmalı?', a: ['Havada durmalı', 'Masaya değip kaymalı', 'Kumaşı kaldırmalı', 'Fark etmez'], c: 1, w: 'Kumaş kaldırılırsa kayar ve kesim çarpılır.' },
      { s: 'Çıt (çentik) ne kadar derin atılır?', a: ['Dikiş payını geçecek kadar', '3-4 mm', '2 cm', 'Hiç atılmaz'], c: 1, w: 'Dikiş payını geçen çıt dikişten sonra delik olarak görünür.' },
      { s: 'Gönye ne işe yarar?', a: ['Dik açı çizmek', 'Eğri çizmek', 'Kumaş kesmek', 'Ütülemek'], c: 0, w: 'Kalıpta "dik indir / dik çık" adımları gönyeyle yapılır.' },
    ] },
    kumas: { ad: 'Kumaş ve yön', q: [
      { s: 'Kalıptaki düz boy oku neye paralel olmalı?', a: ['Kumaş kenarına', 'Kumaş katına dik', 'Verev yönüne', 'Fark etmez'], c: 0, w: 'Düz boy kenara paraleldir; sapma giysiyi döndürür.' },
      { s: 'Dokuma kumaş en çok hangi yönde esner?', a: ['Düz boy', 'Atkı', 'Verev (45°)', 'Hiçbiri'], c: 2, w: 'Verev, dokumanın en esnek yönüdür; biye bu yüzden verevden kesilir.' },
      { s: 'Kadife parçaları serilirken kural?', a: ['Parçalar zıt yönlere', 'Hepsi aynı yöne', 'Verevine', 'Fark etmez'], c: 1, w: 'Tüy yönü farklı olursa renk farklı görünür.' },
      { s: 'Ön etek neden kumaş katına yerleştirilir?', a: ['Kumaş tasarrufu ve simetri', 'Daha kolay dikilir', 'Esnesin diye', 'Kural değil'], c: 0, w: 'Yarım kalıp kat yerine konunca tek parça, tam simetrik kesilir.' },
      { s: 'Kat yerine konan kenara dikiş payı?', a: ['1 cm', '1,5 cm', 'Eklenmez', '4 cm'], c: 2, w: 'Kat yeri kesilmez, dikilmez; pay gerekmez.' },
      { s: 'Keten için doğru ütü ısısı?', a: ['•', '••', '•••', '••••'], c: 3, w: 'Keten en yüksek ısıyı ve bol buharı ister.' },
    ] },
    makine: { ad: 'Makine bilgisi', q: [
      { s: 'Üst iplik geçirilirken baskı ayağı nerede olmalı?', a: ['İnik', 'Kalkık', 'Fark etmez', 'Çıkarılmış'], c: 1, w: 'Ayak kalkıkken gerginlik diskleri açılır, iplik araya oturur.' },
      { s: 'Kumaşın altında iplik yumağı (kuş yuvası) çoğunlukla neden olur?', a: ['Alt iplik bitti', 'Üst iplik diske oturmamış', 'İğne kalın', 'Kumaş kalın'], c: 1, w: 'Kuş yuvası genelde üst iplik geçirme hatasıdır.' },
      { s: 'Ev makinesinde iğnenin düz yüzü nereye bakar?', a: ['Öne', 'Arkaya', 'Sola', 'Sağa'], c: 1, w: 'Düz yüz arkaya, uzun oluk öne.' },
      { s: 'Jarse (örme) kumaş için doğru iğne?', a: ['Universal 70', 'Kot 100', 'Yuvarlak uçlu jarse', 'Deri iğnesi'], c: 2, w: 'Yuvarlak uç ilmekleri kesmeden arasından geçer; aksi hâlde dikiş atlar.' },
      { s: 'Köşe dönerken iğne nerede olmalı?', a: ['Yukarıda', 'Kumaşın içinde (aşağıda)', 'Çıkarılmış', 'Fark etmez'], c: 1, w: 'İğne aşağıdayken kumaş iğne etrafında döner, köşe keskin olur.' },
      { s: 'Üst gerginlik çok düşükse ne olur?', a: ['Kumaş büzülür', 'Alt tarafta ilmekler', 'İğne kırılır', 'Dikiş atlar'], c: 1, w: 'Üst iplik gevşek kalır, alt tarafta ilmek yapar.' },
      { s: 'Overlokta doğru iplik geçirme sırası?', a: ['Sol iğne → sağ iğne → lüperler', 'Alt lüper → üst lüper → sağ iğne → sol iğne', 'Üst lüper → alt lüper → sol iğne → sağ iğne', 'Sıra önemsiz'], c: 1, w: 'Lüperler önce, alttan üste; sonra iğneler sağdan sola.' },
      { s: 'Masura ne kadar doldurulur?', a: ['%50', '~%90', 'Ağzına kadar', 'Taşacak kadar'], c: 1, w: 'Ağzına kadar dolu masura yuvaya sıkışır.' },
    ] },
    olcu: { ad: 'Ölçü alma', q: [
      { s: 'Çevre ölçüsü alınırken mezura?', a: ['Sıkıca bastırılır', 'Altına bir parmak sığacak kadar', 'Gevşek sarkar', 'Kıyafetin üstünden'], c: 1, w: 'Ne bastır ne sarkıt: vücuda değsin.' },
      { s: 'Basen nereden ölçülür?', a: ['Belin 10 cm altı', 'Kalçanın en dolgun yeri', 'Bel kemiği hizası', 'Diz üstü'], c: 1, w: 'Kalçanın en dolgun yerinden, yere paralel.' },
      { s: 'Sırt boyu hangi iki nokta arasıdır?', a: ['Omuz–bel', '7. boyun omuru–bel', 'Ense–basen', 'Boyun–göğüs'], c: 1, w: 'Ense kökündeki çıkıntılı omur (C7) ile bel ipi arası.' },
      { s: 'Bel ipi ne işe yarar?', a: ['Süs', 'Boy ölçülerini aynı hattan almak', 'Basen ölçmek', 'Müşteriyi rahatlatmak'], c: 1, w: 'Bel ipi doğal beli bulur ve referans olur.' },
      { s: 'Müşteri ölçü alırken nasıl durmalı?', a: ['Nefesini tutarak', 'Karnını içine çekerek', 'Rahat ve dik', 'Oturarak'], c: 2, w: 'Rahat duruş gerçek ölçüyü verir.' },
    ] },
    dikis: { ad: 'Dikiş ve bitirme', q: [
      { s: 'Pensin ucunda ne yapılır?', a: ['Geri dikiş', 'İplik düğümlenir', 'Overlok', 'Hiçbir şey'], c: 1, w: 'Uçta geri dikiş kabarcık yapar; düğüm atılır.' },
      { s: 'Yan dikişe neden 1,5 cm pay bırakılır?', a: ['Güzel görünsün', 'Provada salabilmek için', 'Overlok için', 'Gelenek'], c: 1, w: 'Dar gelirse salma payı lazım.' },
      { s: 'Gizli fermuar ne zaman takılır?', a: ['Etek bittikten sonra', 'Arka orta dikilmeden önce', 'Bel bandından sonra', 'Etek ucundan sonra'], c: 1, w: 'Gizli fermuar açık parçaya takılır, sonra altındaki dikiş kapatılır.' },
      { s: 'Biye hangi yönden kesilir?', a: ['Düz boy', 'Atkı', 'Verev', 'Kenar'], c: 2, w: 'Verev esnediği için eğrilere uyar.' },
      { s: 'Terzi ütüyü nasıl kullanır?', a: ['İleri geri kaydırır', 'Bastırıp kaldırır', 'Sadece buhar', 'Ütü kullanmaz'], c: 1, w: 'Kaydırmak kumaşı esnetir; pres yapılır.' },
      { s: 'Lastik boyu genelde?', a: ['Bel çevresi + 5 cm', 'Belin ~%90\'ı', 'Basen kadar', 'Belin yarısı'], c: 1, w: '%10 gerginlik beli tutar ama sıkmaz.' },
    ] },
    prova: { ad: 'Prova ve teşhis', q: [
      { s: 'Kalçada yatay çekme çizgileri neyi gösterir?', a: ['Bol', 'Dar', 'Uzun', 'Düz boy hatası'], c: 1, w: 'Yatay çekme = gerginlik = dar.' },
      { s: 'Dikey sarkan kıvrımlar neyi gösterir?', a: ['Bol', 'Dar', 'Kısa', 'Fermuar bozuk'], c: 0, w: 'Fazla kumaş aşağı sarkar.' },
      { s: 'Etek bacak etrafında dönüyorsa en olası sebep?', a: ['Kısa', 'Düz boy kaymış', 'Bel bol', 'İplik kalın'], c: 1, w: 'Düz boy kayması dönme yapar; sonradan düzeltilemez.' },
      { s: '1,5 cm pay bırakılmış yan dikiş en fazla ne kadar salınabilir?', a: ['1,5 cm', '0,8 cm', '3 cm', 'Salınamaz'], c: 1, w: '0,7 cm pay kalmalı: 1,5 − 0,7 = 0,8.' },
    ] },
  };
})();
