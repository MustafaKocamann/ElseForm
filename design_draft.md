# K9 · Küçük fotoğraf boyu

* **Author:** Mustafa Kocaman
* **Status:** Draft · Hedefler ve kapsam 29 Aralık 2026’da onaylandı, teknik plan, reddedilen seçenekler ve dosya dosya uygulama planı aynı gün onaylandı. Kavram özetiyle karşılaştırma tamamlandı, bağımsız inceleme yapılmadı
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
| 800 px, 640 px veya kalite 55 ayrıntıyı bozar | Bağlantı noktası seçilemeyebilir | Sahip, gerçek yükleme koduyla üretilmiş üç hâli de telefonda onaylar. Onaydan önce birleştirilmez |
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

## Detailed Implementation Plan

### Sıra ve kurallar

Beş aşama, her biri ayrı yerel commit. Her aşamanın sonunda uygulama çalışır ve testler geçer. Kod, testi ve belgesi aynı commit’e girer.

| Aşama | Sonuç | Bağımlılık |
|---|---|---|
| 1 · Üretim, depo ve **durma ölçümü** | Yeni yüklemeler iki dosya bırakır. Kimse küçük dosyayı istemez | Yok |
| 2 · Okuma | API `size=small` yanıtlar | 1 |
| 3 · Eski fotoğraflar | `small` komutu ve açılış uyarısı | 1 |
| 4 · İstemci | Ekranlar küçük boyu ister, “büyük aç” gelir | 2 |
| 5 · K9 testi ve kayıtlar | Gerçekçi fotoğraflarla K9 sonucu | 1–4 |

