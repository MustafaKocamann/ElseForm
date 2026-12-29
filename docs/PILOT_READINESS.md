# ElseForm — Pilot hazırlık kaydı

**28 Aralık 2026 · Karar: pilot açılmamalı.** K9 gerçekçi fotoğraflarla bütçeyi aşıyor, K6 ve K7’nin gerçek cihaz kontrolleri ile K10 gözlemi yapılmadı, işletim kararları açık.

- **Sürüm** · Uygulama kodu `6c6ea35`, dal `phase-5/pilot-readiness`. Uygulama kodu değişirse etkilenen satırları yeniden doğrula.
- **Ortam** · Windows 11, Docker Desktop (16 iş parçacığı, 3,5 GiB), üretim imajları, Chromium. Yalnız sentetik veri. Bu makine pilot sunucusunu temsil etmez.

## Pilotu engelleyenler

| No | Bulgu | Kapanma koşulu | Sahibi |
|---|---|---|---|
| 1 | **K9 · Fotoğraflar yavaş yükleniyor.** Sunucu listede de 1600 piksellik fotoğrafı gönderiyor. 310 KB’lık fotoğraflarla LCP akışta 8,3 sn, detayda 3,9 sn. Bütçe 2,5 sn. | Küçük boy görsel gibi bir çözüm seçilir, aynı fotoğraflarla K9 geçer. API ve depolama değişeceği için High EGM gerekir. | Proje sahibi karar verir |
| 2 | **K6, K7 · Gerçek cihaz kontrolü yok.** | Aşağıdaki [elle kontroller](#elle-yapılacak-kontroller) tamamlanır. | Proje sahibi |
| 3 | **K10 · Gözlem yapılmadı.** | Beş katılımcıdan en az dördü görevi yardımsız tamamlar. | Proje sahibi |
| 4 | **İşletim kararları açık.** | [Açık kararlar](#açık-kararlar) yanıtlanır, HTTPS ve Secure çerez pilot sunucusunda doğrulanır. | Proje sahibi |

## Kabul ölçütleri

Otomatik sonuçlar 28 Aralık 2026’daki tam Chromium koşusundan (90/90). Ölçütlerin tamamı [ürün tasarımı D3](design/PRODUCT_DESIGN_SPEC.md) içinde.

| Ölçüt | Durum | Kanıt ve gözlenen sonuç |
|---|---|---|
| K1 · Davet ve kayıt | Geçti | [invite.spec.ts](../frontend/e2e/invite.spec.ts), [session.spec.ts](../frontend/e2e/session.spec.ts), [journey.spec.ts](../frontend/e2e/journey.spec.ts) |
| K2 · Akış | Geçti | [discovery.spec.ts](../frontend/e2e/discovery.spec.ts), 37 kartta 36’dan sonra otomatik yükleme durdu. |
| K3 · Deneme | Geçti | [trials.spec.ts](../frontend/e2e/trials.spec.ts), [test_trials.py](../backend/tests/test_trials.py) |
| K4 · Kart ve inceleme | Geçti | [card-creation.spec.ts](../frontend/e2e/card-creation.spec.ts), [moderation.spec.ts](../frontend/e2e/moderation.spec.ts), [test_archive.py](../backend/tests/test_archive.py) |
| K5 · Oturum | Geçti | [session.spec.ts](../frontend/e2e/session.spec.ts), [card-draft.test.ts](../frontend/tests/card-draft.test.ts) |
| K6 · Erişilebilirlik | Eksik | [accessibility.spec.ts](../frontend/e2e/accessibility.spec.ts) iki temada sınadığı ekranlarda ihlal bulmadı. Bu fazda erişilemez kart ve inceleme ekranlarında eksik `h1` bulundu ve düzeltildi. NVDA yalnız Chrome’la denendi. |
| K7 · Yerleşim | Eksik | [responsive.spec.ts](../frontend/e2e/responsive.spec.ts) artık davet, Paylaş, Kartlarım, Kaydedilenler ve doğrudan detayı da 320–1440 px’te, yatay ekranda, %400 yakınlaştırma eşdeğerinde ve %200 metinde sınıyor. Gerçek cihaz denenmedi. |
| K8 · Ağ | Geçti | [network.spec.ts](../frontend/e2e/network.spec.ts), 5 ve 7 veri isteği |
| K9 · Hız | **Kaldı** | Aşağıdaki ölçüm |
| K10 · Görevin anlaşılması | Yapılmadı | Katılımcı gerekiyor. |

### K9 ölçümü

[performance.spec.ts](../frontend/e2e/performance.spec.ts) beşer kez, soğuk önbellek, 390 × 844, 4× CPU yavaşlatma, 1,6 Mbit/sn ve 150 ms ile ölçtü. Değerler medyan.

| Fotoğraflar | Ekran | LCP (≤ 2500 ms) | CLS (≤ 0,1) | Kaydetme (≤ 200 ms) |
|---|---|---|---|---|
| Test örnekleri, 15–26 KB | Akış | 1036 | 0,001 | 119 |
| Test örnekleri, 15–26 KB | Detay | 956 | 0,001 | 119 |
| Gerçekçi, 1600 × 1200 ve 310 KB | Akış | **8284** | 0,001 | 115 |
| Gerçekçi, 1600 × 1200 ve 310 KB | Detay | **3868** | 0,001 | 61 |

Yazı dosyaları 131 KiB, sınır 160 KiB. CLS yedek yazıya bağlı: sistem yazısı DejaVu Sans olan CI makinesinde akış 0,156 ile kaldı, yedek yazı Arial olunca aynı koşulda 0,002’ye indi. CI küçük örneklerle ölçtüğü için bu sorunu göstermez. Tam koşunun sonunda kaydetme medyanı 187 ve 181 ms oldu, sınıra yakın.

**Küçük boy ve yükleme sırası denemesi** · Fotoğraflar sentetik, WebP kalite 75. Sunucunun gerçek yanıtındaki fotoğraf, araya giren yerel bir vekille küçük dosyayla değiştirildi. LCP medyanı, ms.

| Fotoğraf | Akış, deneme betiği | Detay, deneme betiği | Akış, K9 testi | Detay, K9 testi |
|---|---|---|---|---|
| 960 px, 109 KB | 2976 | 2856 | Ölçülmedi | Ölçülmedi |
| 720 px, 77 KB | 2216 | 2204–2552 | 2444 | **2632** |
| **640 px, 65 KB** | 2028 | 2052 | **2036** | **2080** |
| 480 px, 46 KB | 1508 (sıra değiştirilerek) | 1524 | Ölçülmedi | Ölçülmedi |

Deneme betiği üç kez, değiştirilmemiş K9 testi beş kez ölçtü. 640 px’te on koşunun hepsi 2128 ms veya altında. 720 px sınırda.

- **Yükleme sırası** · 1600 px’te diğer fotoğrafları bekletmek akışı 9372 ms’den 4184 ms’ye indirdi, yalnız öncelik vermek 8784 ms’de kaldı (birer koşu). 720 ve 640 px’te fark yok. Sıra tek başına yetmiyor, küçük boyla da gerekmiyor.
- **Dikey fotoğraf** · Süreyi genişlik değil dosya ağırlığı belirliyor. 540 × 720 (77 KB) 2192 ms, 720 × 960 (109 KB) 2900 ms. Boy uzun kenara göre tanımlanmalı. Doğrudan detayda CLS 0,0005. Listeden açılan pencerede de fotoğraf önbellekten geldiği için kayma görülmedi (tek deneme).
- **Yazı tipleri** · 131 KiB’lık iki dosya engellenince 720 px 2552 ms’den 2076 ms’ye indi, 960 px 2196 ms oldu. Yazı tiplerini küçültmek veya geciktirmek daha büyük fotoğrafa yer açabilir. Denenmedi.
- **Sınırlar** · HTTP/1.1. Telefonla çekilmiş fotoğrafların ağırlığı ve HTTPS ile HTTP/2 davranışı ölçülmedi.

**Sahibin altı görseliyle deneme (29 Aralık 2026)** · İki yemek, dört Life Hacks, üçü dikey. En fazla 1184 px, kamera bilgisi yok, telefon fotoğrafından temiz ve hafif olabilir. Hız, en ağır iki görselle ölçüldü. LCP medyanı, ms.

| Uzun kenar | Altı görselin ağırlığı | Akış | Detay | Ölçüm |
|---|---|---|---|---|
| Bugünkü çıktı (1184 px) | 83–173 KB | **4932** | **3216** | Deneme betiği, üç koşu |
| 960 px, kalite 75 | 37–77 KB | 2340 | 2264 | Deneme betiği, üç koşu |
| **800 px, kalite 75** | 29–58 KB | **1840** | **1820** | K9 testi, beş koşu |

- **Ayrıntı** · 3× yoğunluklu telefonun detay genişliğinde ajan karşılaştırdı. Bağlantı noktası, malzeme, tutturma ve ölçek 640 px’te de seçiliyor, dikey fotoğraflar yumuşak kalıyor. 800 px daha net. Sahibin telefonda onayı bekleniyor.
- **Ağır fotoğraf** · Sentetik fotoğraflar 800 px’te 87 KB, 640 px’te 65 KB. 77 KB’ta detay kaldığı için sabit 800 px her fotoğrafta bütçeyi tutturmaz.
- **Öneri** · 800 px, kalite 75. Dosya yaklaşık 65 KB’ı aşarsa 640 px. Teknik planda kararlaştırılacak.

Boy ve üretim yöntemi [kavram özetinden](../concepts_brief.md) sonra High EGM planında kararlaştırılacak.

## Yetki, geçiş ve geri yükleme

- **Yetki** · [test_permissions.py](../backend/tests/test_permissions.py) 20 rotanın tamamını oturumsuz, sahte ve süresi dolmuş oturumla, katılımcı ve inceleyen olarak, yanlış Origin ve CSRF ile sınar. Yeni rota listeye eklenmeden test geçmez. Bilerek bozulan iki denetim yakalandı.
- **Geçiş** · [test_migrations.py](../backend/tests/test_migrations.py) her eski şemadan yükseltmeyi ve yedekten dönen veritabanını sınar.
- **Prova** · [README’deki adımlar](../README.md#yedekleme-ve-geri-yükleme) boş volume’larla ayrı bir projede denendi. Yedekleme 8, geri yükleme 24 saniye sürdü (veritabanı 45 KB, fotoğraflar 54 MB). İki hesabın 94 yanıtı ve bunlardaki 80 fotoğraf yedekten öncekiyle bayt bayt aynı. Bekleyen fotoğraf başkasına 404, oturumsuz istek 401 döndü. Karşılıksız fotoğraf dosyası çıkmadı.

## Kapasite

3,2 MB’lık 12 MP JPEG’ler web vekili üzerinden sürekli gönderildi, aynı anda kart okundu. Her satır yaklaşık 10 saniyelik tek koşudur.

| Eşzamanlı gönderen | Kabul/sn | Gönderim p50 / p95 | 503 | Kopan bağlantı | Okuma p50 / p95 | CPU çekirdeği | Tepe RSS |
|---|---|---|---|---|---|---|---|
| 0 | – | – | 0 | 0 | 19 / 32 ms | 0,3 | 93 MB |
| 1 | 1,2 | 0,8 / 1,1 sn | 0 | 0 | 21 / 58 ms | 1,2 | 176 MB |
| 2 | 1,7 | 1,0 / 2,4 sn | 0 | 0 | 21 / 85 ms | 1,7 | 258 MB |
| 4 | 1,3 | 1,1 / 3,7 sn | 15 | 1 | 21 / 116 ms | 1,5 | 259 MB |
| 8 | 0,9 | 2,3 / 4,1 sn | 29 | 17 | 27 / 293 ms | 1,5 | 260 MB |

- **Disk** · Bu ayrıntılı örneklerde fotoğraf başına 540 KB. 1000 fotoğraf yaklaşık 0,5 GB eder.
- **Sonuç** · İki yükleme sınırı belleği koruyor ve okumalar çalışıyor. Birkaç on kişilik pilot için kuyruk, Redis veya nesne deposu gerekçesi yok. Pilot sunucusunda ölçümü yinele.
- **Açık bulgu** · Sınır dolunca API, gövdeyi okumadan 503 döndürüyor. Bağlantı bu yüzden bazen kopuyor. Chromium’da 14 retten 2’si 503 yerine ağ hatası oldu. Veri kaybı veya çift kayıt olmaz, form “Gönderim doğrulanamadı” deyip aynı kimlikle tekrar ister. Gövdeyi okumamak onaylı 4B.3 kararı olduğu için değiştirilmedi.

## Elle yapılacak kontroller

Her satır için cihaz, tarayıcı, ekran okuyucu, sürüm, commit ve duyulan metni bu tabloya yaz.

| Kontrol | Sonuç |
|---|---|
| iPhone, Safari ve VoiceOver · davet (bilgilendirme cümlesi dahil), liste, kart, form hatası, başarı | Bekliyor |
| Windows, NVDA ve Firefox · aynı akış ve inceleme ekranı | Bekliyor |
| Gerçek telefon · sanal klavye, güvenli alan, dikey ve yatay | Bekliyor |
| Masaüstü tarayıcı · elle %200 ve %400 yakınlaştırma | Bekliyor |
| K10 · Beş katılımcı “Başkasının fikrini bul, sakla, geri dön ve işe yaramadığını fotoğrafsız paylaş” görevini yapar. Duraksadıkları adımı yaz. Bu hesapları pilottan dışla. | Bekliyor |

## Açık kararlar

| Konu | Karar |
|---|---|
| Barındırma | Sağlayıcı, bütçe, alan adı ve HTTPS |
| Yedek | Sıklık, saklama yeri, kimlerin erişeceği ve kabul edilen veri kaybı |
| Veritabanı yetkisi (GA-10) | API şu an PostgreSQL süper kullanıcısıyla bağlanıyor. Ayrı, kısıtlı bir uygulama rolü önerilir. High EGM gerekir. |
| Hız sınırı (GA-11) | Davet kabulünde istek ve alan uzunluğu sınırı yok. Barındırma katmanında sınır koymak veya riski kabul etmek |
| Oturum | Pilot oturum süresi ve kayıp cihazda iptal yöntemi |
| İnceleme | Sorumlu, yedeği ve denemeler için bildirim kanalı |
| Silme | İçeriğin ve açılış kayıtlarının kalıcı silinme yöntemi ve tarihi |
