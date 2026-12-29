# K9 · Küçük fotoğraf boyu · 9. aşama, uygulamaya hazırlık

Status: resolved

**Çözüm (29 Aralık 2026)** · Sahip 20 maddeyi tek tek karara bağladı. 18’i önerildiği gibi yazıldı. M7 değişti: onay artık 2. aşamayı bekletiyor. Nit 9 (KB birimi) atlandı. Nit 13 düzeltilmedi (DECLINE). Satır numaraları düzeltmeden önceki metne aittir.

**Hedef** · [design_draft.md](../../../design_draft.md), uygulama planı (267–602), commit `416c966`. Birinci tur.

**İnceleyiciler** · `egm-implementation-readiness`, `egm-codebase-details` ve `egm-style`. Üçü de bu konuşmayı görmeden, salt okunur çalıştı. Test veya ölçüm çalıştırmadılar. Çalışmayan inceleyici yok.

**Sonuç** · 1 Blocker, 7 Major, 13 Nit. Ham sayı 2 Blocker, 9 Major ve 19 Nit idi, aynı bulgular birleştirildi. Bir Major’ı ana ajan denetim sırasında buldu. Mimari değişmiyor, düzeltmelerin hepsi plan metninde.

“Denetim” satırları ana ajanın kontrolüdür. Kimlikler `<inceleyici>-<tur>-<sıra>` biçimindedir. Sınıfı yazmayan bulgu PROPOSE FIX’tir.

## Blocker

### B1 · `small` testlerinin beklediği sayılar tutmaz

- **Kaynak** · readiness-1-B1, codebase-1-B1. İkisi ayrı ayrı buldu.
- **Yer** · 3.3 Testler.
- **Alıntı** · “İlk koşu 4 / 1 / 1 / 0, ikinci koşu 0 / 5 / 1 / 0” ve “`small` komutu `missing=0 failed=0` ile biter”.
- **Kusur** · [photo_cases.py](../../../backend/tests/photo_cases.py) testleri tek veritabanını paylaşıyor. Her testin klasörü siliniyor, kart ve deneme satırları kalıyor. `small` bütün anahtarları okuduğu için bunları kayıp sayar. Kalıcılık testi de aynı veritabanında çalıştığı için komut 1 koduyla biter ve test orada durur.
- **Düzeltme** · 3.3’e: `Storage.setUp` ilk iş olarak, `self.db` açılmadan önce, `TRUNCATE users CASCADE` çalıştıran bir `addCleanup` kaydeder. İlk kaydedilen en son çalışır, yani `self.db` kapandıktan sonra. Her test ve sonraki kalıcılık provası boş tabloyla başlar.
- **Denetim** · Doğru. `setUp` içinde satır silme yok, `compose()` `check=True` kullanıyor. Betik yalnız geçici test veritabanında çalışıyor, başka ortamda başlamadan çıkıyor.

## Major

### M1 · Telefon onayının görselleri gerçek fotoğraf değil ve 1600 px’e ulaşmıyor

- **Kaynak** · Ana ajan. readiness-1-N5 (görsellerin yeri yazmıyor) denetlenirken bulundu.
- **Yer** · 1.5 “Telefonda onay için örnekler”, “Birleştirmeden önce sahibin yapacakları”.
- **Alıntı** · “sahibin altı görselinden […] Yanlarına karşılaştırma için 1600 px konur.”
- **Kusur** · Altı PNG’nin hepsi 1184 × 880 veya 880 × 1184. Yanlarına konacak “1600 px” gerçekte 1184 px olur. Dosyalarda kamera bilgisi yok, bir görsel üretim hizmetinin iş numarası var. Kavram özeti ise onayı sahibin fotoğraflarıyla, 1600 px’e karşı istiyor.
- **Karar** · Sahip gerçek fotoğraf da ekleyecek.
- **Düzeltme** · 1. aşamanın ölçümü bitince sahip en az dört telefon fotoğrafı verir: ikisi dikey, ikisi bağlantı noktası görünen Life Hacks. Doğrudan telefondan alınır, uzun kenarı en az 1600 px, JPEG ve en fazla 5 MB olur. En ağır ikisinde üç hâl de hazırlanır. Altı görsel ek örnek kalır, onların yanına 1184 px’lik hâlleri konur. Yeni fotoğrafların küçük dosya ağırlıkları pilot kaydına yazılır. Hiçbiri depoya girmez, çünkü konum bilgisi taşıyabilirler.

### M2 · Örnek fotoğrafın tarifi eksik

