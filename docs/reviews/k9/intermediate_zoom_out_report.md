# K9 · Küçük fotoğraf boyu · 8. aşama, ikinci genel bakış

**Hedef** · [design_draft.md](../../../design_draft.md), commit `6b7864e`, tamamı (1–604). Tasarım 1–266, uygulama planı 267–604.

**İnceleyici** · `egm-zoom-out`. Bu konuşmayı görmeden, salt okunur çalıştı. Bağlamında yalnız [5. aşama raporu](zoom_out_report.md) vardı, sahip kararlarını STATUS kaydından gördü. Test veya ölçüm çalıştırmadı.

**Sonuç** · Blocker yok, 3 Major, 3 Nit. Ana mimari hâlâ en basit uygun çözüm bulundu: tek ek dosya, anahtardan hesaplanan ad, mevcut rotaya tek parametre. Fazlalık ölçüm kurallarında ve 7. gün sayımında.

“Denetim” satırları ana ajanın kontrolüdür, inceleyicinin görüşü değildir.

## Çözüm (29 Aralık 2026)

| Bulgu | Sahibin kararı |
|---|---|
| Z1 | 503 yerine aynı sürede kabul edilen yükleme sayısı. En fazla %17 azalabilir, 503 yalnız kaydedilir |
| Z2 | 7. gün sayımı web açıkken tek satırlık komutla. `over_limit` ve testi plandan çıktı |
| Z3 | Değişmedi. Beş örnek ve %5 kuralı kalır, üç seri atılırsa sayılar sahibe döner. Risk biliniyor |
| Z4 | Önerildiği gibi düzeltildi |
| Z5 | Deneme Android telefonla, USB port yönlendirmesiyle yapılır |
| Z6 | Eşikler Hedef 7’de, yöntem ve karar 1.5’te. Diğer yerler sayıyı yinelemez |

## Major

### Z1 · 503 kapısı yavaşlamayı göremez

- **Yer** · “Goals” 7. madde, “Durma koşulu”, “9. Riskler ve sınırlar”, 1.5 “503 sayısı” ve “Karar”.
- **Alıntı** · “503’ten sonra yanıttaki `Retry-After` kadar (1 sn) bekleyip yeniden gönderir.”
- **Gerekçe** · Yükleme yeri istek boyunca tutuluyor. İki yer doluyken en çok iki gönderici ret alıp 1 sn bekler. 503 sayısı 3 dakikada yaklaşık 360’ı aşamaz. Eski sürüm bu tavana yakınsa %20 artış olanaksızdır.
- **Öneri** · 503’ü yalnız kaydetmek. Yoğun yükleme için kapı istenirse saniyede kabul edilen yüklemeyi karşılaştırmak.
- **Denetim** · Doğru, hatta inceleyicinin tahmininden kesin. Basit bir benzetimde yükleme 0,8–2 sn sürerken sayı hep 360 çıktı. Yükleme %50 yavaşladığında bile 503 sayısı değişmedi. Aynı durumda kabul edilen yükleme %33, yavaşlama %20 iken yaklaşık %17 azaldı. Yöntemin ayrıntısını (4 gönderici, 3 dakika, 1 sn bekleme) ana ajan önermişti. Sahibin amacı, yani kullanıcının gördüğü etkiyi ölçmek, kabul edilen yüklemeyle karşılanabilir.

### Z2 · 7. gün sayımı pilotu gereksiz yere durduruyor

- **Yer** · “4. Eski fotoğraflar”, “9. Riskler ve sınırlar”, 3.1, 3.3, 3.4.
- **Alıntı** · “Sahip pilotun 7. gününde web’i kısa süre durdurup `small` komutunu çalıştırır.”
- **Gerekçe** · Gereken tek bilgi dosya boyutu. Bunun için kesinti yapılıyor, bütün küçük dosyalar yeniden doğrulanıyor, komuta bir sayaç ve bir test ekleniyor.
- **Öneri** · Web açıkken salt okunur sayım: `docker compose exec -T api find /app/photos/v1 -name '*.small.webp' -size +65000c`. Payda, `-size` olmadan çıkan sayı. `over_limit`, onun testi ve kesinti kalkar. %5 eşiği kalır.
- **Denetim** · Doğru. Komut, sahip kesintili yolu seçerken denenmemişti. Şimdi API ile aynı temel imajda (`python:3.13-alpine`) geçici dosyalarla denendi: 65.000 bayt sayılmadı, 65.001 ve 92.000 bayt sayıldı. Gerçek fotoğraf deposunda denenmedi. Sahipsiz dosyaları da sayar, önce `cleanup` çalıştırmak bunu azaltır.

