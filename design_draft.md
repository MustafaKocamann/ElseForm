# K9 · Küçük fotoğraf boyu

* **Author:** Mustafa Kocaman
* **Status:** Draft · Hedefler ve kapsam 29 Aralık 2026’da onaylandı, teknik plan ve reddedilen seçenekler aynı gün onaylandı, dosya dosya uygulama planı yazılmadı
* **Date:** 2026-12-29

## Overview

Kart okuyan kişi, akışta ve detayda fotoğrafı yavaş bir telefonda da 2,5 saniye içinde görebilmeli. Bunun için sunucu her fotoğrafın bir küçük boyunu sunar. Bugünkü 1600 px’lik fotoğraf saklanır, inceleme ekranında kullanılır ve detaydan açılabilir.

Dayanak: [kavram özeti](concepts_brief.md) ve [K9 ölçümleri](docs/PILOT_READINESS.md#k9-ölçümü).

## The Problem

Sunucu listede de detayda da aynı 1600 px’lik dosyayı gönderiyor. 310 KB’lık fotoğraflarla medyan LCP akışta 8,3 sn, detayda 3,9 sn. Bütçe 2,5 sn olduğu için K9 kalıyor ve pilot açılamıyor.

CI bu hatayı göstermiyor, çünkü test fotoğrafları 15–26 KB. Yükleme sırasını değiştirmek de yetmiyor: 1600 px’te en iyi sonuç 4,2 sn oldu, küçük boyda ise fark yaratmadı.

## Goals

1. **Hız** · K9 akışta ve doğrudan detayda geçer: medyan LCP ≤ 2,5 sn, CLS ≤ 0,1. Test, gerçek yükleme yolundan geçmiş yatay ve dikey fotoğraflar kullanır. Küçük dosyalar 65 KB sınırına yakın olur.
2. **Boy kuralı** · Uzun kenar 800 px, WebP kalite 75. Dosya 65.000 baytı aşarsa uzun kenar 640 px olur, yine aşarsa kalite bir kez 55’e iner. Bu son dosya sınırı aşsa da kullanılır, yükleme reddedilmez. Fotoğraf büyütülmez ve kırpılmaz. Yönü ve saydamlığı korunur, konum bilgisi taşınmaz.
3. **Nerede** · Akış, Kaydedilenler, Kartlarım, detay, deneme fotoğrafları ve düzeltme formu küçük boyu gösterir. İnceleme ekranı 1600 px’i tam kadrajla göstermeye devam eder.
4. **Ayrıntıya erişim** · Okuyucu detaydaki kart ve deneme fotoğraflarının 1600 px’lik hâlini açabilir. Bunu yaparken yazmakta olduğu deneme notunu kaybetmez.
5. **Eski fotoğraflar** · Daha önce yüklenenler de yeniden yükleme istemeden aynı kurala uyar. Saklı 1600 px dosyaların baytları değişmez. Bugünkü fotoğraf adresleri 1600 px döndürmeyi sürdürür.
6. **Erişim** · Küçük boy, 1600 px ile aynı oturum ve kart durumu denetiminden geçer. Yetkisiz istek iki boyda da aynı 401 veya 404 yanıtını alır. Yanıtlar `private, no-store` kalır.
7. **Kapasite** · Aynı anda en fazla iki görsel işlenir ve yükleme sınırı değişmez. API’nin tepe belleği 260 MB’ı, tek yüklemede eklenen işlem süresi %20’yi aşmaz.
8. **İşletim** · Yedekten dönen kurulum iki boyu da sunar. Temizlik kullanılan boyu silmez, sahipsiz boy bırakmaz. Önceki sürüme dönülürse bütün fotoğraflar okunabilir kalır.

**Dayanak ölçüm (29 Aralık 2026)** · API imajında 12 MP JPEG. Küçük boyu yüklemede üretmek işlemi 842 ms’den 918 ms’ye (%9), iki eşzamanlı yüklemede 1162 ms’den 1323 ms’ye (%14) çıkardı. Tepe bellek 209 ve 210 MB, yani değişmedi. Küçük boyu her okumada üretmek fotoğraf başına 105–245 ms işlem istedi.

## Non-Goals

- İkinci ek boy, `srcset` ve yükleme sırasının değiştirilmesi. Ölçüm gerektirmedi.
- 1600 px ve kalite 85 kararının, kabul edilen dosya türlerinin veya 5 MB sınırının değiştirilmesi.
- Uygulama içi yakınlaştırma ekranı. Var olan detay penceresinin üstüne ikinci bir katman ekler.
- Forma çekim yönlendirmesi eklenmesi. Ayrı ve küçük bir metin değişikliği olarak ele alınır.
- Yazı tiplerinin küçültülmesi, HTTP/2 ayarı, CDN veya dış görsel hizmeti.
- Kart başına birden çok fotoğraf ve video.

## Open Questions

Bu planda ölçülmeyecek:

- Telefonla çekilmiş fotoğrafların gerçek ağırlık dağılımı. Pilotta izlenmeli.
- HTTPS ve HTTP/2 üzerinden hız. Pilot sunucusu seçilince ölçülmeli.

## Critical User Journeys (CUJs)

### CUJ 1: Akıştan fikre

* **Given**: Oturumu açık okuyucu, yavaş telefon, boş önbellek.
* **When**: Akışı açar, ilk karta dokunur.
* **Then**: Fotoğrafı akışta 2,5 sn içinde görür. Detayda bağlantı noktasını ve malzemeyi seçebilir, metin kaymaz.

### CUJ 2: Ayrıntıya bakmak

* **Given**: Okuyucu detayda deneme notu yazıyor.
* **When**: Fotoğrafın 1600 px’lik hâlini açar, sonra karta döner.
* **Then**: Yazdığı not yerindedir.

### CUJ 3: Eski fotoğraf

* **Given**: Bu sürümden önce yayımlanmış bir kart.
* **When**: Okuyucu kartı açar.
* **Then**: Küçük boyu görür. Yazarın bir şey yapması gerekmez.

### CUJ 4: Kapatılan kart

* **Given**: Okuyucu kartın iki fotoğraf adresini de biliyor.
* **When**: Kart güvenlik nedeniyle kapatılır ve adresleri yeniden açar.
* **Then**: İkisi de aynı 404 yanıtını verir.

## Technical Plan (Architecture)

Sunucu fotoğrafı yüklerken 1600 px dosyanın yanına bir de küçük dosya yazar. Ekranlar küçük dosyayı ister, inceleme ekranı ve “büyük aç” bağlantısı 1600 px’i kullanır. Veritabanı şeması değişmez.

```mermaid
flowchart LR
    U[Yüklenen fotoğraf] --> E[Çöz, yönünü düzelt, 1600 px’e indir]
    E --> B[1600 px dosya, kalite 85]
    E --> K[Küçük dosya, boy kuralı]
    B --> D[(Özel fotoğraf deposu)]
    K --> D
    O[Eski fotoğraflar] -->|bir kez çalışan komut| K
    D --> R{Oturum ve kart durumu denetimi}
    R -->|size=small| S[Akış, listeler, detay, düzeltme formu]
    R -->|parametresiz| T[İnceleme ve büyük aç]
```

### 1. Küçük dosyayı üretmek

Üretim [fotoğraf servisinde](backend/app/services/images.py), 1600 px dosyayla aynı iş içinde yapılır. Yeni bir kuyruk veya üçüncü bir işlem yeri açılmaz.

1. Bellekteki 1600 px görüntünün uzun kenarı 800 px’e indirilir ve kalite 75 ile kodlanır.
2. Sonuç 65.000 baytı aşarsa uzun kenar 640 px olur, kalite 75 kalır.
3. Yine aşarsa 640 px, kalite 55 ile kodlanır ve sonuç ne olursa olsun kullanılır.

Fotoğraf hiçbir adımda büyütülmez. Zaten 640 px veya daha küçük olan ağır bir fotoğrafta 2. adım atlanır.

Ağır fotoğrafta süreyi üç seçim düşürür:

- **Hızlı kodlama** · Küçük dosya WebP’nin daha az işlem yapan ayarıyla kodlanır (Pillow’da `method=2`, varsayılan 4). Dosya yaklaşık 4–5 KB büyür. 1600 px dosyanın ayarı değişmez.
- **Boşa denemeyi atlamak** · 800 px dosya 101.500 baytı aşarsa doğrudan 3. adıma geçilir. 640 px görüntü 800 px’in %64’ü kadar piksel taşır, yani bu ağırlıkta 2. adımın sınıra sığması beklenmez. Denenen 10 sentetik görüntünün 9’unda dosya oranı %67 veya üstündeydi. Çok ince dokulu birinde %56 çıktı. Böyle bir fotoğraf kalite 75 yerine 55 ile saklanabilir, dosya yine küçük kalır.
- **Küçükten küçültmek** · 640 px görüntü, 1600 px yerine eldeki 800 px görüntüden üretilir. Fotoğraf başına 15–25 ms kazandırır.

**Ölçüm (29 Aralık 2026)** · API imajında 12 MP sentetik JPEG. Beş koşunun ortancası, yalnız çözme ve kodlama:

| 800 px dosya | Kodlama sayısı | Son dosya | Tek yüklemede ek süre | En yüksek koşu |
|---|---|---|---|---|
| 33 KB | 1 | 33 KB | %8 | %11 |
| 77 KB | 2 | 54 KB | %13 | %21 |
| 104 KB | 2 | 56 KB | %15 | %19 |
| 116 KB | 2 | 62 KB | %17 | %21 |
| 165 KB | 2 | 92 KB | %13 | %20 |

Bu seçimler olmadan ağır fotoğraf aynı imajda %33–38, yalnız hızlı ayarla %21–23 ek süre istiyordu. İki eşzamanlı yüklemede toplam süre dört örnekte %−2 ile %19, birinde %35 arttı. Bu değerler gürültülüdür. API’nin tepe belleği bu yolla ölçülmedi.

800 px dosyası yaklaşık 93–101,5 KB olan fotoğraflar hâlâ üç kez kodlanır. Bu dar aralık ölçülmedi, ek süresi yaklaşık %16–20 olabilir (hesap).

> **Durma koşulu** · Uygulamanın ilk adımı bu ölçümü gerçek yükleme yolunda, üç kodlamalı aralık dahil, tek ve iki eşzamanlı yüklemeyle tekrarlar. Tek yüklemede ortanca ek süre %20’yi veya API’nin tepe belleği 260 MB’ı aşarsa iş durur ve karar sahibe döner.

### 2. Saklamak ve adlandırmak

Küçük dosya `v1/` altında `<32 onaltılık karakter>.small.webp` adını alır. Bu 32 karakter, veritabanındaki `photo_key` değerinin SHA-256 özetinin başıdır. Böylece:

- Ad her zaman anahtardan hesaplanır, yeni sütun veya migration gerekmez.
- Kökteki eski dosyalar (örneğin `food.webp`) da aynı kurala uyar. Kök salt okunur kalır, küçük boyları `v1/` altında durur.
- Ad, 1600 px dosyaların kalıbına uymaz. Bu yüzden küçük dosya yanlışlıkla ana fotoğraf olarak açılamaz.

İki dosya da bugünkü güvenli yolla yazılır: geçici ad, diske yazma, doğrulama, üzerine yazmadan taşıma. Kart veya deneme satırı ancak ikisi de yerleştikten sonra bağlanır. Biri yazılamazsa yükleme bugünkü gibi 503 alır.

### 3. Okumak

İki fotoğraf rotası isteğe bağlı tek bir parametre kazanır:

| İstek | Yanıt |
|---|---|
| `GET /api/cards/{card_id}/photo` | 1600 px, bugünkü gibi |
| `GET /api/cards/{card_id}/photo?size=small` | Küçük boy, yoksa 1600 px |
| `GET /api/cards/{card_id}/trials/{trial_id}/photo` | 1600 px, bugünkü gibi |
| `GET /api/cards/{card_id}/trials/{trial_id}/photo?size=small` | Küçük boy, yoksa 1600 px |

- **Erişim** · Oturum ve kart durumu, hangi boyun istendiğine bakılmadan aynı sorguyla ve dosya açılmadan önce denetlenir. Parametre yalnız denetimden geçen anahtarın hangi dosyasının okunacağını seçer.
- **Eksik veya bozuk küçük dosya** · Aynı fotoğrafın 1600 px’i gönderilir. Okuyucu fotoğrafı görür ama yavaş yüklenir. Eksikleri 4. bölümdeki komut sayar ve tamamlar.
- **Depo arızası** · Bugünkü gibi 503 döner.
- **Bilinmeyen değer** · Oturum denetiminden sonra 422 döner.
- **Okuma yükü** · Okurken kodlama yapılmaz. Bugünkü doğrulama küçük dosyaya da uygulanır.

### 4. Eski fotoğraflar

Fotoğraf servisi, bugünkü `cleanup` komutunun yanına bir `small` komutu kazanır. Komut kartlarda ve denemelerde kullanılan her anahtar için küçük dosya yoksa veya bozuksa üretir. Kaynak, saklı 1600 px dosyadır ve değişmez.

- **Tekrar çalıştırılabilir** · Sağlam küçük dosyalara dokunmaz. Yarıda kalırsa baştan çalıştırılır. Sonunda üretilen, var olan, başarısız ve 65 KB’ı aşan dosya sayılarını yazar.
- **Yarış** · Her fotoğrafta yükleme yolunun ortak veritabanı kilidini alır ve anahtarın hâlâ kullanıldığını yeniden denetler. Temizlikle aynı anda dosya değiştiremez.
- **İki iş sınırı** · Komut API’den ayrı bir süreçtir, yani API’nin iki yerini paylaşmaz. Bu yüzden web durdurulmuşken çalışır. O sırada dışarıdan yükleme gelemez.
- **Süre** · Fotoğraf başına ölçülen 105–245 ms ile 1000 fotoğraf yaklaşık 2–4 dakika sürer (hesap).

Komut üç durumda çalışır: bu sürüme ilk geçişte, küçük dosya içermeyen bir yedekten dönünce ve eski sürüme dönüp yeniden yükseltince.

**Unutulursa** · API her açılışta kullanılan anahtarları küçük dosya adlarıyla karşılaştırır. Eksik varsa günlüğe sayıyı ve çalıştırılacak komutu yazan tek bir uyarı bırakır. Görsel açmaz, dosya yolu veya anahtar yazmaz. Veritabanı veya depo henüz hazır değilse denetim atlanır, API yine açılır.

### 5. Temizlik ve kesin geri alma

- **Temizlik** · Küçük dosyaları da tarar. Kullanılan anahtarlardan hesaplanan adları korur, kalanları siler. Reddedilip değiştirilen bir fotoğrafın iki dosyası da böylece gider. Çıktıdaki sayı dosya sayısıdır, bu yüzden fotoğraf başına ikiye çıkabilir.
- **Kesin geri alma** · Kayıt oluşmadıysa yüklemenin iki dosyası da hemen silinir. Biri silinemezse bugünkü gibi 503 döner ve kalanı temizlik alır.
- **Belirsiz sonuç** · İki dosya da yerinde kalır, temizlik veritabanına göre karar verir.

### 6. İstemci

- **Tek yerde adres** · [Photo](frontend/components/cards/CardPreview.tsx) bileşeni küçük boyu varsayılan olarak ister. Yalnız [inceleme ekranı](frontend/components/reviews/ReviewQueue.tsx) 1600 px istediğini açıkça belirtir. Adres kurucu, Kartlarım’daki `?v=` parametresini korur.
- **Büyük aç** · Detaydaki kart ve deneme fotoğraflarının altına “Fotoğrafı büyük aç (yeni sekme)” bağlantısı gelir. Bugünkü parametresiz adresi yeni sekmede açar. Kart sekmesi açık kaldığı için deneme notu yerinde durur.
- **Erişilebilirlik** · Bağlantının dokunma alanı en az 44 px olur. Deneme fotoğrafında ekran okuyucu, denemeyi yazanın adını da duyurur. Fotoğrafın üstüne işlem konmaz ([DESIGN.md](DESIGN.md)).
- **Hata** · Kart o sırada kapanırsa veya oturum biterse yeni sekmede sunucunun sade hata yanıtı görünür. Bu bilinçli bir sınırdır.

### 7. K9 testi

[Bugünkü test](frontend/e2e/performance.spec.ts) kökteki 15–26 KB’lık örnekleri kullanıyor. Yeni test, gerçek yükleme yolundan geçmiş yatay ve dikey fotoğraflarla çalışır. Fotoğraflar her koşuda aynı sonucu verecek biçimde üretilir ve küçük dosyaları 65 KB sınırına yakın olur.

Test süreyle birlikte gelen dosyayı da doğrular: uzun kenar en fazla 800 px, ağırlık beklenen aralıkta. Böylece 1600 px’e sessizce dönülmesi veya fazla hafif bir örnek testi geçiremez.

### 8. Devreye alma ve geri dönüş

1. Yedek alınır, web durdurulur.
2. Yeni API başlar ve eksik küçük dosyaları günlüğe yazar. `small` komutu çalışır, başarısız sayısı sıfır olmalıdır.
3. Yeni web başlar.

- **Sıra bozulursa** · Eski API bilinmeyen `size` parametresini yok sayar ve 1600 px gönderir. Eski web parametre göndermez. İki durumda da fotoğraflar görünür.
- **Geri dönüş** · 1600 px dosyalar ve şema değişmediği için eski sürüm bütün fotoğrafları okur. Eski temizlik küçük dosyaları tanımaz ve silmez. Yeniden yükseltince `small` ve ardından `cleanup` çalıştırılır.
- **Yedek** · Komutlar değişmez, çünkü yedek dizinin tamamını alır. Küçük dosya çoğu fotoğrafta en fazla 65 KB ekler. Ayrıntılı örneklerde fotoğraf başına bugünkü 540 KB’ın yaklaşık %12’si eder.

### 9. Riskler ve sınırlar

| Risk | Etki | Önlem |
|---|---|---|
| Çok ağır fotoğraf kalite 55’te de 65 KB’ı aşar | O kartta 2,5 sn garanti edilmez | `small` komutu sınırı aşan dosyaları sayar. Pilotun ilk haftasında pay %5’i geçerse boy kuralı yeniden ele alınır. %5 bu taslağın önerisidir |
| Kalite 55, hızlı ayar ve iki aşamalı küçültme ayrıntıyı bozar | Bağlantı noktası seçilemeyebilir | Sahip, bu yolla üretilmiş ağır örnekleri telefonda onaylar. Onaydan önce birleştirilmez |
| `small` komutu unutulur | Eski fotoğraflar yavaş kalır, ekranda hata görünmez | README adımı ve her API açılışında günlük uyarısı |
| Telefon arka plandaki kart sekmesini yeniden yükler | Deneme notu kaybolabilir | Gerçek telefonda denenir. Kaybolursa karar sahibe döner |
| İki dosyadan biri silinemez | Sahipsiz dosya kalır | Sonraki temizlik siler |

## Alternatives Considered

### Sahibin reddettiği seçenekler

**Kapsam ve boy** · Seçilen: tek ek boy, 800 px, ağırsa 640 px.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| Yalnız yükleme sırasını değiştirmek | API ve depo değişmez | 1600 px’te en iyi sonuç 4,2 sn, bütçe 2,5 sn |
| İki ek boy ve uygulama içi büyütme ekranı | Her ekrana özel boy | Tek boy iki ekranda da bütçeye sığdı. İkinci katman Geri, Escape ve odak davranışını yeniden tanımlatır |
| Her fotoğrafta sabit 800 px | Tek adım, daha net | Ağır örnek 87 KB çıktı. 77 KB’lık dosya bile detayda 2632 ms ile kaldı |
| Her fotoğrafta sabit 640 px | Hız payı en yüksek | Sahibin görsellerinde dikey fotoğraflar yumuşak kaldı, 800 px daha net |

**Üretim yeri** · Seçilen: yüklemede üretip saklamak.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| İlk okumada üretip saklamak | Eski fotoğraflar kendiliğinden tamamlanır | İlk okuyan bekler. Okuma yolu dosya yazmaya başlar, yarışlar çözülmelidir. Eski fotoğraflarla dolu akış iki işlik sınıra takılabilir |
| Her okumada üretmek | Depo, temizlik ve yedek değişmez | Her gösterim 105–245 ms işlem ister. Yanıtlar `no-store` olduğu için bu iş her seferinde tekrarlanır |

**640 px’te de ağır kalan fotoğraf** · Seçilen: kaliteyi bir kez 55’e indirmek.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| 480 px’e inmek | Daha çok fotoğraf sınıra sığar | Dikey 3:4 fotoğrafın genişliği 360 px’e düşer, bağlantı noktası zor seçilir |
| Olduğu gibi kabul etmek | Ek iş yok | 73–109 KB’lık dosyalar bütçeyi aşma riskini taşır |

**Süre sınırı** · Seçilen: hızlı kodlama ayarı.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| %20 sınırını ağır fotoğrafta gevşetmek | Dosyalar 4–5 KB küçük kalır | İki işlik yer daha geç boşalır, yoğun yüklemede 503 artar |
| Boyu 1600 px dosyanın ağırlığından tahmin etmek | Her fotoğraf bir kez kodlanır | 65 KB kesin sınır olmaktan çıkar. Eşikler gerçek fotoğraflarla ayarlanmalıdır |

1. bölümdeki atlama bu tahminden farklıdır. Gerçek 800 px dosyaya bakar ve yalnız sığması beklenmeyen denemeyi geçer.

**1600 px’in açılışı** · Seçilen: yeni sekme.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| Aynı sekmede ayrı sayfa | Kapanan kartta anlaşılır mesaj gösterilebilir | Deneme notu yalnız sayfa belleğinde. Not ve fotoğraf için yeni bir taslak düzeni gerekir |

### Taslakta elenen seçenekler

Bunları taslak eledi, sahip 29 Aralık 2026’da onayladı.

| Seçenek | Artısı | Elenme gerekçesi |
|---|---|---|
| Eksik küçük dosyaları API’nin açılışta kendisinin üretmesi | Unutulacak komut kalmaz | İki işlik yerden birini dakikalarca kullanır, o sırada ikinci yükleme 503 alabilir. API’ye arka plan işi ve onun hata yönetimi eklenir. Açılış uyarısı aynı eksikliği daha az kodla görünür kılar |
| Küçük dosyanın adını yeni bir veritabanı sütununda tutmak | Ad kuralı serbest kalır | Migration ve geri dönüş adımı gerekir. Ad zaten anahtardan hesaplanabiliyor |
| Küçük boy için ayrı rotalar | Adres daha açık okunur | Kart ve deneme için iki yeni rota, aynı erişim denetimini ikinci kez taşır. Biri değişip öteki kalırsa kapalı kart açığa çıkabilir |
| Fotoğraf görüntülenirken 1600 px’e kendiliğinden geçmek | Dokunmadan ayrıntı | Her açılışta yaklaşık 310 KB fazla veri iner |