- **Kaynak** · readiness-1-M1, codebase-1-M2, style-1-M3.
- **Yer** · 1.5 “Örnekler”, 5.1.
- **Alıntı** · “iki gürültü katmanı BICUBIC büyütülür ve `ayrıntı` oranıyla karıştırılır.”
- **Kusur** · Gürültünün rengi, rastgele baytların nasıl çekildiği, katman sırası ve oranın hangi katmana ait olduğu yazmıyor. Başka bir yorum, C örneğini üç kodlamalı aralığın ve K9 örneklerini 55.000–65.000 baytın dışına atabilir.
- **Düzeltme** · 1.5’e sözde kod, 5.1’e aynı tarife bağlantı ve ayar kuralı:

```text
üret(g, y, ayrıntı, ince):
  r = Random(1);  m = max(g, y)
  katman(n) = RGB görüntü, boyut (g·n // m, y·n // m), baytları r.randbytes → BICUBIC ile (g, y)
  a = katman(10), b = katman(500)            # bu sırayla
  sonuç = a × (1 − ayrıntı) + b × ayrıntı     # Image.blend
  ince > 0 ise sonuç = sonuç × (1 − ince) + katman(2000) × ince
A–D: ince = 0,1.  K9 örnekleri: ince = 0.
```

- **Denetim** · Tarif, 29 Aralık’ta denenen betikten alındı. Betik yeniden çalıştırıldı, A, C ve D için plandaki 58,6, 99,5 ve 112,7 KB aynen çıktı. JPEG’ler 2,7–3,0 MB, 5 MB sınırının altında.

### M3 · Ek sürenin formülü yazılı değil

- **Kaynak** · style-1-M1.
- **Yer** · 1.5 “Süre” ve “Karar”.
- **Alıntı** · “Yani sürüm başına 10 değer olur.”
- **Düzeltme** · “Her sürüm, örnek ve ölçü için 10 değer olur. Ek süre = yeni sürümün 10 değerinin ortancası ÷ eski sürümün 10 değerinin ortancası − 1.”
- **Denetim** · Doğru. Sınıra yakın sonuçta iki okuma farklı karar verebilir.

### M4 · Yoğun yüklemede kopan bağlantı tanımsız

- **Kaynak** · style-1-M2, readiness-1-N1, codebase-1-N1.
- **Yer** · 1.5 “Yoğun yükleme” ve “Bellek”.
- **Alıntı** · “503’ten sonra yanıttaki `Retry-After` kadar (1 sn) bekleyip yeniden gönderir.”
- **Kusur** · Sınır dolunca API gövdeyi okumadan yanıtlıyor, bağlantı bazen kopuyor. O zaman yanıt da başlık da yok. Betiğin ne yapacağı durma kararını etkiler.
- **Düzeltme** · “Kopan bağlantı 503 gibi 1 sn bekletir ve ayrıca sayılır. Yalnız 3 dakika içinde gelen 201’ler sayılır. Bellek ölçümündeki göndericiler de bu kurala uyar.”
- **Denetim** · Doğru. Pilot kaydında 4 göndericide 1, 8 göndericide 17 kopma var.

### M5 · Hız testini yineleme komutu yanlış sonuç verebilir

- **Kaynak** · codebase-1-M1, readiness-1-N2, style-1-N6.
- **Yer** · 5. aşama “Doğrulama”.
- **Alıntı** · “ardından yalnız hız projesi bir kez daha”.
- **Kusur** · Hız projesi öteki iki projeye bağlı. `--project=performance` onları da yeniden çalıştırır, ilk koşuda yayımlanan kartlar akış sırasını bozar. İki koşu ayrışırsa hangisinin sayılacağı da yazmıyor.
- **Düzeltme** · `npx playwright test --no-deps --project=performance`. İki koşu da bütçeleri karşılamalı, iki sonuç da pilot kaydına yazılır.
- **Denetim** · Doğru. Bağımlılık [playwright.config.ts](../../../frontend/playwright.config.ts) içinde.

### M6 · İşletim adımları tek hücrede, geri dönüş hiç denenmiyor

- **Kaynak** · style-1-M4, style-1-M5.
- **Yer** · 3.4 README satırı, 3. aşama “Doğrulama”, doğrulama tablosunun 8. satırı.
- **Alıntı** · “README adımları ve 7. gün sayımı boş volume’lu ayrı bir projede bir kez uygulanır.”
- **Kusur** · Beş yönerge tek tablo hücresinde. Geri dönüş maddesi web’i durdurmayı söylemiyor. Hedef 8 eski sürümün bütün fotoğrafları okuyacağını söylüyor, ama hiçbir adım eski sürümü yeni depoyla çalıştırmıyor. Boş depoda tamamlanacak eski fotoğraf da olmaz.
- **Düzeltme** · Yönergeler tablonun altında beş ayrı madde olur, geri dönüş geçiş adımlarını baştan uygular. Deneme: ayrı proje `17c7278` ile açılır, kart ve deneme fotoğrafı yüklenir, yeni sürüme geçilir, bir fotoğraf daha yüklenir, eski sürüme dönülür ve bütün fotoğrafların açıldığı doğrulanır.
- **Denetim** · Doğru.