### Z3 · Gürültü kuralı işi ilgisiz oynama yüzünden durdurabilir

- **Yer** · 1.5 “Süre”, “Gürültü denetimi” ve “Karar”.
- **Alıntı** · “Fark, ilk bloğun %5’ini herhangi birinde aşarsa süre serisinin tamamı […] atılır ve yinelenir.”
- **Gerekçe** · Beş örnek ve iki ölçü on karşılaştırma eder. Hepsi aynı anda %5 içinde kalmalı, her ortanca yalnız beş koşudan geliyor. Üç seri atılırsa ölçüm durur.
- **Öneri** · Kapıyı A ve C örnekleriyle sınırlamak. B, C dikey ve D yalnız kaydedilir. Karşılaştırma dörde iner.
- **Denetim** · Doğru, büyüklüğü gerçek oynamaya bağlı. Benzetim, tek koşunun oynaması bilinmediği için dört değerle yapıldı. Öneri riski azaltıyor ama tek başına kaldırmıyor.

| Tek koşunun oynaması | On karşılaştırma: serinin atılması / üç kez üst üste | Dört karşılaştırma |
|---|---|---|
| %2 | %1 / %0 | %0 / %0 |
| %3 | %25 / %1 | %11 / %0 |
| %4 | %65 / %28 | %34 / %4 |
| %5 | %88 / %68 | %56 / %18 |

## Nit

| No | Yer | Bulgu ve öneri | Denetim |
|---|---|---|---|
| Z4 | “Unutulursa”, 3.1 `missing_small` | 1600 px dosyası kayıp fotoğrafın küçük dosyası üretilemez, açılış uyarısı hiç susmaz ve gerçek unutmayı gizler. Yalnız 1600 px dosyası duran anahtarlar sayılmalı | Doğru. Çelişki `missing` ayrımıyla doğdu. İki dizin listesi yeterli |
| Z5 | “Sıra ve kurallar”, “Ön koşul” | Telefonun uygulamaya nasıl ulaşacağı yazmıyor. Android’de USB ile port yönlendirme yeter, iPhone başka bir yol ister | Doğru. Web yalnız `127.0.0.1:3000` adresini dinliyor, API başka `Origin` değerini reddediyor |
| Z6 | “Goals”, “Durma koşulu”, risk tablosu, 1.5, doğrulama tablosu | Durma eşikleri beş yerde yazılı. Eşik Hedef 7’de, yöntem 1.5’te kalsın, diğerleri bağlantı versin | Doğru. Bugün sayılar tutarlı |

## Önceki bulguların durumu

| 5. aşama bulgusu | Durum |
|---|---|
| M1 · Boy kuralı çelişkisi | Çözüldü |
| M2 · Not denemesinin zamanı | Çözüldü, kalan pürüz Z5 |
| M2 · Boy onayının zamanı | Sahip kararıyla kapalı |
| M3 · Bellek kapısı | Çözüldü |
| N1 · Tek eksik fotoğraf siteyi kapalı tutuyor | Çözüldü, yan etkisi Z4 |
| N2, N3, N6 · Yazılmamış seçenekler | Çözüldü |
| N4 · Komutun canlı çalışmaya göre tasarımı | Duruyor, gerekçesi yazıldı |
| N5 · Hız testinin fotoğraf yolu | Kısmen çözüldü, `publish` ortaklaştı |
| N7 · Ayrıntı ve tekrar | Duruyor, yeni kanıt yalnız Z6 |

## Doğrulanamayanlar

- Süre yüzdeleri, dosya ağırlıkları ve K9’un yeni örneklerle geçeceği.
- Kayıttaki 15 adet 503 alınırken göndericilerin 1 sn bekleyip beklemediği.
- Telefonun arka plandaki sekmeyi yeniden yükleyip yüklemediği.
- İnceleyici 1.3’teki dosya sayılarının tamamını denetlemedi.
