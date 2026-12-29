# K9 · Küçük fotoğraf boyu · Bulguların çözümü

Status: resolved

**Sonuç** · Sahip 29 Aralık 2026’da hepsini onayladı. 6 karar ve 31 düzeltme taslağa işlendi. İtiraz yok, 2 konu sahibin kararıyla kapalı (ESCALATE), 3 Nit düzeltilmedi (DECLINE). Rapordaki satır ve bölüm adları düzeltmeden önceki metne aittir.

**Hedef** · [design_draft.md](../../../design_draft.md), tamamı. Bulgular [5. aşama](zoom_out_report.md), [6. aşama](comprehension_report.md) ve [7. aşama](critic_report.md) raporlarından, aynı kökten gelenler birleştirildi.

**Kaynak kısaltmaları** · Z = 5. aşama, A = 6. aşama, E = 7. aşama. Örneğin A3, 6. aşamanın 3. bulgusudur. Bulguların tam metni ve kanıtları o raporlardadır.

**Sınıflar** · PROPOSE FIX: düzeltme öneriliyor. ESCALATE: gerekçe, inceleyicilerin göremediği bir sahip kararında. DECLINE: Nit, düzeltilmiyor. CONTEST: itiraz. İtiraz edilen bulgu yok.

## Sahibin kararları (29 Aralık 2026)

Hepsi PROPOSE FIX, önem Major. “Ayrıntı” sütunundaki sayıların kaynağı parantezde yazmıyorsa ana ajanın önerisidir ve onaya tabidir.

| No | Kaynak | Seçim | Taslağa yazılacak ayrıntı |
|---|---|---|---|
| K1 | Z-M3, A1, E-M1 | Bellekte artışa bak | Aynı oturumda ölçülen yeni tepe, eski tepeyi 10 MiB’dan fazla aşarsa iş durur (sahip seçti). Mutlak 260 sınırı Hedef 7’den, durma koşulundan ve 1.5’ten kalkar. 260’ın aşılması kaydedilir, işi durdurmaz |
| K2 | Z-M1, A6, E-M4 | Bugünkü kural kalır, istisna yazılır | Hedef 2’ye ve 2. adıma: 800 px dosya 101.500 baytı aşarsa 640 px kalite 75 denenmez, doğrudan kalite 55 kullanılır. Alternatiflere elenen sade kural satırı: ortadaki fotoğraflar da kalite 55’e inerdi |
| K3 | A5, E-M2 | Kısa kesintiyle `small` | Dördüncü çalıştırma durumu. Sahip pilotun 7. gününde web’i durdurur, komutu çalıştırır, web’i açar. Pay = `over_limit` / (`created` + `existing`), eski fotoğraflar dahil. README ve pilot kaydına adım eklenir. “%5 bu taslağın önerisidir” silinir |
| K4 | E-M3 | 503 sayısına bakılsın | Yeni sürümün 503 sayısı eskiyi %20’den fazla aşarsa iş durur (sahip seçti). 4 gönderici, C örneği. Sıra eski, yeni, eski, yeni, her blok 3 dakika, toplam 12 dakika. Gönderici 503’ten sonra yanıttaki 1 saniyeyi bekler. Eski sürümün iki bloğu birbirinden %20’den fazla ayrılırsa seri atılır, üçüncü atılmada sayılar sahibe gelir. Uzun blok, eldeki 15’lik sayının bu eşik için fazla küçük olmasından. Risk tablosuna satır eklenir |
| K5 | A3, Z-N1 | Kayıplar ayrı sayılsın | Çıktıya `missing` eklenir: 1600 px dosyası olmayan veya bozuk olan fotoğraf. `failed` yalnız depo ve işleme hatasıdır, sıfır olmadan web açılmaz. `missing` varsa işletmen doğru deponun bağlı olduğunu ve dosyanın yedekte bulunmadığını denetledikten sonra web’i açabilir. İkisinden biri sıfır değilse çıkış kodu 1. `Filled` ve `test_fill_small` güncellenir |
| K6 | Z-M2, E-M5 | Kod yazılmadan önce | 1. aşamadan önce “Ön koşul”: sahip gerçek telefonda not yazar, fotoğrafı yeni sekmede açar, döner. Not kaybolursa uygulama başlamaz, karar yeniden ele alınır. Birleştirme öncesi listede gerçek bağlantıyla kısa bir tekrar kalır |