### M7 · Telefon onayının 2. aşamayı bekletip bekletmediği yazmıyor

- **Kaynak** · style-1-M6.
- **Yer** · 1.5 “Telefonda onay için örnekler”.
- **Alıntı** · “Dosyalar depoya girmez, sahibe telefonda bakması için verilir.”
- **Kusur** · Örnekler 1. aşamada hazır, onay birleştirmeden önce. Geç gelen ret, beş aşama bittikten sonra boy kuralını değiştirir.
- **Düzeltme** · “Onay 2. aşamayı bekletmez, ama onaysız birleştirilmez. Sahip erken bakarsa, ret hâlinde yinelenecek iş azalır.”
- **Denetim** · Belirsizlik doğru. Zamanı sahip daha önce seçti, düzeltme onu değiştirmiyor.

## Nit

| No | Kaynak | Yer | Düzeltme | Denetim |
|---|---|---|---|---|
| 1 | codebase-1-N2 | 3.1, 4. adım | `missing` yalnız 1600 px dosyası açılırken gelen `MissingPhoto`’dur. Küçük dosyayı yazarken gelen `failed` sayılır | Doğru, `_validate_webp` iki yerde de aynı hatayı veriyor |
| 2 | codebase-1-N3 | 3.3 | Başarısızlık, küçük dosyanın adında bir dizin oluşturularak verilir. Böylece ayrı süreçteki çıkış kodu da sınanır | Doğru, taşıma üzerine yazmıyor |
| 3 | codebase-1-N4, readiness-1-N4 | 1.1 `Created` | 1600 px için `_name` ve `_file` adları kalır, küçük dosya yeni alana girer | Doğru, bir test `old._file` alanını okuyor |
| 4 | codebase-1-N5 | 2. aşama testleri | “Durum her satırda, gövde yalnız ret alan satırlarda aynı.” | Doğru |
| 5 | codebase-1-N6 | 3.4 README | Bozuk 1600 px dosyası onarılana kadar açılış uyarısı sürer | Doğru |
| 6 | codebase-1-N7, readiness-1-N3 | 5.3 Hazırlık | `beforeAll` içinde `test.setTimeout(120_000)`. Bu bir hız bütçesi değildir | Doğru, varsayılan 30 sn |
| 7 | readiness-1-N6 | 3.4 PILOT_READINESS satırı | “Elle yapılacak kontroller” tablosuna yeni satır | Doğru, belgede 7. gün bölümü yok |
| 8 | style-1-N1 | 1.5 “İstek” | “İlk bayt gönderilirken başlar, 201 gelince biter” | Uygun |
| 9 | style-1-N2 | 1.5 örnek tablosu | “1 KB = 1000 bayt” | Doğru, betikten |
| 10 | style-1-N3 | 1.5 | “C” yerine “yatay C” | Doğru |
| 11 | style-1-N4 | 1.3 `test_replaced_receipt` | “Eski `Created` nesnesiyle geri alma yeni iki dosyaya da dokunmaz” | Doğru |
| 12 | style-1-N5 | 5.3 CI riski | 2,0–2,1 sn, 640 px dosyalarla ölçüldü. Yeni örnekler ilk kez bu aşamada ölçülür | Doğru |
| 13 | codebase, doğrulanamayan | 5.3 dikey detay | DECLINE. Dikey fotoğrafta kayma olabilir kaygısı. Kayıtta CLS 0,0005 ve 5. aşamadaki yeni dikey test bunu ölçüyor | Ek adım gerekmiyor |

## Sağlam bulunanlar

- 1.3 ve 1.4’teki bütün dosya sayıları ve sweep çiftleri. İki inceleyici tek tek izledi.
- Boy kuralının sözde kodu ve iki yeni testin beklenen değerleri.
- 401 ve 422 sırası, iki rotanın hata gövdeleri, açılışta yutulan hata türleri.
- Değişecek mevcut istemci testlerinin listesi ve klavye sırası.
- Servis adları, kap içi yollar, sayım komutu ve telefon bağlantı yolu.
- Uygulama planı ile tasarım bölümü arasında çelişki bulunmadı.

## Doğrulanamayanlar

- Süre yüzdeleri, %5 gürültü eşiğinin bu makinede tutup tutmayacağı ve K9’un yeni örneklerle geçeceği.
- Pilot kaydındaki “Tepe RSS” değerinin yöntemi kayıtta yazmıyor. Plan `VmHWM` diyor.