- **Ölçümden önce yalnız 1. aşamanın kodu yazılır.** Gerçek yükleme yolu bu kod olmadan ölçülemez. Ölçüm geçmeden commit oluşturulmaz ve 2. aşamaya başlanmaz.
- **Mevcut testler** · Aşağıda adı ve yeni beklentisi yazılı olanlar değişir ([test kuralı](docs/TESTING.md#test-yazarken)). Burada olmayan bir test kalırsa iş durur ve sahibe sorulur.
- **Bütçeler** · Bir kontrolü geçirmek için hız bütçesi, süre veya boyut sınırı gevşetilmez.

### Aşama 1 · Üretim, depo ve durma ölçümü

#### 1.1 [`backend/app/services/images.py`](backend/app/services/images.py) (Modify)

**Üretim.** Neden: küçük dosya, bellekte zaten açık olan 1600 px görüntüden çıkmalı.

- `_resize(pixels, longest)` · Bugünkü 1600 px küçültmesi (LANCZOS, en az 1 px yuvarlama) bu yardımcıya taşınır. 1600, 800 ve 640 px aynı yolu kullanır. Küçük görüntüyü olduğu gibi döndürür.
- `_webp(pixels, **ayarlar) -> bytes` · Tek kodlama noktası. 1600 px çağrısı yine yalnız `quality=85` verir, çıktısı bayt bayt aynı kalır.
- `_encode_small(pixels) -> bytes` · Boy kuralı. Sabitler `_SMALL_LIMIT = 65_000` ve `_SMALL_SKIP = 101_500`. Sınıra eşit dosya sığmış sayılır:

```text
g = 800 px'e indir(görüntü)
d = WebP(g, kalite 75, method 2)
d ≤ 65.000                               → d
d ≤ 101.500 ve g'nin uzun kenarı > 640   → e = WebP(640 px'e indir(g), 75, 2); e ≤ 65.000 ise → e
aksi hâlde                               → WebP(640 px'e indir(g), 55, 2)
```

- `_encode(raw)` iki dosyayı birlikte döndürür. `Prepared`, `small: bytes` alanını kazanır (`repr=False`). `prepare` ve iki işlik sınır değişmez.

**Depo.** Neden: satır bağlanmadan iki dosya da yerinde olmalı.

- `_small_name(key)` · `SHA-256(key)` özetinin ilk 32 onaltılık karakteri + `.small.webp`. `_SMALL` kalıbı bu adı tanır. `_FINAL` değişmez.
- `_write(fd, guard, temp, name, data) -> BinaryIO` · `_store` içindeki bugünkü adımlar (yeni geçici dosya, `fsync`, doğrulama, `samestat`, referans denetimi, üzerine yazmadan taşıma, dizin `fsync`) buraya taşınır. Hata olursa kendi geçici ve son adını `_remove` ile siler, dosyayı kapatır.
- `_store` · Önce 1600 px, sonra küçük dosya, aynı geçici adla sırayla yazılır. Küçük dosya yazılamazsa 1600 px de silinir. Rastgele ad yine iki kez istenir, bu yüzden bugünkü çakışma testleri değişmez.
- `Created` · İki açık dosyayı tutar. `key_for` ve `close` arayüzü aynı kalır. Bu yüzden [cards.py](backend/app/services/cards.py) ve [trials.py](backend/app/services/trials.py) servisleri değişmez.
- `discard_unbound` · İki dosyayı da silmeyi dener. İkisi de silindiyse `True`, aksi hâlde `False` döner. Silme hatası bugünkü gibi `StorageError` olur, kalan dosyayı temizlik alır.
- `_candidates` ve `cleanup` · `_SMALL` adlarını da tarar. Korunan adlar, kullanılan anahtarlar ile onlardan hesaplanan küçük adlardır. **Üretimle aynı commit’te olmalı**, aksi hâlde sahipsiz küçük dosyalar birikir.

#### 1.2 [`backend/tests/test_images.py`](backend/tests/test_images.py) (Modify)

- **Değişen** · `test_metadata_alpha_orientation_and_quality`: `qualities == [85]` yerine `[85, 75]`. Ayrıca `result.small` da 40 × 80, saydam, EXIF’siz ve `private-gps` içermez.
- **Yeni** · `test_small_size_rule`: `_webp` sahte uzunluk döndürür, (uzun kenar, kalite) sırası denetlenir.

| Kaynak | Dönen uzunluklar | Beklenen sıra |
|---|---|---|
| 1600 × 1200 | 65.000 | (800, 75) |
| 1600 × 1200 | 65.001, 65.000 | (800, 75), (640, 75) |
| 1600 × 1200 | 101.500, 65.001, 90.000 | (800, 75), (640, 75), (640, 55). 90.000 kabul edilir |
| 1600 × 1200 | 101.501, 60.000 | (800, 75), (640, 55) |
| 640 × 480 | 70.000, 60.000 | (640, 75), (640, 55) |

- **Yeni** · `test_small_dimensions`: gerçek kodlamayla 3200 × 803 → 800 × 201, 1200 × 1600 → 600 × 800, 300 × 200 → 300 × 200 (büyütme yok), 10.000 × 1 → 800 × 1.

#### 1.3 [`backend/tests/photo_cases.py`](backend/tests/photo_cases.py) (Modify)

Neden: her yükleme artık iki dosya bırakır. Yalnız dosya sayıları değişir, davranış beklentileri aynı kalır.

| Mevcut test | Yeni beklenti |
|---|---|
| `test_creation_races` | Dizinde 2 / 1 yerine 4 / 2 dosya |
| `test_creation_failure_outcomes` | Sahipsiz kalan durumda sweep `(1, 0)` yerine `(2, 0)` |
| `test_resubmission_replaces_the_photo` | İlk sweep `(2, 0)`, ikincisi `(0, 0)` kalır |
| `test_resubmission_races` | Sweep `(2, 0)` |
| `test_resubmission_failure_outcomes` | Sweep `(2 × (1 + orphans), 0)` |
| `trial_rows` yardımcısı (deneme testleri) | Dosya sayısı `2 × (bağlı + orphans)`, bağlı her anahtarın küçük dosyası da var |
| `test_trial_failure_outcomes` | Sweep `(2 × orphans, 0)` |
| `test_sweep` | `(0, 2)` → `(0, 3)`, `(2, 0)` → `(3, 0)`. Kullanılan küçük dosyalar korunur, sahipsiz olan gider |
| `test_nested` | Sweep `(4, 0)` |
| `test_replaced_receipt` | Sweep `(2, 0)`. Eski kanıt yeni iki dosyaya da dokunmaz |
| `test_race_and_sequential_replay` | Dizinde yalnız kazananın iki dosyası |
| `test_mutual_exclusion` | Beklerken iki dosya da yerinde, sweep `(2, 0)` |
| `test_connection_loss` | 2 yerine 4 dosya, son sweep `(2, 0)`. Aradaki `(1, 0)` aynı kalır |
| `test_failed_store` | Aşağıdaki altı hata noktasını da kapsar |

- **`test_failed_store` eki** · Dört `fsync` ve iki `_publish` çağrısının her biri sırayla hata verir. Her seferinde `StorageError` döner ve dizin boş kalır.
- **Yeni** · `test_small_file`: ad, testte bağımsız hesaplanan SHA-256 ile eşleşir, içerik `photo.small` ile aynıdır, kesin geri alma iki dosyayı da siler. Küçük dosyanın silinmesi hata verirse `StorageError` döner ve sonraki sweep kalanı alır.
- **Değişmeden geçmeli** · `test_collisions`, `test_live_temp_collision`, `test_missing_referenced`, `test_disconnect_inside_unlink`, `test_rollback`, `test_links_and_replacement`, `test_trial_races`, `test_trial_blocks_unpublication`.

#### 1.4 [`backend/tests/test_photo_persistence.py`](backend/tests/test_photo_persistence.py) (Modify)

Dosyadaki tek test `test_private_volume_survives_recreation` iki yardımcısında değişir:

- `verify_creation` · `totals()` dört kart için satırda +4, dosyada **+8** verir.
- `verify_trials` · `stored` uzunluğu `files + 3` yerine **`files + 6`** olur.

#### 1.5 Durma ölçümü

**Betik** depoya girmez, oturumun geçici klasöründe durur. İki sürüm ayrı imajdan çalışır: önceki kod `17c7278` (geçici `git worktree`) ve 1. aşamanın kodu. Her sürüm kendi Compose projesinde, geçici PostgreSQL ve boş fotoğraf volume’u ile açılır. İkisi aynı anda çalışmaz.

**Örnekler.** 12 MP JPEG, kalite 90, `random.Random(1)`. Uzun kenarda 10 ve 500 hücrelik iki gürültü katmanı BICUBIC büyütülür ve `ayrıntı` oranıyla karıştırılır. Üstüne 2000 hücrelik katman 0,1 oranıyla eklenir. 29 Aralık 2026’da Pillow 13 ile denendi:

| Örnek | Boyut, ayrıntı | 800 px dosya | 640 px, kalite 75 | Kodlama |
|---|---|---|---|---|
| A | 4000 × 3000, 0,16 | 58,6 KB | – | 1 |
| B | 4000 × 3000, 0,20 | 76,1 KB | 51,2 KB | 2 |
| **C** | 4000 × 3000, 0,255 | **99,5 KB** | 66,4 KB | **3** |
| **C dikey** | 3000 × 4000, 0,255 | **97,3 KB** | 66,3 KB | **3** |
| D | 4000 × 3000, 0,30 | 112,7 KB | atlanır | 2 |

Betik ölçümden önce kodlama sayılarını API imajında doğrular. Bir örnek beklenen aralıktan çıkarsa yalnız `ayrıntı` değeri 0,005’lik adımlarla ayarlanır ve kullanılan değer kaydedilir.

**Süre.** Sürüm sırası eski, yeni, eski, yeni. Her blokta her örnek için bir ısınma ve beş ölçüm yapılır. Yani sürüm başına 10 değer olur.

| Ölçü | Nasıl | Durma koşulunda |
|---|---|---|
| İşlem | API konteynerinde `prepare` + `store` | Tek yükleme, evet |
| İstek | API’ye gerçek `POST /api/cards`, gövdenin gönderilmesinden 201’e kadar | Tek yükleme, evet |
| İki eşzamanlı | İki ölçü de iki iş parçacığıyla | Hayır, kaydedilir |

**Gürültü denetimi.** Eski sürümün kodu değişmediği için iki bloğu kontrol ölçümüdür. A–D’nin her birinde ve durma koşuluna giren iki ölçüde blok ortancaları karşılaştırılır. Fark, ilk bloğun %5’ini herhangi birinde aşarsa süre serisinin tamamı, iki sürümün değerleriyle birlikte atılır ve yinelenir. Atılan serinin sayıları da kaydedilir. Üç seri üst üste atılırsa ölçüm durur ve sayılar sahibe sunulur. Bellek satırları bu denetime girmez, onlarda üç tekrarın en yükseği sayılır.

**Bellek.** Her satırdan önce API konteyneri yeniden oluşturulur. C ve D örnekleri 1, 2 ve 8 göndericiyle 10’ar saniye sürekli gönderilir, bir okuyucu aynı anda fotoğraf okur. Üç tekrar yapılır, en yüksek değer sayılır. Değer, uvicorn sürecinin `VmHWM` satırının 1024’e bölümüdür. Bugünkü 260 MB kaydı da böyle ölçüldü (aslında MiB).

**Karar:**

- **Devam** · Atılmamış bir seride A–D’nin her birinde tek yüklemenin ortanca ek süresi iki ölçüde de ≤ %20 **ve** yeni sürümün tepe belleği ≤ 260.
- **Dur** · Biri aşılırsa. Commit oluşturulmaz, fark çalışma ağacında kalır, iki sürümün sayıları sahibe sunulur.
- **Bilinen risk** · Bugünkü kod zaten 258–260 ölçüldü, yani pay 0–2. Eski sürüm de 260’ı aşarsa iş yine durur. Bu durumda artışı bu değişikliğin mi yaptığı iki sayıdan görülür.

**Telefonda onay için örnekler.** Ölçüm geçince yeni kod, sahibin altı görselinden ve C, D örneklerinden küçük dosyaları üretir. Sahibin en ağır iki görselinde üç hâl de hazırlanır: 800 px kalite 75, 640 px kalite 75, 640 px kalite 55. Kural bir hâli kendiliğinden üretmezse o hâl aynı kodlayıcıyla ayrıca çıkarılır. Yanlarına karşılaştırma için 1600 px konur. Dosyalar depoya girmez, sahibe telefonda bakması için verilir.

#### 1.6 Belgeler

| Dosya | Değişiklik ve neden |
|---|---|
| [`README.md`](README.md#özel-fotoğraf-deposu) | Fotoğraf başına iki dosya, küçük dosyanın adı. Bakım çıktısı dosya sayar, fotoğraf başına ikiye çıkabilir |
| [`docs/PLAN.md`](docs/PLAN.md) | “1 · Çıktı” satırına boy kuralı, “3 · Depolama” satırına ikinci dosya. Bugün tek çıktı yazıyor |
| [`docs/SPEC.md`](docs/SPEC.md) | “Görseller” maddesine küçük boy |
| [`docs/data/architecture_spec.md`](docs/data/architecture_spec.md) | “Yazma ve okuma” ile yaşam döngüsünün 1. maddesi: adın anahtardan hesaplanması, iki dosyanın birlikte yazılıp silinmesi, şemanın değişmemesi |
| [`SECURITY.md`](SECURITY.md) | “Fotoğraf yükleme”: küçük dosya da üst veri taşımaz, aynı özel depoda durur |
| [`docs/PILOT_READINESS.md`](docs/PILOT_READINESS.md#kapasite) | Ölçümün iki sürümlü süre ve bellek tablosu. Disk satırı yeni toplamla güncellenir |

**Doğrulama** · `uv run pytest tests/test_images.py tests/test_photo_persistence.py tests/test_card_creation.py tests/test_trials.py tests/test_resubmission.py`, Ruff, ty. Commit: `feat(photos): store a small copy with every upload`.

### Aşama 2 · Okuma

| Dosya | Ne değişir | Neden |
|---|---|---|
| [`backend/app/services/images.py`](backend/app/services/images.py) (Modify) | `open_photo(key, *, small=False)`. Önce anahtar bugünkü gibi denetlenir. `small` ise hesaplanan ad `v1/` altında açılır. `MissingPhoto` olursa 1600 px açılır, `StorageError` olduğu gibi yükselir. Tür, bağlantı ve WebP denetimi iki dosyada da aynı yardımcıdan geçer | Eksik veya bozuk küçük dosya fotoğrafı gizlememeli |
| [`backend/app/routers/cards.py`](backend/app/routers/cards.py) (Modify) | `photo` rotası `size: Literal["small"] \| None = None` alır ve `open_photo`’ya geçirir. `find` sorgusu değişmez ve önce çalışır | İki boy aynı yetkiden geçmeli |
| [`backend/app/routers/trials.py`](backend/app/routers/trials.py) (Modify) | Aynı parametre. Sorgu ve `db.rollback()` sırası değişmez | Aynı |

**Bilinmeyen değer** · Deneme rotası bugünkü eşlemeyle `{"field": "request", "code": "invalid"}` döndürür. Kart rotası, geçersiz `card_id` için bugün kullandığı FastAPI 422 gövdesini korur. Bu gövde yalnız isteği gönderenin kendi girdisini içerir. Bu yüzden [`main.py`](backend/app/main.py) bu aşamada değişmez.

**Testler** (mevcut testler değişmez):

- [`backend/tests/test_cards.py`](backend/tests/test_cards.py) (Modify)
  - `test_small_photo_and_fallback` · Kart ve denemede, `v1/` ve kök anahtarıyla: küçük dosya varken onun baytları, parametresiz istekte 1600 px baytları. Küçük dosya yok, bozuk veya `v1/` hiç yokken 1600 px. İkisi de yokken 404. Yanıt `image/webp` ve `private, no-store`.
  - `test_small_photo_has_the_same_access` · Küçük dosya diskteyken oturumsuz 401, başkasının bekleyen kartı 404, arşivde ilgisiz kişi 404 ve yazar 200, kapatılan kart herkese 404. Her satırda iki adresin durum ve gövdesi aynı. Ret alan istekte `open_photo` hiç çağrılmaz.
  - `test_small_photo_storage_failure` · `_read_file` yetki hatası verince 503 `unavailable`. 1600 px’e geçilmez, yol ve anahtar yanıta veya günlüğe çıkmaz.
- [`backend/tests/test_validation_responses.py`](backend/tests/test_validation_responses.py) (Modify)
  - `test_unknown_photo_size` · `large`, boş değer ve `SMALL`: oturumsuz 401, oturumla 422. Denemede güvenli gövde. OpenAPI’de `size` iki rotada da isteğe bağlı.
- **Değişmeden geçmeli** · [`test_permissions.py`](backend/tests/test_permissions.py) (yeni rota yok), [`test_large_ids.py`](backend/tests/test_large_ids.py).

**Belgeler**

| Dosya | Değişiklik ve neden |
|---|---|
| [`docs/client/client_architecture_spec.md`](docs/client/client_architecture_spec.md) | API tablosuna kart ve deneme görseli için `size=small`, yedek davranış ve 422 |
| [`docs/security/threat-model.md`](docs/security/threat-model.md) | Yetkisiz okuma satırı: parametre yalnız denetimden geçen anahtarın dosyasını seçer |
| [`SECURITY.md`](SECURITY.md) | Yetkisiz okuma ve deneme fotoğrafı satırlarına iki boyun ortak denetimi ve yeni testler |
| [`docs/TESTING.md`](docs/TESTING.md) | “Gizlilik ve okuma” satırına küçük boy testleri |

**Doğrulama** · `uv run pytest tests/test_cards.py tests/test_validation_responses.py tests/test_permissions.py tests/test_large_ids.py`, Ruff, ty. Commit: `feat(photos): serve the small copy on request`.

### Aşama 3 · Eski fotoğraflar ve işletim

#### 3.1 [`backend/app/services/images.py`](backend/app/services/images.py) (Modify)

- `_references(connection, key=None)` · `_Guard.references` içindeki sorgu dışarı alınır. `_Guard` onu denetimle birlikte çağırır. Neden: açılış denetimi kilit almadan aynı sorguyu kullanmalı.
- `fill_small(engine) -> Filled` · `Filled`, `created`, `existing`, `failed`, `over_limit` sayılarını taşır.
  1. Kullanılan anahtarlar kilitsiz okunur.
  2. Her anahtar için yeni oturum ve işlem açılır, ortak kilit alınır, referans yeniden okunur. Artık kullanılmıyorsa atlanır ve sayılmaz.
  3. Küçük dosya sağlamsa `existing`. Yoksa veya bozuksa 1600 px açılır, yönü düzeltilir, bilgisi temizlenir ve `_encode_small` çalışır. Bozuk dosya `_remove`, yenisi `_write` ile değişir.
  4. Kaynak eksikse veya depo hata verirse `failed` artar, sıradaki anahtara geçilir. Veritabanı hatası komutu 1 koduyla bitirir.
  5. `over_limit`, üretilen ve var olanlardan 65.000 baytı aşanları sayar.
- `missing_small(engine) -> int` · Önce `v1/` listelenir, sonra anahtarlar okunur. Dizinde küçük adı bulunmayan anahtarları sayar. Dosya açmaz, kilit almaz.
- `__main__` · `cleanup` yanında `small` kabul edilir. Çıktı `created=… existing=… failed=… over_limit=…`. `failed` sıfır değilse çıkış kodu 1. Başka argüman yine 2.

#### 3.2 [`backend/app/main.py`](backend/app/main.py) (Modify)

`lifespan`, istek kabul etmeden önce `missing_small` çağırır. Sonuç sıfırdan büyükse modül günlüğüne tek bir WARNING yazar: sayı ve `python -m app.services.images small`. `StorageError`, `OSError` ve `SQLAlchemyError` yutulur, API açılır. Neden: unutulan komut ekranda görünmez.

#### 3.3 Testler

- [`backend/tests/photo_cases.py`](backend/tests/photo_cases.py) (Modify)
  - `test_fill_small` · Eksik `v1/` kartı, eksik kök kartı, eksik deneme, bozuk küçük dosya, sağlam küçük dosya, 1600 px’i olmayan kart. İlk koşu 4 / 1 / 1, ikinci koşu 0 / 5 / 1 (`created` / `existing` / `failed`). 1600 px baytları ve sağlam dosyanın inode’u değişmez. Ardından sweep `(0, 0)`.
  - `test_fill_small_counts_heavy_files` · `_SMALL_LIMIT` 1 yapılınca `over_limit`, üretilen ve var olanların toplamıdır.
  - `test_fill_small_rechecks_the_reference` · Anahtar listelendikten sonra değişirse eski anahtara dosya yazılmaz.
  - `test_fill_small_waits_for_cleanup` · Temizlik kilidi tutarken komut bekler, sonra tamamlar.
  - `test_missing_small` · Sayı doğru, bakım kilidi tutulurken de döner, komuttan sonra sıfır.
- [`backend/tests/test_health.py`](backend/tests/test_health.py) (Modify)
  - `test_startup_warns_about_missing_small_photos` · Sahte sayı 3 → tek uyarı, sayı ve komut var. Sıfırda uyarı yok.
  - `test_startup_continues_when_the_photo_check_fails` · Üç hata türünde de API açılır ve `/api/health` 200 döner.
- [`backend/tests/test_photo_persistence.py`](backend/tests/test_photo_persistence.py) (Modify) · `test_private_volume_survives_recreation` sonuna eski kurulum provası eklenir. Bütün `.small.webp` dosyaları silinir, API yeniden başlar. Günlükte tek uyarı vardır, anahtar yoktur. `size=small` 1600 px’i döndürür. `small` komutu `failed=0` ile biter, `size=small` artık küçük dosyayı döndürür, parametresiz baytlar değişmez. Ardından `cleanup` çıktısı `removed=0 failed=0` olur.

#### 3.4 Belgeler

| Dosya | Değişiklik ve neden |
|---|---|
| [`README.md`](README.md) | **Yeni “Küçük fotoğraf boyuna geçiş” adımları** · Yedek al, `docker compose stop web`, `docker compose up -d --build --wait api`, `docker compose exec -T api python -m app.services.images small`, `failed=0` ise `docker compose up -d --build --wait web`. **`failed` sıfır değilse** web açılmaz, 1600 px dosyaları yedekle karşılaştırılır. **Geri yükleme** · Yedekte küçük dosya yoksa aynı komut. **Geri dönüş** · Eski sürüm küçük dosyaları tanımaz, yeniden yükseltince `small`, sonra `cleanup` |
| [`docs/data/architecture_spec.md`](docs/data/architecture_spec.md) | Eski kayıtların tamamlanması, kilit ve açılış denetimi |
| [`docs/TESTING.md`](docs/TESTING.md) | “Yarış ve kalıcılık” satırına komut ve eski kurulum provası |

**Doğrulama** · `uv run pytest tests/test_photo_persistence.py tests/test_health.py`, Ruff, ty. README adımları boş volume’lu ayrı bir projede bir kez uygulanır. Commit: `feat(photos): backfill small copies of existing photos`.

### Aşama 4 · İstemci

| Dosya | Ne değişir | Neden |
|---|---|---|
| [`frontend/components/cards/CardPreview.tsx`](frontend/components/cards/CardPreview.tsx) (Modify) | `Photo`, `full?: boolean` alır. Verilmezse adrese `size=small` ekler, adreste `?` varsa `&` kullanır (`?v=2&size=small`). Yeni `PhotoLink({ src, author? })`: parametresiz adres, `target="_blank"`, `rel="noopener"`, `inline-flex min-h-11 items-center`, metin “Fotoğrafı büyük aç (yeni sekme)”. `author` varsa `aria-label` = görünen metin + `" — "` + ad | Adres tek yerde kurulur. Görünen metin erişilebilir adın başında kalır |
| [`frontend/components/cards/CardDetail.tsx`](frontend/components/cards/CardDetail.tsx) (Modify) | `Photo` ve `PhotoLink` tek bir `min-w-0` kapta durur | `.detail-layout` ilk ve son çocuğa sütun verir, üçüncü çocuk düzeni bozar |
| [`frontend/components/trials/TrialList.tsx`](frontend/components/trials/TrialList.tsx) (Modify) | Fotoğraflı denemede `Photo` altına `PhotoLink`, `author={row.author}` | Deneme fotoğrafının ayrıntısı da açılabilmeli |
| [`frontend/components/reviews/ReviewQueue.tsx`](frontend/components/reviews/ReviewQueue.tsx) (Modify) | `Photo`’ya `full` verilir | İnceleyen 1600 px’e bakarak karar verir |

Bağlantı, görsel yüklenemese de kalır. [`MyCards.tsx`](frontend/components/cards/MyCards.tsx) ve [`PhotoInput.tsx`](frontend/components/ui/PhotoInput.tsx) değişmez, `Photo` varsayılanıyla küçük boyu alır.

**Değişen mevcut testler**

| Test | Yeni beklenti |
|---|---|
| [`correction-form.test.tsx`](frontend/tests/correction-form.test.tsx) · “fills the form from the row and keeps the stored photo” | Adresler `?v=2&size=small` ve `?v=3&size=small` ile biter |
| [`my-cards.test.tsx`](frontend/tests/my-cards.test.tsx) · “labels each status, links only readable cards and reloads replaced photos” | Adres `?v=2&size=small` ile biter |
| [`accessibility.spec.ts`](frontend/e2e/accessibility.spec.ts) · “keyboard and axe cover discovery, trial errors and success in …” | Detay açılınca “Denedim” düğmesine 3 yerine 4 Tab ile varılır. Üçüncü Tab yeni bağlantıya odaklanır |

**Yeni testler**

- [`photo-input.test.tsx`](frontend/tests/photo-input.test.tsx) (Modify) · `/one` → `/one?size=small`, `/one?v=2` → `/one?v=2&size=small`, `full` → adres aynen.
- [`card-access.test.tsx`](frontend/tests/card-access.test.tsx) (Modify) · Detayda kart ve deneme bağlantısı parametresiz adrese gider, yeni sekmede açılır, denemede yazarın adı duyulur. Görsel hatasından sonra bağlantı kalır. Fotoğrafsız denemede bağlantı yok.
- [`trials.spec.ts`](frontend/e2e/trials.spec.ts) (Modify) · Not yazılır, bağlantı açılır. Yeni sekme parametresiz adreste `image/webp` alır. Kart sekmesine dönünce not yerindedir.
- **Değişmeden geçmeli** · `review-queue.test.tsx` (`?v=3` ile biten adres 1600 px’i kanıtlar), `responsive.spec.ts` (320 px ve %200 metinde bağlantı da taranır), `network.spec.ts` (istek sayısı 5 ve 7), `moderation.spec.ts`, `card-access.spec.ts`.

**Belgeler**

| Dosya | Değişiklik ve neden |
|---|---|
| [`DESIGN.md`](DESIGN.md) | “Fotoğraf” maddesi `srcset` öneriyor. Yerine tek küçük boy, inceleme istisnası ve bağlantının yeri |
| [`docs/design/PRODUCT_DESIGN_SPEC.md`](docs/design/PRODUCT_DESIGN_SPEC.md) | “Detay sırası”: tam fotoğraftan sonra “Fotoğrafı büyük aç” |
| [`docs/client/client_architecture_spec.md`](docs/client/client_architecture_spec.md) | “İlk ekran görseline öncelik ver” cümlesi ölçümle gereksiz çıktı, tek küçük boyla değişir. Yeni sekme ve sade hata yanıtı sınırı eklenir |
| [`docs/TESTING.md`](docs/TESTING.md) | “Erişilebilirlik” satırına bağlantı ve korunan not |

**Doğrulama** · `npm run lint`, Prettier, tip kontrolü, `npm test`, `npm run build`, ardından izole ortamda `accessibility`, `trials`, `responsive`, `network`, `moderation` ve `card-access` testleri. Commit: `feat(photos): show the small copy and link to the full photo`.

### Aşama 5 · K9 testi ve kayıtlar

#### 5.1 [`backend/tests/seed.py`](backend/tests/seed.py) (Modify)

- `sample_photo(width, height) -> bytes` · 1.5’teki iki katmanlı tarif, üçüncü katman yok, ayrıntı 0,16, JPEG kalite 90, `random.Random(1)`. Ruff’un S311 kuralı bu satırda gerekçesiyle kapatılır, çünkü değer güvenlik için kullanılmaz.
- İki yeni hedef: `--photo-landscape` (2000 × 1500) ve `--photo-portrait` (1500 × 2000) tek satır base64 yazar.
- 29 Aralık 2026’da denenen küçük dosyalar: yatay 60.994, dikey 61.410 bayt, ikisi de 800 px. JPEG’ler yaklaşık 615 KB.

Neden: fotoğraflar her koşuda aynı olur, depoya ikili dosya eklenmez.

#### 5.2 [`frontend/e2e/accounts.ts`](frontend/e2e/accounts.ts) (Modify)

- `docker exec` çağrısı `invitations` içinden ortak bir yardımcıya alınır ve `maxBuffer` 8 MB olur. İki fotoğraf Node’un 1 MB varsayılanını aşar.
- `samplePhotos()` yatay ve dikey JPEG’i döndürür. `createCard(page, title, photo?)` isteğe bağlı dosya alır, verilmezse bugünkü `food.webp` kalır.

#### 5.3 [`frontend/e2e/performance.spec.ts`](frontend/e2e/performance.spec.ts) (Modify)

- **Hazırlık** · Dosya başında bir kez: yazar 12 kart yükler (yatay ve dikey sırayla), inceleyen API ile onaylar. En yeni 12 kart akışın ilk sayfasını doldurur. Bu proje en son çalıştığı için başka testin sırasını bozmaz.
- **Değişen mevcut testler**

| Bugün | Yeni hâli |
|---|---|
| `the feed meets the loading and save budget on a slow phone` | Aynı ad, ilk sayfada yeni 12 kart |
| `the direct detail meets …` (`/cards/37`) | İki test: `the landscape detail meets …` ve `the portrait detail meets …` |

- **Bütçeler aynı** · LCP ≤ 2500 ms, CLS ≤ 0,1, kaydetme ≤ 200 ms, yazı ≤ 160 KiB, beşer koşu.
- **Yeni denetim** · Her koşuda en az bir fotoğraf iner. İnen her fotoğrafın adresi `size=small` ile biter, `encodedBodySize` 55.000–65.000 bayttır, görüntünün uzun kenarı 800 px’tir. 1600 px’e dönüş veya hafif örnek bu yüzden testi geçemez.
- Dosya başındaki 15–26 KB notu kaldırılır.
- **CI riski** · 65 KB’lık fotoğraflar yerelde yaklaşık 2,0–2,1 sn verdi. Daha yavaş CI makinesi bütçeyi aşarsa sonuç sahibe döner.

#### 5.4 Belgeler

| Dosya | Değişiklik ve neden |
|---|---|
| [`docs/PILOT_READINESS.md`](docs/PILOT_READINESS.md) | Yeni K9 tablosu, K9 satırı, 1 numaralı engel ve sürüm. Elle kontrollere 800 px, 640 px ve kalite 55 için telefonda ayrıntı onayı ve korunan not |
| [`docs/TESTING.md`](docs/TESTING.md) | “Hız” satırındaki 15–26 KB cümlesi yeni örneklerle değişir |
| [`docs/PLAN.md`](docs/PLAN.md) | Faz 5 ve sıra tablosunda K9’un güncel durumu |
| [`docs/STATUS.md`](docs/STATUS.md) | En üste sonuç, karar, doğrulama, etki ve sonraki adım |

**Doğrulama** · Temiz izole ortamda tam Playwright koşusu, ardından yalnız hız projesi bir kez daha. Commit: `test(performance): measure K9 with realistic uploaded photos`.

### Değişmeyecek dosyalar

| Dosya | Neden |
|---|---|
| `compose.yaml`, `compose.e2e.yaml`, `backend/Dockerfile` | Aynı volume ve `v1/` dizini. Test ortamı `backend/tests` klasörünü zaten bağlıyor |
| `backend/pyproject.toml`, `backend/uv.lock`, `frontend/package.json` ve kilidi | Yeni bağımlılık yok |
| `.github/ci.py`, `.github/workflows/ci.yml` | Değişen yollar bugünkü kurallarla bütün işleri başlatıyor |
| `backend/migrations/`, `backend/app/models.py`, `backend/app/schemas.py` | Ad anahtardan hesaplanır, yanıt alanları aynı |
| `frontend/next.config.ts`, `frontend/playwright.config.ts` | Vekil sorguyu taşıyor, hız testi zaten en son |
| `docs/TECH_STACK.md`, `docs/INTENT.md`, `docs/agent/memory_architecture_spec.md` | Teknoloji, ürün hedefi ve ajan erişimi değişmiyor |

### Verification Plan

- **Backend** · `backend` içinde `uv lock --check`, `uv run ruff check . ../.github`, `uv run ruff format --check . ../.github`, `uv run ty check`, `uv run pytest`. Docker çalışmalı.
- **Frontend** · `frontend` içinde ESLint, Prettier, tip kontrolü, Vitest ve üretim derlemesi. Komutlar [CI](.github/workflows/ci.yml) ile aynı.
- **Tarayıcı** · [İzole ortamda](compose.e2e.yaml) bütün Playwright projeleri.
- **Depo** · `python -m unittest discover -s .github`, belge bağlantıları, `git diff --check`.

| Hedef | Kanıt |
|---|---|
| 1 Hız | 5.3, üç ekran |
| 2 Boy kuralı | 1.2 |
| 3 Nerede | 4. aşamanın Vitest testleri ve değişmeyen `review-queue.test.tsx` |
| 4 Ayrıntı | 4. aşamadaki yeni sekme testi ve telefonda kontrol |
| 5 Eski fotoğraflar | 3.3 |
| 6 Erişim | 2. aşamadaki erişim testi, `test_permissions.py` |
| 7 Kapasite | 1.5 |
| 8 İşletim | 3.3’teki prova, `test_sweep`, README adımlarının denenmesi |

**Birleştirmeden önce sahibin yapacakları**

1. 800 px, 640 px ve kalite 55 örneklerini telefonda birlikte onaylamak. Birinde bağlantı noktası veya malzeme seçilmiyorsa ama 1600 px’te seçiliyorsa boy kuralı yeniden ele alınır.
2. Gerçek telefonda not yazıp fotoğrafı yeni sekmede açmak ve dönmek. Not kaybolursa karar yeniden ele alınır.
3. Push ve PR.

---

*Drafted with EGM*