## Karar gerektirmeyen düzeltmeler (PROPOSE FIX)

### Major

| No | Kaynak | Yer | Değişiklik |
|---|---|---|---|
| D1 | A1, E-M1 | Hedef 7, Dayanak ölçüm, 9. bölüm, 1.5 | 209–210 yalnız görsel işleme ölçümü olarak yazılır. API’nin yük altındaki bugünkü tepesi 258–260 MiB eklenir ve risk tablosuna girer. Birim her yerde MiB olur. Hedefe “ortanca” eklenir. Ek süre dayanağı 1. bölümdeki tabloya bağlanır |
| D2 | A2 | Overview | Üç cümle: “ElseForm’da kart, gündelik bir fikri fotoğraf, başlık ve kısa açıklamayla anlatır. Deneme, bir üyenin o fikri uygulayınca bıraktığı sonuç, not ve isteğe bağlı fotoğraftır. Bağlantı noktası, çözümdeki parçaların birbirine tutunduğu yerdir.” Kart durumları için [SPEC](../../SPEC.md) bağlantısı |
| D3 | A4 | 4. bölüm, 8. bölüm, 3.2, 3.4 | Web’i durdurmanın nedeni ayrılır: yarışı kilit çözer, durdurma yalnız işlemci ve bellek içindir. Uyarı metnine “önce web’i durdurun, README” eklenir. Geri yükleme adımı sırayı yazar |
| D4 | E-M5 | 6. bölüm, “Büyük aç” | “Kart sekmesi açık kalır, sayfa yeniden yüklenmedikçe deneme notu korunur. Telefonun arka plandaki sekmeyi yeniden yükleyip yüklemediği denenmedi (9. bölüm).” |
| D5 | E-M6 | Reddedilen seçenekler | 640 px: “Ajanın karşılaştırmasında ayrıntılar 640 px’te de seçildi, dikey fotoğraflar yumuşak kaldı, 800 px daha netti. Sahibin telefonda onayı bekleniyor.” 480 px: “bağlantı noktası seçilemeyebilir, denenmedi” |

### Nit

