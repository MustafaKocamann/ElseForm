# K9 · Küçük fotoğraf boyu

* **Author:** Mustafa Kocaman
* **Status:** Draft · Hedefler, kapsam, teknik plan, reddedilen seçenekler ve uygulama planı 29 Aralık 2026’da onaylandı. Bağımsız incelemenin 5–9. aşamaları bitti, bulguları işlendi. Uygulama onayı bekleniyor
* **Date:** 2026-12-29

## Overview

ElseForm’da kart, gündelik bir fikri fotoğraf, başlık ve kısa açıklamayla anlatır. Deneme, bir üyenin o fikri uygulayınca bıraktığı sonuç, not ve isteğe bağlı fotoğraftır. Bağlantı noktası, çözümdeki parçaların birbirine tutunduğu yerdir. Kart durumları [SPEC 2.3](docs/SPEC.md#23-yayın-ve-arşiv-kuralları) içindedir.

Kart okuyan kişi, akışta ve detayda fotoğrafı yavaş bir telefonda da 2,5 saniye içinde görebilmeli. Bunun için sunucu her fotoğrafın bir küçük boyunu sunar. Bugünkü 1600 px’lik fotoğraf saklanır, inceleme ekranında kullanılır ve detaydan açılabilir.

Dayanak: [kavram özeti](concepts_brief.md) ve [K9 ölçümleri](docs/PILOT_READINESS.md#k9-ölçümü).

## The Problem

Sunucu listede de detayda da aynı 1600 px’lik dosyayı gönderiyor. 310 KB’lık fotoğraflarla medyan LCP akışta 8,3 sn, detayda 3,9 sn. Hız ölçütü K9’un bütçesi 2,5 sn olduğu için ölçüt karşılanmıyor. Bu, pilotu engelleyen dört bulgudan biri.

CI bu hatayı göstermiyor, çünkü test fotoğrafları 15–26 KB. Yükleme sırasını değiştirmek de yetmiyor: 1600 px’te akışı en iyi 4,2 sn’ye indirdi, bütçe yine aşıldı. Küçük boyda ise fark yaratmadı.

## Goals

1. **Hız** · K9 akışta ve doğrudan detayda geçer: medyan LCP ≤ 2,5 sn, CLS ≤ 0,1. Test, gerçek yükleme yolundan geçmiş yatay ve dikey fotoğraflar kullanır. Küçük dosyalar 65 KB sınırına yakın olur.
2. **Boy kuralı** · Uzun kenar 800 px, WebP kalite 75. Dosya 65.000 baytı aşarsa uzun kenar 640 px olur, yine aşarsa kalite bir kez 55’e iner. 800 px dosya 101.500 baytı aşarsa 640 px kalite 75 denenmez, doğrudan kalite 55 kullanılır. Bu son dosya sınırı aşsa da kullanılır, yükleme reddedilmez. Fotoğraf büyütülmez ve kırpılmaz. Yönü ve saydamlığı korunur, konum bilgisi taşınmaz.
3. **Nerede** · Akış, Kaydedilenler, Kartlarım, detay, deneme fotoğrafları ve düzeltme formu küçük boyu gösterir. İnceleme ekranı 1600 px’i tam kadrajla göstermeye devam eder.
4. **Ayrıntıya erişim** · Okuyucu detaydaki kart ve deneme fotoğraflarının 1600 px’lik hâlini açabilir. Bunu yaparken yazmakta olduğu deneme notunu kaybetmez.
5. **Eski fotoğraflar** · Daha önce yüklenenler de yeniden yükleme istemeden aynı kurala uyar. Saklı 1600 px dosyaların baytları değişmez. Bugünkü fotoğraf adresleri 1600 px döndürmeyi sürdürür.
6. **Erişim** · Küçük boy, 1600 px ile aynı oturum ve kart durumu denetiminden geçer. Yetkisiz istek iki boyda da aynı 401 veya 404 yanıtını alır. Yanıtlar `private, no-store` kalır.
7. **Kapasite** · Aynı anda en fazla iki görsel işlenir ve yükleme sınırı değişmez. Eski sürümle aynı oturumda ölçülünce tek yüklemenin ortanca süresi en fazla %20, API’nin tepe belleği en fazla 10 MiB artar. 4 göndericili yoğun yüklemede aynı sürede kabul edilen yükleme en fazla %17 azalır, bu da yaklaşık %20 yavaşlamaya denktir.
8. **İşletim** · Yedekten dönen kurulum iki boyu da sunar, yedekte küçük dosyalar yoksa önce `small` komutu çalışır. Temizlik kullanılan boyu silmez, sahipsiz boy bırakmaz. Önceki sürüme dönülürse bütün fotoğraflar okunabilir kalır.

**Dayanak ölçüm (29 Aralık 2026)** · API imajında tek bir 12 MP JPEG. Küçük boyu yüklemede üretmek işlemi 842 ms’den 918 ms’ye (%9), iki eşzamanlı yüklemede 1162 ms’den 1323 ms’ye (%14) çıkardı. Başka ağırlıklarda tek yüklemenin ek süresi %8–17 ([1. bölüm](#1-küçük-dosyayı-üretmek)). Yalnız görsel işleyen süreçte tepe bellek 209 ve 210 MB, yani değişmedi. API’nin yük altındaki bugünkü tepesi ise 258–260 MiB ([pilot kaydı](docs/PILOT_READINESS.md#kapasite)). Yeni kodun buna etkisi uygulamanın ilk adımında ölçülür. Küçük boyu her okumada üretmek fotoğraf başına 105–245 ms işlem istedi.

## Non-Goals

- İkinci ek boy, `srcset` ve yükleme sırasının değiştirilmesi. Ölçüm gerektirmedi.
- 1600 px ve kalite 85 kararının, kabul edilen dosya türlerinin veya 5 MB sınırının değiştirilmesi.
- Uygulama içi yakınlaştırma ekranı. Var olan detay penceresinin üstüne ikinci bir katman ekler.
- Forma çekim yönlendirmesi eklenmesi. Ayrı ve küçük bir metin değişikliği olarak ele alınır.
- Yazı tiplerinin küçültülmesi, HTTP/2 ayarı, CDN veya dış görsel hizmeti.
- Kart başına birden çok fotoğraf ve video.

## Open Questions

Bu planda ölçülmeyecek:

- Telefonla çekilmiş fotoğrafların gerçek ağırlık dağılımı. Pilotun 7. gününde yalnız 65 KB’ı aşanların payına bakılır (9. bölüm).
- Detaydaki deneme fotoğraflarının hıza etkisi. İlk sayfada en çok 5 fotoğraf olabilir, K9 detay kartında deneme fotoğrafı yok.
- HTTPS ve HTTP/2 üzerinden hız. Pilot sunucusu seçilince ölçülmeli.

## Critical User Journeys (CUJs)

### CUJ 1: Akıştan fikre

* **Given**: Oturumu açık okuyucu, yavaş telefon, boş önbellek.
* **When**: Akışı açar, ilk karta dokunur.
* **Then**: Fotoğrafı akışta 2,5 sn içinde görür. Detayda bağlantı noktasını ve malzemeyi seçebilir. Doğrudan açılan detayda metin kaymaz (CLS ≤ 0,1).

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
    O[Eski fotoğraflar] -->|small komutu| K
    D --> R{Oturum ve kart durumu denetimi}
    R -->|size=small| S[Akış, listeler, detay, düzeltme formu]
    R -->|parametresiz| T[İnceleme ve büyük aç]
```

### 1. Küçük dosyayı üretmek

Üretim [fotoğraf servisinde](backend/app/services/images.py), 1600 px dosyayla aynı iş içinde yapılır. Yeni bir kuyruk veya üçüncü bir işlem yeri açılmaz.

1. Bellekteki 1600 px görüntünün uzun kenarı 800 px’e indirilir ve kalite 75 ile kodlanır.
2. Sonuç 65.000 baytı aşarsa uzun kenar 640 px olur, kalite 75 kalır. Sonuç 101.500 baytı aşmışsa bu adım atlanır.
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

Bu seçimler olmadan ağır fotoğraf aynı imajda %33–38, yalnız hızlı ayarla %21–23 ek süre istiyordu. İki eşzamanlı yüklemede toplam süre dört örnekte %2 azalma ile %19 artış arasında değişti, birinde %35 arttı. Koşular arası fark büyük olduğu için durma koşulu bu süreye değil, yoğun yüklemede kabul edilen yükleme sayısına bakar. API’nin tepe belleği bu yolla ölçülmedi.

800 px dosyası yaklaşık 93–101,5 KB olan fotoğraflar üç kez kodlanabilir. Bu dar aralık ölçülmedi, ek süresi yaklaşık %16–20 olabilir (hesap), yani sınıra yakın.

> **Durma koşulu** · Uygulamanın ilk adımı bu ölçümü gerçek yükleme yolunda, üç kodlamalı aralık dahil, tek ve iki eşzamanlı yüklemeyle tekrarlar. [Hedef 7](#goals)’deki üç sınırdan biri aşılırsa iş durur ve karar sahibe döner. Yöntem 1.5’tedir. Tepe belleğin 260 MiB’ı geçmesi tek başına işi durdurmaz, kaydedilir.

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

- **Tekrar çalıştırılabilir** · Sağlam küçük dosyalara dokunmaz. Yarıda kalırsa baştan çalıştırılır. Sonunda üretilen, var olan, kayıp ve başarısız sayılarını yazar. Kayıp, 1600 px dosyası eksik veya bozuk fotoğraftır. Başarısız, depo veya işleme hatasıdır.
- **Yarış** · Tek bir veritabanı kilidinin iki kipi var: yükleme ve `small` paylaşımlı, temizlik özel alır. `small` her fotoğrafta kilidi alır ve anahtarın hâlâ kullanıldığını yeniden denetler. Temizlikle aynı anda dosya değiştiremez.
- **İki iş sınırı** · Komut API’den ayrı bir süreçtir, yani API’nin iki yerini paylaşmaz. Üçüncü bir görsel işi işlemciyi ve belleği zorlamasın diye web durdurulmuşken çalışır. O sırada dışarıdan yükleme gelemez. Web yanlışlıkla açık kalırsa veri bozulmaz, yarışı kilit çözer.
- **Süre** · Fotoğraf başına ölçülen 105–245 ms ile 1000 fotoğrafın yalnız görüntü işlemesi yaklaşık 2–4 dakika sürer (hesap). Kilit ve disk yazma buna eklenir.

Komut üç durumda çalışır: bu sürüme ilk geçişte, küçük dosya içermeyen bir yedekten dönünce ve eski sürüme dönüp yeniden yükseltince. Üçünde de önce web durdurulur.

**Unutulursa** · API her açılışta kullanılan anahtarları küçük dosya adlarıyla karşılaştırır. 1600 px dosyası da kayıp olan fotoğrafı saymaz, çünkü komut onu düzeltemez ve uyarı hiç susmazdı. Eksik varsa günlüğe sayıyı, önce web’in durdurulacağını ve çalıştırılacak komutu yazan tek bir uyarı bırakır. Görsel açmaz, dosya yolu veya anahtar yazmaz. Veritabanı veya depo henüz hazır değilse denetim atlanır, API yine açılır.

### 5. Temizlik ve kesin geri alma

- **Temizlik** · Küçük dosyaları da tarar. Kullanılan anahtarlardan hesaplanan adları korur, kalanları siler. Reddedilip değiştirilen bir fotoğrafın iki dosyası da böylece gider. Çıktıdaki sayı dosya sayısıdır, bu yüzden fotoğraf başına ikiye çıkabilir.
- **Kesin geri alma** · Kayıt oluşmadıysa yüklemenin iki dosyası da hemen silinir. Biri silinemezse bugünkü gibi 503 döner ve kalanı temizlik alır.
- **Belirsiz sonuç** · İki dosya da yerinde kalır, temizlik veritabanına göre karar verir.

### 6. İstemci

- **Tek yerde adres** · [Photo](frontend/components/cards/CardPreview.tsx) bileşeni küçük boyu varsayılan olarak ister. Yalnız [inceleme ekranı](frontend/components/reviews/ReviewQueue.tsx) 1600 px istediğini açıkça belirtir. Adres kurucu, Kartlarım’daki `?v=` parametresini korur.
- **Büyük aç** · Detaydaki kart ve deneme fotoğraflarının altına “Fotoğrafı büyük aç (yeni sekme)” bağlantısı gelir. Bugünkü parametresiz adresi yeni sekmede açar. Kart sekmesi açık kalır, sayfa yeniden yüklenmedikçe deneme notu korunur. Telefonun arka plandaki sekmeyi yeniden yükleyip yüklemediği denenmedi (9. bölüm).
- **Erişilebilirlik** · Bağlantının dokunma alanı en az 44 px olur. Deneme fotoğrafında ekran okuyucu, denemeyi yazanın adını da duyurur. Fotoğrafın üstüne işlem konmaz ([DESIGN.md](DESIGN.md)).
- **Hata** · Kart o sırada kapanırsa veya oturum biterse yeni sekmede sunucunun sade hata yanıtı görünür.

### 7. K9 testi

[Bugünkü test](frontend/e2e/performance.spec.ts) kökteki 15–26 KB’lık örnekleri kullanıyor. Yeni test, gerçek yükleme yolundan geçmiş yatay ve dikey fotoğraflarla çalışır. Fotoğraflar her koşuda aynı sonucu verecek biçimde üretilir ve küçük dosyaları 65 KB sınırına yakın olur.

Test süreyle birlikte gelen dosyayı da doğrular: uzun kenar en fazla 800 px, ağırlık 55.000–65.000 bayt. Böylece 1600 px’e sessizce dönülmesi veya fazla hafif bir örnek testi geçiremez.

### 8. Devreye alma ve geri dönüş

1. Yedek alınır, web durdurulur.
2. Yeni API başlar ve eksik küçük dosyaları günlüğe yazar. `small` komutu çalışır, başarısız sayısı sıfır olmalıdır. Kayıp varsa işletmen doğru deponun bağlı olduğunu ve dosyanın yedekte de bulunmadığını denetler, sonra devam edebilir.
3. Yeni web başlar.

- **Sıra bozulursa** · Eski API bilinmeyen `size` parametresini yok sayar ve 1600 px gönderir. Eski web parametre göndermez. İki durumda da fotoğraflar görünür.
- **Geri dönüş** · 1600 px dosyalar ve şema değişmediği için eski sürüm bütün fotoğrafları okur. Eski temizlik küçük dosyaları tanımaz ve silmez. Yeniden yükseltince `small` ve ardından `cleanup` çalıştırılır.
- **Yedek** · Yedekleme komutları değişmez, çünkü yedek dizinin tamamını alır. Sınırdaki küçük dosya, bugünkü ayrıntılı örneğin 540 KB’ının yaklaşık %12’si, ölçülen en ağırı (92 KB) %17’si kadar yer ekler.
- **Geri yükleme** · Yedekte küçük dosya yoksa bir adım eklenir. Sıra: API, `small`, web.

### 9. Riskler ve sınırlar

| Risk | Etki | Önlem |
|---|---|---|
| Çok ağır fotoğraf kalite 55’te de 65 KB’ı aşar | O kartta 2,5 sn garanti edilmez | Sahip pilotun 7. gününde, web açıkken, README’deki salt okunur komutla küçük dosyaları boyutuna göre sayar. Sınırı aşanların bütün küçük dosyalara oranı %5’i geçerse boy kuralı yeniden ele alınır |
| 800 px, 640 px veya kalite 55 ayrıntıyı bozar | Bağlantı noktası seçilemeyebilir. Detay penceresi 656 px’e kadar genişlediği için dikey fotoğraf bilgisayarda büyütülerek gösterilir | Sahip, gerçek yükleme koduyla üretilmiş üç hâli de telefonda onaylar, bilgisayarda da bakar. Ölçüt: 1600 px’te seçilen bağlantı noktası ve malzeme küçük boyda da seçilir. Onaydan önce 2. aşamaya başlanmaz. “Büyük aç” 1600 px’i gösterir |
| `small` komutu unutulur | Eski fotoğraflar yavaş kalır, ekranda hata görünmez | README adımı ve her API açılışında günlük uyarısı |
| Telefon arka plandaki kart sekmesini yeniden yükler | Deneme notu kaybolabilir | Kod yazılmadan önce gerçek telefonda denenir. Kaybolursa uygulama başlamaz, karar sahibe döner |
| API’nin tepe belleği bugün 258–260 MiB | Küçük bir artış 260’ı geçirir | İlk adımda iki sürüm ölçülür, durma koşulu artışa bakar |
| Yükleme uzayınca iki yer daha geç boşalır | Yoğun anda daha çok yükleme 503 alır | 4 göndericiyle iki sürümün kabul ettiği yükleme sayısı karşılaştırılır, durma koşuluna girer. 503 sayısı kaydedilir |
| Küçük dosya bozulur veya çalışırken eksilir | O fotoğraf uyarısız 1600 px gelir, yavaş açılır | `small` yeniden çalışınca sayılır ve düzelir. Eksik dosyayı sonraki açılış uyarısı da gösterir |
| İki dosyadan biri silinemez | Sahipsiz dosya kalır | Sonraki temizlik siler |

## Alternatives Considered

### Sahibin reddettiği seçenekler

**Kapsam ve boy** · Seçilen: tek ek boy, 800 px, ağırsa 640 px.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| Yalnız yükleme sırasını değiştirmek | API ve depo değişmez | Akış 1600 px’te 8,3 sn’den en iyi 4,2 sn’ye indi, bütçe 2,5 sn |
| İki ek boy ve uygulama içi büyütme ekranı | Her ekrana özel boy | Tek boy iki ekranda da bütçeye sığdı. İkinci katman Geri, Escape ve odak davranışını yeniden tanımlatır |
| Her fotoğrafta sabit 800 px | Tek adım, daha net | Ağır örnek 87 KB çıktı. 77 KB’lık dosya bile detayda 2632 ms ile kaldı |
| Her fotoğrafta sabit 640 px | Hız payı en yüksek | Ajanın karşılaştırmasında ayrıntılar 640 px’te de seçildi, ama dikey fotoğraflar yumuşak kaldı, 800 px daha netti. Sahibin telefonda onayı bekleniyor |

**Üretim yeri** · Seçilen: yüklemede üretip saklamak.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| İlk okumada üretip saklamak | Eski fotoğraflar kendiliğinden tamamlanır | İlk okuyan bekler. Okuma yolu dosya yazmaya başlar, yarışlar çözülmelidir. Eski fotoğraflarla dolu akış iki işlik sınıra takılabilir |
| Her okumada üretmek | Depo, temizlik ve yedek değişmez | Her gösterim 105–245 ms işlem ister. Yanıtlar `no-store` olduğu için bu iş her seferinde tekrarlanır |

**640 px’te de ağır kalan fotoğraf** · Seçilen: kaliteyi bir kez 55’e indirmek.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| 480 px’e inmek | Daha çok fotoğraf sınıra sığar | Dikey 3:4 fotoğrafın genişliği 360 px’e düşer, bağlantı noktası seçilemeyebilir. Okunabilirliği denenmedi |
| Olduğu gibi kabul etmek | Ek iş yok | 73–109 KB’lık dosyalar bütçeyi aşma riskini taşır |

**Süre sınırı** · Seçilen: 1. bölümdeki üç seçim birlikte.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| %20 sınırını ağır fotoğrafta gevşetmek | Dosyalar 4–5 KB küçük kalır | İki işlik yer daha geç boşalır, yoğun yüklemede 503 artar |
| Boyu 1600 px dosyanın ağırlığından tahmin etmek | Her fotoğraf bir kez kodlanır | Küçük dosyanın ağırlığı ölçülmeden tahmin edilir, 65 KB’ı aşan fotoğraf artar. Eşikler gerçek fotoğraflarla ayarlanmalıdır |

Yukarıda, 1. bölümde anlatılan atlama bu tahminden farklıdır. Gerçek 800 px dosyaya bakar. Seyrek olarak sığabilecek bir denemeyi de atlayabilir.

**1600 px’in açılışı** · Seçilen: yeni sekme.

| Seçenek | Artısı | Rejected by author |
|---|---|---|
| Aynı sekmede ayrı sayfa | Kapanan kartta anlaşılır mesaj gösterilebilir | Deneme notu yalnız sayfa belleğinde. Not ve fotoğraf için yeni bir taslak düzeni gerekir |

### Taslakta elenen seçenekler

Bunları taslak eledi, sahip 29 Aralık 2026’da onayladı. Son beş satır bağımsız incelemeden sonra eklendi.

| Seçenek | Artısı | Elenme gerekçesi |
|---|---|---|
| Eksik küçük dosyaları API’nin açılışta kendisinin üretmesi | Unutulacak komut kalmaz | İki işlik yerden birini dakikalarca kullanır, o sırada ikinci yükleme 503 alabilir. API’ye arka plan işi ve onun hata yönetimi eklenir. Açılış uyarısı aynı eksikliği daha az kodla görünür kılar |
| Küçük dosyanın adını yeni bir veritabanı sütununda tutmak | Ad kuralı serbest kalır | Migration ve geri dönüş adımı gerekir. Ad zaten anahtardan hesaplanabiliyor |
| Küçük boy için ayrı rotalar | Adres daha açık okunur | Kart ve deneme için iki yeni rota, aynı erişim denetimini ikinci kez taşır. Biri değişip öteki kalırsa kapalı kart açığa çıkabilir |
| Fotoğraf görüntülenirken 1600 px’e kendiliğinden geçmek | Dokunmadan ayrıntı | Her açılışta yaklaşık 310 KB fazla veri iner |
| Ağır fotoğrafı doğrudan 640 px, kalite 55 yapmak | Tek eşik, en fazla iki kodlama | 640 px, kalite 75’e sığan fotoğraflar da kalite 55’e inerdi |
| Ağır fotoğrafta 800 px’i koruyup kaliteyi düşürmek | Boy değişmez | 800 px, 640 px’ten yaklaşık %56 fazla piksel taşır, sınıra inmek için kalite daha çok düşer. Denenmedi |
| Next.js görsel iyileştirmesi | Boyları çatı üretir | Özel fotoğraf herkese açık bir iyileştirme adresine taşınmamalı ([DESIGN.md](DESIGN.md)) |
| `small` komutunu Compose’da bir kez çalışan servis yapmak | Unutulacak adım kalmaz | İlk kurulumda tablo henüz yokken başarısız olur, her açılışta bütün küçük dosyaları tarar |
| Açılış uyarısı olmadan yalnız README adımı | API açılışına kod eklenmez | Unutulan komut hiçbir yerde görünmez, eski fotoğraflar sessizce yavaş kalır |

## Detailed Implementation Plan

### Sıra ve kurallar

Beş aşama, her biri ayrı yerel commit. Her aşamanın sonunda uygulama çalışır ve testler geçer. Kod, testi ve belgesi aynı commit’e girer.

| Aşama | Sonuç | Bağımlılık |
|---|---|---|
| 1 · Üretim, depo ve **durma ölçümü** | Yeni yüklemeler iki dosya bırakır. Kimse küçük dosyayı istemez | Yok |
| 2 · Okuma | API `size=small` yanıtlar | 1 ve sahibin boy onayı |
| 3 · Eski fotoğraflar | `small` komutu ve açılış uyarısı | 1 |
| 4 · İstemci | Ekranlar küçük boyu ister, “büyük aç” gelir | 2 |
| 5 · K9 testi ve kayıtlar | Gerçekçi fotoğraflarla K9 sonucu | 1–4 |

- **Ön koşul** · Kod yazılmadan önce sahip, bugünkü uygulamada gerçek telefonla dener: karta deneme notu yazar, fotoğrafı yeni sekmede açar, karta döner. Bağlantı henüz olmadığı için fotoğrafa uzun basılır. Telefon Android’dir. USB hata ayıklama açılır, `adb reverse tcp:3000 tcp:3000` çalıştırılır ve telefonda `http://127.0.0.1:3000` açılır. Böylece `WEB_ORIGIN` ve portlar değişmez. iPhone denenmez, bu sınır pilot kaydına yazılır. Not kaybolursa 1. aşama başlamaz, karar yeniden ele alınır.
- **Ölçümden önce yalnız 1. aşamanın kodu yazılır.** Gerçek yükleme yolu bu kod olmadan ölçülemez. Ölçüm geçmeden commit oluşturulmaz ve 2. aşamaya başlanmaz.
- **Boy onayı** · 1. aşamanın commit’inden sonra sahip örnekleri telefonda onaylar (1.5). Onay olmadan 2. ve sonraki aşamalara başlanmaz. Ret gelirse önce boy kuralı yeniden ele alınır.
- **Mevcut testler** · Aşağıda adı ve yeni beklentisi yazılı olanlar değişir ([test kuralı](docs/TESTING.md#test-yazarken)). Burada olmayan bir test başarısız olursa iş durur ve sahibe sorulur.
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
- `Created` · İki açık dosyayı tutar. 1600 px dosyası için `_name` ve `_file` adları korunur, küçük dosya yeni bir alana girer. `key_for` ve `close` arayüzü aynı kalır. Bu yüzden [cards.py](backend/app/services/cards.py) ve [trials.py](backend/app/services/trials.py) servisleri değişmez.
- `discard_unbound` · İki dosyayı da silmeyi dener. İkisi de silindiyse `True`, biri zaten yoksa veya değiştiyse `False` döner. Sistem hatası bugünkü gibi `StorageError` olur. İlk silme hata verse de ikincisi denenir. `False` ve `StorageError` kullanıcıya aynı 503’ü verir, kalan dosyayı temizlik alır.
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

Neden: her yükleme artık iki dosya bırakır. Yalnız dosya sayıları değişir, davranış beklentileri aynı kalır. “Sweep”, `cleanup` çağrısıdır. Çift (silinen, başarısız) sayısıdır.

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
| `test_replaced_receipt` | Sweep `(2, 0)`. Eski `Created` nesnesiyle geri alma yeni iki dosyaya da dokunmaz |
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

**Örnekler.** 12 MP JPEG, kalite 90, `random.Random(1)`. Tarif:

```text
üret(g, y, ayrıntı, ince):
  r = Random(1);  m = max(g, y)
  katman(n) = RGB görüntü, boyutu (g·n // m, y·n // m), baytları r.randbytes → BICUBIC ile (g, y)
  a = katman(10);  b = katman(500)                  # bu sırayla
  sonuç = blend(a, b, ayrıntı)                       # a × (1 − ayrıntı) + b × ayrıntı
  ince > 0 ise sonuç = blend(sonuç, katman(2000), ince)
```

Aşağıdaki örneklerde `ince` 0,1’dir. 29 Aralık 2026’da Pillow 13 ile denendi, JPEG’ler 5 MB sınırının altında:

| Örnek | Boyut, ayrıntı | 800 px dosya | 640 px, kalite 75 | Kodlama |
|---|---|---|---|---|
| A | 4000 × 3000, 0,16 | 58,6 KB | – | 1 |
| B | 4000 × 3000, 0,20 | 76,1 KB | 51,2 KB | 2 |
| **C** | 4000 × 3000, 0,255 | **99,5 KB** | 66,4 KB | **3** |
| **C dikey** | 3000 × 4000, 0,255 | **97,3 KB** | 66,3 KB | **3** |
| D | 4000 × 3000, 0,30 | 112,7 KB | atlanır | 2 |

Betik ölçümden önce kodlama sayılarını API imajında doğrular. Bir örnek beklenen aralıktan çıkarsa yalnız `ayrıntı` değeri 0,005’lik adımlarla ayarlanır ve kullanılan değer kaydedilir.

**Süre.** Sürüm sırası eski, yeni, eski, yeni. Her blokta her örnek için bir ısınma ve beş ölçüm yapılır. Yani her sürüm, örnek ve ölçü için 10 değer olur. Ek süre = yeni sürümün 10 değerinin ortancası ÷ eski sürümün 10 değerinin ortancası − 1.

| Ölçü | Nasıl | Durma koşulunda |
|---|---|---|
| İşlem | API konteynerinde `prepare` + `store` | Tek yükleme, evet |
| İstek | API’ye gerçek `POST /api/cards`, gövdenin ilk baytı gönderilirken başlar, 201 gelince biter | Tek yükleme, evet |
| İki eşzamanlı | İki ölçü de iki iş parçacığıyla | Hayır, kaydedilir |
| Yoğun yükleme | 4 gönderici, kabul edilen yükleme sayısı (aşağıda) | Evet |

**Gürültü denetimi.** Eski sürümün kodu değişmediği için iki bloğu kontrol ölçümüdür. Beş örneğin her birinde ve durma koşuluna giren iki süre ölçüsünde blok ortancaları karşılaştırılır. Fark, ilk bloğun %5’ini herhangi birinde aşarsa süre serisinin tamamı, iki sürümün değerleriyle birlikte atılır ve yinelenir. Atılan serinin sayıları da kaydedilir. Üç seri üst üste atılırsa ölçüm durur ve sayılar sahibe sunulur. Bellek satırları bu denetime girmez, onlarda üç tekrarın en yükseği sayılır. Yoğun yüklemenin kendi denetimi var.

**Yoğun yükleme.** Yatay C örneği 4 göndericiyle gönderilir. Sıra eski, yeni, eski, yeni, her blok 3 dakika. Gönderici 201’den sonra hemen, 503’ten sonra yanıttaki `Retry-After` kadar (1 sn) bekleyip yeniden gönderir. Yanıtsız kopan bağlantı da 1 sn bekletir ve ayrıca sayılır. Yalnız 3 dakika içinde gelen 201’ler hesaba girer. Sürüm başına iki bloğun 201 toplamı karşılaştırılır. Eski sürümün ikinci bloğu birincisinden %5’ten fazla ayrılırsa bu seri atılır ve yinelenir. Üç seri üst üste atılırsa sayılar sahibe sunulur. 503 sayısı kaydedilir ama karara girmez: iki yer doluyken en çok iki gönderici 1 saniye bekler, sayı 3 dakikada yaklaşık 360’a takılır ve yavaşlamayı göstermez.

**Bellek.** İki sürüm de aynı oturumda, aynı satırlarla ölçülür. Her satırdan önce API konteyneri yeniden oluşturulur. Yatay C ve D örnekleri 1, 2 ve 8 göndericiyle, yoğun yüklemedeki bekleme kuralıyla 10’ar saniye sürekli gönderilir, bir okuyucu aynı anda fotoğraf okur. Üç tekrar yapılır, her sürüm için bütün satırların en yüksek değeri sayılır. Değer, uvicorn sürecinin `VmHWM` satırının 1024’e bölümüdür. Bugünkü 260 MB kaydı da böyle ölçüldü (aslında MiB).

**Karar:**

- **Devam** · Atılmamış bir seride beş örneğin her birinde tek yüklemenin ek süresi iki ölçüde de ≤ %20, yeni sürümün tepe belleği eskininkinden en fazla 10 MiB yüksek **ve** kabul ettiği yükleme sayısı eskisinin en az %83’ü.
- **Dur** · Biri aşılırsa. Commit oluşturulmaz, fark çalışma ağacında kalır, iki sürümün sayıları sahibe sunulur.
- **260 MiB** · Bugünkü kod 258–260 ölçüldü. İki sürümden biri 260’ı aşarsa sayı pilot kaydına yazılır, iş yalnız bu yüzden durmaz.

**Telefonda onay için örnekler.** Ölçüm geçince sahip en az dört gerçek telefon fotoğrafı verir: ikisi dikey, ikisi bağlantı noktası görünen Life Hacks. Doğrudan telefondan alınır, JPEG, uzun kenarı en az 1600 px ve en fazla 5 MB olur. Yeni kod bunlardan, sahibin altı görselinden ve C, D örneklerinden küçük dosyaları üretir. Altı görsel gerçek fotoğraf değildir ve en fazla 1184 px’tir, bu yüzden yalnız ek örnektir. En ağır iki gerçek fotoğrafta üç hâl de hazırlanır: 800 px kalite 75, 640 px kalite 75, 640 px kalite 55. Kural bir hâli kendiliğinden üretmezse o hâl aynı kodlayıcıyla ayrıca çıkarılır. Yanlarına karşılaştırma için 1600 px dosya, altı görselde 1184 px’lik dosya konur. Gerçek fotoğrafların küçük dosya ağırlıkları pilot kaydına yazılır. Dosyalar depoya girmez, çünkü fotoğraflar konum bilgisi taşıyabilir.

Sahip üç hâli telefonda birlikte onaylar, aynı örneklere bilgisayarda da bakar. Birinde bağlantı noktası veya malzeme seçilmiyorsa ama 1600 px’te seçiliyorsa boy kuralı yeniden ele alınır. **Onay olmadan 2. aşamaya başlanmaz.**

#### 1.6 Belgeler

| Dosya | Değişiklik ve neden |
|---|---|
| [`README.md`](README.md#özel-fotoğraf-deposu) | Fotoğraf başına iki dosya, küçük dosyanın adı. Bakım çıktısı dosya sayar, fotoğraf başına ikiye çıkabilir |
| [`docs/PLAN.md`](docs/PLAN.md) | “1 · Çıktı” satırına boy kuralı, “3 · Depolama” satırına ikinci dosya. Bugün tek çıktı yazıyor |
| [`docs/SPEC.md`](docs/SPEC.md) | “Görseller” maddesine küçük boy |
| [`docs/data/architecture_spec.md`](docs/data/architecture_spec.md) | “Yazma ve okuma” ile yaşam döngüsünün 1. maddesi: adın anahtardan hesaplanması, iki dosyanın birlikte yazılıp silinmesi, şemanın değişmemesi |
| [`SECURITY.md`](SECURITY.md) | “Fotoğraf yükleme”: küçük dosya da üst veri taşımaz, aynı özel depoda durur |
| [`docs/PILOT_READINESS.md`](docs/PILOT_READINESS.md#kapasite) | Ölçümün iki sürümlü süre, bellek ve yoğun yükleme tablosu. Disk satırı yeni toplamla güncellenir |

**Doğrulama** · `uv run pytest tests/test_images.py tests/test_photo_persistence.py tests/test_card_creation.py tests/test_trials.py tests/test_resubmission.py`, Ruff, ty. Commit: `feat(photos): store a small copy with every upload`.

### Aşama 2 · Okuma

| Dosya | Ne değişir | Neden |
|---|---|---|
| [`backend/app/services/images.py`](backend/app/services/images.py) (Modify) | `open_photo(key, *, small=False)`. Önce anahtar bugünkü gibi denetlenir. `small` ise hesaplanan ad `v1/` altında açılır. `MissingPhoto` (eksik veya bozuk) olursa 1600 px açılır, `StorageError` olduğu gibi yükselir. Tür, bağlantı ve WebP denetimi iki dosyada da aynı yardımcıdan geçer | Eksik veya bozuk küçük dosya fotoğrafı gizlememeli |
| [`backend/app/routers/cards.py`](backend/app/routers/cards.py) (Modify) | `photo` rotası `size: Literal["small"] \| None = None` alır ve `open_photo`’ya geçirir. `find` sorgusu değişmez ve önce çalışır | İki boy aynı yetkiden geçmeli |
| [`backend/app/routers/trials.py`](backend/app/routers/trials.py) (Modify) | Aynı parametre. Sorgu ve `db.rollback()` sırası değişmez | Aynı |

**Bilinmeyen değer** · Deneme rotası bugünkü eşlemeyle `{"field": "request", "code": "invalid"}` döndürür. Kart rotası, geçersiz `card_id` için bugün kullandığı FastAPI 422 gövdesini korur. Bu gövde yalnız isteği gönderenin kendi girdisini içerir. Bu yüzden [`main.py`](backend/app/main.py) bu aşamada değişmez.

**Testler** (mevcut testler değişmez):

- [`backend/tests/test_cards.py`](backend/tests/test_cards.py) (Modify)
  - `test_small_photo_and_fallback` · Kart ve denemede, `v1/` ve kök anahtarıyla: küçük dosya varken onun baytları, parametresiz istekte 1600 px baytları. Küçük dosya yok, bozuk veya `v1/` hiç yokken 1600 px. İkisi de yokken 404. Yanıt `image/webp` ve `private, no-store`.
  - `test_small_photo_has_the_same_access` · Küçük dosya diskteyken oturumsuz 401, başkasının bekleyen kartı 404, arşivde ilgisiz kişi 404 ve yazar 200, kapatılan kart herkese 404. İki adresin durumu her satırda, gövdesi yalnız ret alan satırlarda aynı. Ret alan istekte `open_photo` hiç çağrılmaz.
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
- `fill_small(engine) -> Filled` · `Filled`, `created`, `existing`, `missing`, `failed` sayılarını taşır.
  1. Kullanılan anahtarlar kilitsiz okunur.
  2. Her anahtar için yeni oturum ve işlem açılır, kilit paylaşımlı kipte alınır, referans yeniden okunur. Artık kullanılmıyorsa atlanır ve sayılmaz.
  3. Küçük dosya sağlamsa `existing`. Yoksa veya bozuksa 1600 px açılır, yönü düzeltilir, bilgisi temizlenir ve `_encode_small` çalışır. Bozuk dosya `_remove`, yenisi `_write` ile değişir.
  4. 1600 px dosyası eksik veya bozuksa (`MissingPhoto`) `missing`, depo veya işleme hatasında `failed` artar, sıradaki anahtara geçilir. `missing` yalnız 1600 px dosyası açılırken gelen `MissingPhoto`’dur, küçük dosyayı yazarken gelen `failed` sayılır. Veritabanı hatası komutu 1 koduyla bitirir.
- `missing_small(engine) -> int` · Önce `v1/` ve kök dizin listelenir, sonra anahtarlar okunur. 1600 px dosyası listede olup küçük adı bulunmayan anahtarları sayar. Dosya açmaz, kilit almaz.
- `__main__` · `cleanup` yanında `small` kabul edilir. Çıktı `created=… existing=… missing=… failed=…`. `missing` veya `failed` sıfır değilse çıkış kodu 1. Başka argüman yine 2.

#### 3.2 [`backend/app/main.py`](backend/app/main.py) (Modify)

`lifespan`, istek kabul etmeden önce `missing_small` çağırır. Sonuç sıfırdan büyükse modül günlüğüne tek bir WARNING yazar: sayı, önce web’in durdurulacağı, README’deki adım ve `python -m app.services.images small`. `StorageError`, `OSError` ve `SQLAlchemyError` yutulur, API açılır. Neden: unutulan komut ekranda görünmez.

#### 3.3 Testler

- [`backend/tests/photo_cases.py`](backend/tests/photo_cases.py) (Modify)
  - `Storage.setUp` · İlk iş olarak, `self.db` açılmadan önce, `TRUNCATE users CASCADE` çalıştıran bir `addCleanup` kaydeder. İlk kaydedilen en son, yani `self.db` kapandıktan sonra çalışır. Neden: testler tek veritabanını paylaşıyor, dosyası silinmiş eski satırlar `missing` sayılırdı. Kalıcılık provası da böylece boş tabloyla başlar.
  - `test_fill_small` · Eksik `v1/` kartı, eksik kök kartı, eksik deneme, bozuk küçük dosya, sağlam küçük dosya, 1600 px’i olmayan kart. İlk koşu 4 / 1 / 1 / 0, ikinci koşu 0 / 5 / 1 / 0 (`created` / `existing` / `missing` / `failed`). 1600 px baytları ve sağlam dosyanın inode’u değişmez. Ardından sweep `(0, 0)`.
  - `test_fill_small_separates_failures` · Bir küçük dosyanın adında dizin oluşturulur, yazma gerçekten başarısız olur ve ayrı süreçteki çıkış kodu da sınanabilir. `failed` 1 olur, `missing` artmaz, öteki fotoğraflar tamamlanır. Yalnız kayıp ve yalnız başarısız durumda çıkış kodu 1, ikisi de sıfırken 0.
  - `test_fill_small_rechecks_the_reference` · Anahtar listelendikten sonra değişirse eski anahtara dosya yazılmaz.
  - `test_fill_small_waits_for_cleanup` · Temizlik kilidi özel kipte tutarken komut bekler, sonra tamamlar.
  - `test_missing_small` · Sayı `v1/` ve kök anahtarlarında doğru, kilit özel kipte tutulurken de döner. 1600 px dosyası kayıp kart sayılmaz, bu yüzden komuttan sonra sıfırdır.
- [`backend/tests/test_health.py`](backend/tests/test_health.py) (Modify)
  - `test_startup_warns_about_missing_small_photos` · Sahte sayı 3 → tek uyarı. Sayı, web’i durdurma ve komut var. Sıfırda uyarı yok.
  - `test_startup_continues_when_the_photo_check_fails` · Üç hata türünde de API açılır ve `/api/health` 200 döner.
- [`backend/tests/test_photo_persistence.py`](backend/tests/test_photo_persistence.py) (Modify) · `test_private_volume_survives_recreation` sonuna eski kurulum provası eklenir. Bütün `.small.webp` dosyaları silinir, API yeniden başlar. Günlükte tek uyarı vardır, anahtar yoktur. `size=small` 1600 px’i döndürür. `small` komutu `missing=0 failed=0` ile biter, `size=small` artık küçük dosyayı döndürür, parametresiz baytlar değişmez. Ardından `cleanup` çıktısı `removed=0 failed=0` olur.

#### 3.4 Belgeler

| Dosya | Değişiklik ve neden |
|---|---|
| [`README.md`](README.md) | Yeni “Küçük fotoğraf boyuna geçiş” bölümü ile yedekleme bölümüne tablonun altındaki maddeler. Unutulan veya yanlış sırayla çalışan komut ekranda görünmez |
| [`docs/data/architecture_spec.md`](docs/data/architecture_spec.md) | Eski kayıtların tamamlanması, kilit ve açılış denetimi |
| [`docs/TESTING.md`](docs/TESTING.md) | “Yarış ve kalıcılık” satırına komut ve eski kurulum provası |
| [`docs/PILOT_READINESS.md`](docs/PILOT_READINESS.md) | “Elle yapılacak kontroller” tablosuna yeni satır: 7. gün sayımı, sahibi, README adımı, payın hesabı ve %5 eşiği |

README maddeleri:

- **Geçiş**
  1. Yedek al.
  2. `docker compose stop web`
  3. `docker compose up -d --build --wait api`
  4. `docker compose exec -T api python -m app.services.images small`
  5. Çıktıda `missing=0` ve `failed=0` ise `docker compose up -d --build --wait web`
- **Sıfır olmayan sayı** · Komut 1 koduyla biter. `failed` sıfır değilse web açılmaz, depo hatası giderilip komut yinelenir. `missing` sıfır değilse önce doğru fotoğraf volume’unun bağlı olduğu, sonra dosyanın yedekte bulunup bulunmadığı denetlenir. Yedekte de yoksa web açılabilir, o fotoğraf bugünkü gibi 404 verir. Bozuk bir 1600 px dosyası yedekten onarılana kadar açılış uyarısı sürer.
- **Geri yükleme** · Yedekte küçük dosya yoksa son `up -d --wait` yerine önce `api` başlar, `small` çalışır, sonra `web` başlar.
- **Geri dönüş** · Eski sürüm küçük dosyaları tanımaz ve silmez. Yeniden yükseltirken geçiş adımları baştan uygulanır, `small` bitince `cleanup` da çalıştırılır.
- **Pilotun 7. günü** · Web açık kalır. `docker compose exec -T api find /app/photos/v1 -name '*.small.webp' -size +65000c` sınırı aşanları listeler, `-size +65000c` olmadan hepsini. Pay iki listenin satır sayılarının oranıdır. Sahipsiz dosyalar da sayılır.

**Doğrulama** · `uv run pytest tests/test_photo_persistence.py tests/test_health.py`, Ruff, ty. README maddeleri ayrı bir projede bir kez uygulanır: proje boş volume’larla ve `17c7278` sürümüyle açılır, kart ve deneme fotoğrafı yüklenir. Yeni sürüme geçilir, bir fotoğraf daha yüklenir, eski sürüme dönülür ve bütün fotoğrafların açıldığı doğrulanır. Geri yükleme ve 7. gün sayımı da denenir. Commit: `feat(photos): backfill small copies of existing photos`.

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

- `sample_photo(width, height) -> bytes` · 1.5’teki tarif, `ince` 0, ayrıntı 0,16, JPEG kalite 90, `random.Random(1)`. Ruff’un S311 kuralı bu satırda gerekçesiyle kapatılır, çünkü değer güvenlik için kullanılmaz.
- İki yeni hedef: `--photo-landscape` (2000 × 1500) ve `--photo-portrait` (1500 × 2000) tek satır base64 yazar.
- 29 Aralık 2026’da denenen küçük dosyalar: yatay 60.994, dikey 61.410 bayt, ikisi de 800 px. JPEG’ler yaklaşık 615 KB. API imajında küçük dosya 55.000–65.000 bayt dışına çıkarsa yalnız ayrıntı değeri 0,005’lik adımlarla ayarlanır ve kaydedilir. Test aralığı değişmez.

Neden: fotoğraflar her koşuda aynı olur, depoya ikili dosya eklenmez.

#### 5.2 [`frontend/e2e/accounts.ts`](frontend/e2e/accounts.ts) ve [`frontend/e2e/moderation.spec.ts`](frontend/e2e/moderation.spec.ts) (Modify)

- `docker exec` çağrısı `invitations` içinden ortak bir yardımcıya alınır ve `maxBuffer` 8 MB olur. İki fotoğraf Node’un 1 MB varsayılanını aşar.
- `samplePhotos()` yatay ve dikey JPEG’i döndürür. `createCard(page, title, photo?)` isteğe bağlı dosya alır, verilmezse bugünkü `food.webp` kalır.
- `publish(author, reviewer, photo?)`, `moderation.spec.ts` içinden `accounts.ts` dosyasına taşınır. Kartı yükler ve onaylar. Hız testi de bunu kullanır. `moderation.spec.ts` ortak yardımcıyı içe aktarır, test beklentileri değişmez.

#### 5.3 [`frontend/e2e/performance.spec.ts`](frontend/e2e/performance.spec.ts) (Modify)

- **Hazırlık** · Dosya başında bir kez: ortak `publish` ile 12 kart yüklenir (yatay ve dikey sırayla) ve onaylanır. Bu adım `test.setTimeout(120_000)` kullanır, bu bir hız bütçesi değildir. En yeni 12 kart akışın ilk sayfasını doldurur. Bu proje en son çalıştığı için başka testin sırasını bozmaz.
- **Değişen mevcut testler**

| Bugün | Yeni hâli |
|---|---|
| `the feed meets the loading and save budget on a slow phone` | Aynı ad, ilk sayfada yeni 12 kart |
| `the direct detail meets …` (`/cards/37`) | İki test: `the landscape detail meets …` ve `the portrait detail meets …` |

- **Bütçeler aynı** · LCP ≤ 2500 ms, CLS ≤ 0,1, kaydetme ≤ 200 ms, yazı ≤ 160 KiB, beşer koşu.
- **Yeni denetim** · Her koşuda en az bir fotoğraf iner. İnen her fotoğrafın adresi `size=small` ile biter, `encodedBodySize` 55.000–65.000 bayttır, görüntünün uzun kenarı 800 px’tir. 1600 px’e dönüş veya hafif örnek bu yüzden testi geçemez.
- Dosya başındaki 15–26 KB notu kaldırılır.
- **CI riski** · 640 px, 65 KB’lık fotoğraflar yerelde yaklaşık 2,0–2,1 sn verdi. Yeni örnekler ilk kez bu aşamada ölçülür. Daha yavaş CI makinesi bütçeyi aşarsa sonuç sahibe döner.

#### 5.4 Belgeler

| Dosya | Değişiklik ve neden |
|---|---|
| [`docs/PILOT_READINESS.md`](docs/PILOT_READINESS.md) | Yeni K9 tablosu, K9 satırı, 1 numaralı engel ve sürüm. Elle kontrollere 1. aşamadan sonra alınan boy onayının sonucu ve korunan not (yalnız Android’de denendi) |
| [`docs/TESTING.md`](docs/TESTING.md) | “Hız” satırındaki 15–26 KB cümlesi yeni örneklerle değişir |
| [`docs/PLAN.md`](docs/PLAN.md) | Faz 5 ve sıra tablosunda K9’un güncel durumu |
| [`docs/STATUS.md`](docs/STATUS.md) | En üste sonuç, karar, doğrulama, etki ve sonraki adım |

**Doğrulama** · Temiz izole ortamda tam Playwright koşusu, ardından `npx playwright test --no-deps --project=performance`. İki koşu da bütçeleri karşılamalıdır, iki sonuç da pilot kaydına yazılır. Commit: `test(performance): measure K9 with realistic uploaded photos`.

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
| 4 Ayrıntı | 1. aşamadan önceki telefon denemesi, 4. aşamadaki yeni sekme testi |
| 5 Eski fotoğraflar | 3.3 |
| 6 Erişim | 2. aşamadaki erişim testi, `test_permissions.py` |
| 7 Kapasite | 1.5: süre, bellek ve yoğun yükleme |
| 8 İşletim | 3.3’teki prova, `test_sweep`, 3. aşamadaki geçiş, geri dönüş ve geri yükleme denemesi |

**Birleştirmeden önce sahibin yapacakları**

1. Ön koşuldaki not denemesini gerçek bağlantıyla kısaca yinelemek. Not kaybolursa karar yeniden ele alınır.
2. Push ve PR.

Boy onayı daha önce, 1. aşamadan sonra alınır (1.5).

---

*Drafted with EGM*
