# Küçük fotoğraf boyları ve yükleme sırası · Kavram özeti

* **Author:** Mustafa Kocaman
* **Date:** 2026-12-28

## Overview

**Hipotez** · Akışa küçük, detaya orta boy fotoğraf gönderilir ve ilk görünen fotoğraf önce yüklenir. Detaydaki fotoğrafa dokununca mevcut 1600 px açılır. Böylece K9 geçer, kullanıcının görmesi gereken ayrıntılar kaybolmaz.

**Sonuç** · Hipotezin yönü doğru, kapsamı kanıttan geniş. Yedi inceleyici de aynı başlangıcı önerdi: önce yükleme sırası, sonra akış ve detay için **tek** ek boy, 1600 px için ayrı erişim. Sahip bu kapsamı onayladı.

**Ölçümden sonra** · Uzun kenarı 640 px, kalite 75 olan tek boy K9’u iki ekranda da geçti (2036 ve 2080 ms). Yükleme sırasını değiştirmek gerekmedi. Bu fotoğraflar sentetik. Sahibin altı görselinde 800 px de geçti (1840 ve 1820 ms) ve ayrıntıyı daha iyi korudu. Öneri 800 px, dosya yaklaşık 65 KB’ı aşarsa 640 px. Tablo [pilot kaydında](docs/PILOT_READINESS.md#k9-ölçümü).

- **Karşı görüş hız açısından doğrulandı.** Tek boy yetiyor, ikinci boyu gerektiren bir ölçüm yok.
- **Fotoğraf boyu yalnız çekileni korur.** Bağlantı noktası, ölçek veya fark kadrajda yoksa hiçbir boy bunu geri getirmez.

**İnceleme** · `egm-design`, `egm-codebase-details`, `egm-zoom-out`, `egm-comprehension`, `egm-implementation-readiness`, `egm-structural` ve `egm-inventive-catalyst` çalıştı, hepsi rapor verdi. İnceleyiciler ölçüm yapmadı. Aşağıda **hesap** denen sayılar eski ölçümlerden türetildi. Sonraki ölçüm şunları değiştirdi:

| İnceleme iddiası | Ölçüm |
|---|---|
| Asıl sorun yükleme sırası olabilir (1) | Yalnız 1600 px’te etkili: 9372 → 4184 ms, yine bütçenin üstünde. 720 ve 640 px’te fark yok. |
| 960 px bugünkü sırayla kalır (1) | Doğru: akış 2976, detay 2856 ms. |
| Boy genişliğe göre tanımlanmalı (4) | Yanlış: 720 px genişliğinde dikey fotoğraf 2900 ms. Uzun kenar ölçü alınmalı. |
| Dikey fotoğraf detayda metni kaydırır (5) | Görülmedi: CLS 0,0005. Listeden açılan pencerede de kayma yok, çünkü aynı fotoğraf önbellekten geliyor. |
| Yazı tipleri fotoğrafla yarışıyor (1) | Doğru: engellenince 720 px detayda yaklaşık 480 ms kazandı. |

## Analysis

### 1. Engel · Asıl sorun yalnız boyut değil, yükleme sırası olabilir

Test hattı 1,6 Mbit/sn, yani tek fotoğrafta KB başına yaklaşık 5 ms (`frontend/e2e/performance.spec.ts:20`).

| Ekran | Fotoğraf başına her ek KB’nin LCP’ye etkisi (hesap) | Olası anlamı |
|---|---|---|
| Akış | Yaklaşık 24 ms | Beş kadar fotoğraf hattı paylaşıyor |
| Detay | Yaklaşık 5 ms | Tek fotoğrafın aktarım süresi. Yaklaşık 2,3 sn başka işlere gidiyor |

- **Orta boy detayı kurtarmayabilir.** Bugünkü sırayla 960 px (109–160 KB) yaklaşık 2,85–3,1 sn çıkar ve kalır (hesap).
- **Belirsizlik** · Hesap ekran başına iki veya üç noktaya dayanıyor. 15–26 KB örneklerin 956 ms’lik detay sonucu bu çizgiye uymuyor. Yazı tipleri ve betiklerle yarış olası neden, ama ölçülmedi.
- **Bugünkü durum** · İlk fotoğraf yalnız `loading="eager"` alıyor, `fetchPriority` yok (`frontend/components/cards/CardPreview.tsx:47`). İstemci belgesi ise ilk görsele öncelik ve küçük boy istiyor (`docs/client/client_architecture_spec.md:56`).
- **Risk** · Öncelik istek sırasını değiştirir, başlamış indirmeleri durdurmayabilir. Gerekirse diğer fotoğraflar ilk fotoğraf yüklenene **veya hata verene** kadar bekletilir.

### 2. Engel · Mevcut K9 testi yeni boyları sınamaz

- Test kartları kökteki eski dosyaları kullanıyor (`backend/tests/seed.py:82-87`, `compose.e2e.yaml:16-17`). Boylar yüklemede üretilirse test yalnız yedek davranışı ölçer.
- Örnekler 15–26 KB olduğu için test her durumda geçer.
- Testte `deviceScaleFactor` yok (`performance.spec.ts:98-104`). `DESIGN.md:311` içindeki `srcset` kullanılırsa test küçük, gerçek telefon büyük dosyayı seçebilir. K9 geçer, telefon yavaş kalır.
- Gerçekçi ölçüm yalnız 4:3 fotoğraf kullandı. Dikey fotoğraf denenmedi.

**Gereken** · Gerçek yükleme yolundan geçmiş, gerçekçi ağırlıkta, yatay ve dikey fotoğraflar. Test gelen dosyanın genişliğini de doğrulamalı.

### 3. Engel · Depolama “bir fotoğraf, bir dosya” kuralına dayanıyor

- Temizlik yalnız `<32 hex>.webp` adlarını tanıyor ve veritabanında anahtarı olmayanı siliyor (`backend/app/services/images.py:119`, `273-279`, `408-420`).
- Yeni boy rastgele yeni bir adla saklanırsa **sonraki temizlikte silinir**. Farklı biçimde adlandırılırsa **hiç silinmez**.
- `Prepared`, `Created`, `_store` ve `discard_unbound` tek dosyaya göre yazılmış (`images.py:47-50`, `306-395`).
- Kökteki eski dosyalar karar gereği salt okunur (`docs/PLAN.md:274`). Onlara boy üretilirse ayrı bir yer gerekir.

Bu maliyet ilk ek dosyada doğar. İkinci boy sonradan daha ucuza eklenebilir.

### 4. Önemli · “Seçilebilir” ifadesinin ölçütü yok

Kimin, hangi telefonda, hangi soruya göre karar vereceği yazılı değil. Önerilen yöntem:

1. Her fotoğrafta görülmesi gerekenler önceden yazılır. Örneğin “mıknatısla tutuyor”.
2. Kartı bilmeyen biri gerçek telefonda, yakınlaştırmadan ne gördüğünü söyler.
3. Eksik ayrıntı 1600 px’te de aranır. Orada da yoksa sorun çekimdedir, boyutta değil.

Akış fotoğrafı 4:3 kırpıyor (`CardPreview.tsx:49`). 3:4 dikey fotoğrafın yüksekliğinin yaklaşık %44’ü kaybolur (hesap), kenardaki bağlantı noktası hiçbir boyda görünmez. Bu yüzden akışta yalnız “yemek veya çözüm tanınıyor mu” aranmalı. “Uzun kenar” ölçüsü de dikey fotoğrafı daha dar bırakır, boy genişliğe göre tanımlanmalı.

### 5. Önemli · Dikey fotoğraf detayda metni kaydırabilir

Her fotoğrafa 720 × 540 yer ayrılıyor, detayda gerçek oran kullanılıyor (`CardPreview.tsx:45-49`). Dikey 3:4 fotoğraf yüklenince metin yaklaşık 209 px aşağı iner (hesap). CLS etkisi ölçülmedi. Bu, `DESIGN.md:311` içindeki “Boyutları yüklemeden önce ayır” kuralına da uymuyor.

### 6. Önemli · Büyütme ekranı göründüğünden büyük iş

- Listeden açılan detay zaten geçmişe bağlı bir diyalog (`frontend/components/cards/CardDetailDialog.tsx:32-67`). İkinci katman Geri, Escape ve odak davranışını yeniden tanımlatır.
- Fotoğrafın üstüne işlem konamaz (`DESIGN.md:246`). `alt` boş olabildiği için kontrolün kendi adı gerekir (`CardPreview.tsx:36`).
- Arşivlenmiş kartın detayında hiç düğme olmaması test ediliyor (`frontend/e2e/moderation.spec.ts:108`).

En küçük çözüm, fotoğrafın altında 1600 px’i yeni sekmede açan görünür bir bağlantı. Yazılmakta olan deneme notu da korunur. Telefondaki davranışı ölçülmedi.

### 7. Önemli · Life Hacks için kısa çekim yönlendirmesi gerekli görünüyor

- Formda fotoğraf için yalnız dosya türü ve boyutu yazıyor (`frontend/components/ui/PhotoInput.tsx:59-64`).
- SPEC’in istediği yaratıcı örnek “Neyi farklı yaptın?” alanında yok (`docs/SPEC.md:44`, `frontend/components/cards/CardFields.tsx:157-162`).
- Tek fotoğraf hem kullanım yerini hem küçük bağlantıyı her zaman gösteremez. Görünmeyeni “Nasıl yaptın?” anlatmalı.
- Yönlendirme koşul gibi okunmamalı, çünkü yaratıcılık onayı aranmıyor (`docs/SPEC.md:25`).

**Örnek metin (inceleyici önerisi, onaylı değil)** · “Çözümünü kullandığın yerde çek ve farkı yaratan noktayı ortaya al. Elin, bir priz veya kapı boyutunu anlatır. Bant, vida, düğüm veya mıknatıs görünmüyorsa ‘Nasıl yaptın?’ alanında yaz.”

Bu, boy kararından bağımsız, düşük riskli bir metin değişikliği olarak ayrılabilir.

### 8. Önemli · Bazı ekranların boyu belirsiz

Hipotez Kaydedilenler, Kartlarım, deneme fotoğrafları ve düzeltme formunu anmıyor. Hepsi bugün 1600 px yüklüyor. K9 detayında deneme fotoğrafı hiç yok (`seed.py:93-103`), bu yüzden etkisi bilinmiyor.

### İnceleyicilerin ayrıştığı noktalar

| Konu | Görüşler | Durum |
|---|---|---|
| Boy nerede üretilsin | `inventive-catalyst` okurken üretip bellekte tutmayı, `zoom-out` okurken üretmeyi ilk seçenek olarak öneriyor. `design` ve `codebase-details` buna karşı, çünkü okumalar iki işlik sınırın dışında ve her yanıt `no-store`. `structural` ile `implementation-readiness` saklanan, adı ana dosyadan türeyen boyu yeğliyor. | Bellek ve süre ölçülmeli |
| Saklanacaksa ne zaman | `design` kayıt kesinleştikten sonra, `implementation-readiness` yükleme sırasında | Teknik planda seçilmeli |
| İlk denenecek boy | 720 px q75 veya 960 px q75 | İkisi de denenmeli |
| Dikey fotoğraf | Sabit 4:3 kutuya sığdırmak veya sunucudan gerçek ölçüyü almak | Görünüm kararı gerekiyor |
| Deneme fotoğrafları ve Kartlarım | `zoom-out` erteliyor, çoğunluk ortak boyu öneriyor | Sahip kararı |

## Goals vs. Non-Goals

**Hedefler**

- K9 akışta ve detayda gerçekçi fotoğraflarla geçer: medyan LCP ≤ 2,5 sn, CLS ≤ 0,1.
- **Tarif** · Akışta yemek, detayda malzemeler ve kıvam seçilir.
- **Life Hacks** · Bağlantı noktası, malzeme, kullanım yeri, ölçek, farkı yaratan nokta ve tutturma biçimi, fotoğrafta varsa detayda veya 1600 px’te seçilir.
- İnceleme ekranı 1600 px’i tam kadrajla göstermeye devam eder.
- Eski fotoğraflar, erişim kuralları, `private, no-store`, yedekleme ve temizlik bozulmaz.
- Yükleme en fazla iki eşzamanlı işte ve yaklaşık 260 MB tepe bellekte kalır.

**Hedef dışı**

- Kart başına birden çok fotoğraf, video, öneri sistemi, zorunlu malzeme alanı, CDN veya dış görsel hizmeti.
- Fotoğrafa göre yaratıcılık puanı veya onayı.

## Alternatives Weighed

| Seçenek | Artısı | Eksisi | Değerlendirme |
|---|---|---|---|
| Yalnız yükleme sırası | API ve depolama değişmez | 310 KB en iyi durumda yaklaşık 2,5 sn, pay kalmaz (hesap) | Önce ölç, tek başına yetmesi zor |
| **Tek boy ve doğru sıra** | En küçük tam çözüm. Detay akıştaki fotoğrafı yeniden kullanabilir (ölçülmedi) | Aynı boy iki ekrana da yetmeyebilir | **Önerilen başlangıç** |
| İki boy ve büyütme ekranı (hipotez) | Ekrana göre ayar | Daha çok iş. Orta boy bugünkü sırayla kalabilir | Yalnız ölçüm gerektirirse |
| Okurken üretmek | Eski fotoğraflarda da çalışır, temizlik ve yedek değişmez | Okumaya işlemci ve bellek yükü ekler | Ölçülmeden seçilmemeli |
| Adı ana dosyadan türeyen saklı boy | Şema değişmez, eski sürüm bu dosyaya dokunmaz | Temizlik değişmeli, eski fotoğraflara üretim gerekir | Saklama seçilirse en güvenli yol |
| Boyda 1600 px’e otomatik geçiş | Dokunmadan ayrıntı | Her açılışta yaklaşık 310 KB fazla veri | Önerilmiyor |

Ortak teknik öneri: mevcut fotoğraf rotasına sabit değerli bir `?size=` eklemek. Aynı erişim denetimi kalır, parametresiz istek 1600 px döndürür. `submittedPhoto` adrese doğrudan `"?v="` eklediği için (`CardPreview.tsx:20-22`) adres tek yerde kurulmalı. Boy eksikse 1600 px sunulmalı, eksik sayısı işletene bildirilmeli. Aksi halde yavaşlık gizlenir.

## Key Decisions & Staging for Next Steps

### Kararlaştırılanlar

- Fotoğrafta görünmesi gereken tarif ve Life Hacks ayrıntıları (Hedefler).
- Son piksel ve kalite, sahibin vereceği 4–6 gerçek fotoğrafla seçilecek.
- Bugünkü onaylı çıktı tek WebP, 1600 px, kalite 85 (`docs/PLAN.md:236`). Değişiklik ayrı onay ister (`docs/PLAN.md:244`) ve High EGM kapsamındadır (`docs/PILOT_READINESS.md:12`).

- **Kapsam (28 Aralık 2026)** · Önce yükleme sırası, gerekirse akış ve detay için tek ek boy. İkinci boy yalnız ölçüm gerektirirse. 1600 px erişilebilir kalır.

Kesin piksel ve kalite, 1600 px’in nasıl açılacağı ve depolama yöntemi henüz karar değildir.

### Ölçüm listesi

1–3 tamamlandı. 4 için altı görsel hazırlandı, sahibin telefonda onayını bekliyor. 5 üretim yönteminin seçilmesini bekliyor.

1. **Teşhis** · 310 KB fotoğraflarla ağ izi. LCP öğesini, dosya boyutunu ve aynı anda inen fotoğraf sayısını kaydet.
2. **Yükleme sırası** · Bugünkü sıra, yüksek öncelik ve “diğerleri beklesin”. Üçünü de 720 px q75, 960 px q75 ve 1600 px ile iki ekranda dene.
3. **Dikey fotoğraf** · Detayda CLS.
4. **Okunabilirlik** · Sahibin fotoğrafları gerçek telefonda, 1600 px ile karşılaştırılarak. En az ikisi dikey olmalı.
5. **Kapasite** · Üretim yöntemi seçildikten sonra iki eşzamanlı yüklemeyle süre ve bellek.

Makine gürültüsü 480 px sonucunu bozduğu için her seriye değişmeyen bir kontrol ölçümü eklenmeli. Kontrol kayarsa serinin tamamı atılmalı.

**Karar kuralı (öneri)** · Tek boy iki ekranda da K9’u geçer ve ayrıntılar seçilirse ikinci boy eklenmez. Yalnız akış kalırsa küçük boy, yalnız okunabilirlik kalırsa daha büyük bir detay boyu değerlendirilir.

### Sahibin vereceği kararlar

1. ~~Önce tek boy denensin mi?~~ Evet, 28 Aralık 2026.
2. 1600 px yeni sekmede mi, uygulama içindeki bir ekranda mı açılsın? Öneri, pilot için yeni sekme.
3. Forma isteğe bağlı çekim yönlendirmesi eklensin mi, hangi metinle?
4. Okunabilirliğe kim karar verecek? 4. maddedeki yöntem uygun mu?
5. Detayda dikey fotoğraf gerçek oranıyla mı kalsın? Ölçümde kayma görülmediği için öneri evet.
6. Deneme fotoğrafları ve Kartlarım da küçük boyu kullansın mı?
7. Yükleme ne kadar yavaşlayabilir? Kabul sınırı ölçümden önce belirlenmeli.

### Önerilen sıra

1. ~~Ölçümleri yap.~~ Tamamlandı. K9 testinin fotoğrafları düzeltmeyle birlikte değişecek, önce değişirse CI kalır.
2. 640 ve 800 px’in okunabilirliğini telefonda onayla.
3. Tek boy için High EGM teknik planını hazırla. Üretim yeri, adlandırma, eski fotoğraflar, temizlik, yedekten dönüş ve geri alma planda yer alsın.
4. Onaydan sonra önce okuma ve 1600 px yedeği, sonra üretim ve temizlik, en son istemci devreye girsin. Özgün 1600 px dosyaya dokunulmadığı için her adım geri alınabilir.
5. Çekim yönlendirmesi onaylanırsa ayrı ve küçük bir değişiklik olarak ilerlesin.