| No | Kaynak | Yer | Değişiklik |
|---|---|---|---|
| D6 | Z-N5 | 5.2, 5.3 | Yükleyip onaylama adımı, `moderation.spec.ts` içindeki `publish` yardımcısı `accounts.ts` dosyasına taşınarak yapılır. `moderation.spec.ts` listeye eklenir |
| D7 | Z-N6 | Alternatives | Yeni satır: Next.js görsel iyileştirmesi. Ret: özel fotoğraf herkese açık bir iyileştirme adresine taşınmamalı (DESIGN.md) |
| D8 | Z-N2, Z-N3 | Taslakta elenen seçenekler | İki satır. Compose’da bir kez çalışan servis: ilk kurulumda tablo yokken başarısız olur, her açılışta bütün dosyaları tarar. Yalnız README adımı: unutulan komut hiçbir yerde görünmez |
| D9 | A7 | The Problem, Alternatives | 4,2 sn’nin akışa ait olduğu ve bugün 8,3 sn olduğu yazılır |
| D10 | A8 | Süre sınırı | “Seçilen: 1. bölümdeki üç seçim birlikte” |
| D11 | A9 | Süre sınırı | “65 KB kesin sınır olmaktan çıkar” yerine “Dosya boyu ölçülmeden tahmin edilir, 65 KB’ı aşan fotoğraf artar” |
| D12 | A10 | 2. aşama tablosu | “`MissingPhoto` (eksik veya bozuk)” |
| D13 | A11 | 1.1 `discard_unbound` | Dosya yoksa veya değiştiyse `False`, sistem hatasında `StorageError`. İlk silme hata verse de ikincisi denenir. İki durumda da kullanıcı 503 görür |
| D14 | A12 | 4. bölüm, 3.3 | Tek kilit, iki kip: yükleme ve `small` paylaşımlı, temizlik özel |
| D15 | A13 | 1.3 | “Sweep, `cleanup` çağrısıdır. Çift (silinen, başarısız) sayısıdır.” |
| D16 | A14, E-N8 | Sıra ve kurallar, The Problem | “Kalırsa” yerine “başarısız olursa”. Problem: “K9 başarısız. Bu, pilotu engelleyen dört bulgudan biri.” |
| D17 | A15 | 1.5 | “A–D” yerine “beş örneğin her biri” |
| D18 | E-N1 | Open Questions | Detaydaki deneme fotoğraflarının hıza etkisi, en çok 5 fotoğraf, ölçülmeyecek |
| D19 | E-N2, E-N15 | Hedef 8, 8. bölüm, 3.4 | Yedekte küçük dosya yoksa sıra: API, `small`, web. Yedekleme komutları değişmez, geri yüklemeye bu adım eklenir |
| D20 | E-N3 | 9. bölüm | Yeni risk satırı: bozuk veya sonradan eksilen küçük dosya çalışırken uyarı vermez. Komut yeniden çalıştırılınca sayılır ve düzelir. Yeni günlük kodu eklenmez |
| D21 | E-N4, E-N7 | 9. bölüm, birleştirme öncesi | Onay ölçütü tabloya taşınır. Onaya bir masaüstü bakışı eklenir, çünkü detay penceresi 656 px’e genişler |
| D22 | E-N5 | CUJ 1 | “Metin kaymaz” sözü doğrudan detayla sınırlanır (CLS ≤ 0,1) |
| D23 | E-N6 | Taslakta elenen seçenekler | Yeni satır: ağır fotoğrafta 800 px’i koruyup kaliteyi düşürmek. 800 px’in 640 px’ten yaklaşık %56 fazla pikseli var, sınıra inmek için kalite daha çok düşer. Denenmedi |
| D24 | E-N9 | 1. bölüm | “Üç kez kodlanabilir” |
| D25 | E-N10 | Yedek | “Sınırdaki küçük dosya 540 KB’ın yaklaşık %12’si, ölçülen en ağırı (92 KB) %17’si kadar yer ekler.” |
| D26 | E-N11 | 7. bölüm | “Beklenen aralıkta” yerine “55.000–65.000 bayt” |
| D27 | E-N12 | 4. bölüm, Süre | “Yalnız görüntü işleme. Kilit ve disk yazma eklenir.” |
| D28 | E-N13 | 6. bölüm, Hata | “Bu bilinçli bir sınırdır.” silinir |
| D29 | E-N14 | Status | Bağımsız incelemenin sürdüğü yazılır |
| D30 | E-N16 | Süre sınırı altı | “Yukarıda, 1. bölümde anlatılan atlama bu tahminden farklıdır. Gerçek 800 px dosyaya bakar. Seyrek olarak sığabilecek bir denemeyi de atlayabilir.” |
| D31 | E-N17 | Mimari şeması | “bir kez çalışan komut” yerine “small komutu” |

## Değişiklik önerilmeyenler

| Kaynak | Sınıf | Gerekçe |
|---|---|---|
| Z-M2, E-N7 · Boy onayının zamanı | ESCALATE | Sahip 29 Aralık 2026’da birleştirmeden önceyi seçti. İnceleyiciler bu konuşmayı göremezdi. Riski bilinir: ret gelirse sonraki aşamaların eşik ve örnekleri yeniden yapılır |
| Z-N4 · `small` için tek işlem ve özel kilit | DECLINE | Kilit birkaç dakika kesintisiz tutulur. Web yanlışlıkla açıksa yüklemeler o süre bekler. Fotoğraf başına kısa kilit bu durumu önler |
| Z-N5 · Sabit JPEG örnekler | DECLINE | Depoya 1,2 MB ikili dosya ekler. Üretim tarifi 1.5’te zaten gerekli |
| Z-N7 · Fazla ayrıntı | DECLINE | Test adları ve beklentileri test kuralı gereği kalmalı. Kuralın üç yerde farklı yazılması K2 ile giderilir |
| Z-M3 seçenek B · `Image.draft` | ESCALATE | K1’de sahibe sunuldu, seçilmedi |
