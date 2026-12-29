# K9 · Küçük fotoğraf boyu

* **Author:** Mustafa Kocaman
* **Status:** Draft · Hedefler ve kapsam 29 Aralık 2026’da onaylandı, teknik plan yazılmadı
* **Date:** 2026-12-29

## Overview

Kart okuyan kişi, akışta ve detayda fotoğrafı yavaş bir telefonda da 2,5 saniye içinde görebilmeli. Bunun için sunucu her fotoğrafın bir küçük boyunu sunar. Bugünkü 1600 px’lik fotoğraf saklanır, inceleme ekranında kullanılır ve detaydan açılabilir.

Dayanak: [kavram özeti](concepts_brief.md) ve [K9 ölçümleri](docs/PILOT_READINESS.md#k9-ölçümü).

## The Problem

Sunucu listede de detayda da aynı 1600 px’lik dosyayı gönderiyor. 310 KB’lık fotoğraflarla medyan LCP akışta 8,3 sn, detayda 3,9 sn. Bütçe 2,5 sn olduğu için K9 kalıyor ve pilot açılamıyor.

CI bu hatayı göstermiyor, çünkü test fotoğrafları 15–26 KB. Yükleme sırasını değiştirmek de yetmiyor: 1600 px’te en iyi sonuç 4,2 sn oldu, küçük boyda ise fark yaratmadı.

## Goals

1. **Hız** · K9 akışta ve doğrudan detayda geçer: medyan LCP ≤ 2,5 sn, CLS ≤ 0,1. Test, gerçek yükleme yolundan geçmiş yatay ve dikey fotoğraflar kullanır. Küçük dosyalar 65 KB sınırına yakın olur.
2. **Boy kuralı** · Uzun kenar 800 px, WebP kalite 75. Dosya 65.000 baytı aşarsa uzun kenar 640 px olur. Fotoğraf büyütülmez ve kırpılmaz. Yönü ve saydamlığı korunur, konum bilgisi taşınmaz.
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

Teknik planda kapanacak:

- **Küçük boy nerede üretilecek ve saklanacak?** Yüklemede üretip saklamak, ilk okumada üretip saklamak veya her okumada üretmek.
- **640 px’te de 65 KB aşılırsa ne olacak?** Kural burada bitiyor. Bilerek ağır hazırlanmış bir örnek 640 px’te 76 KB çıktı, 77 KB’lık fotoğraf ise K9’da detayda kaldı.
- **1600 px nasıl açılacak?** Yeni sekmedeki fotoğraf veya aynı sekmede ayrı sayfa.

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
