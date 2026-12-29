# K9 · Küçük fotoğraf boyu · 6. aşama, anlaşılırlık

**Hedef** · [design_draft.md](../../../design_draft.md), tamamı (1–585), `8964931` ile aynı metin. 5. aşamadan sonra belge değişmedi.

**İnceleyici** · `egm-comprehension`. Yalnız bu belgeyi ve kendi rol tanımını okudu. Koda, bağlantılı dosyalara ve 5. aşama raporuna bakmadı.

İlk iki başlık inceleyicinin kendi metnidir, değiştirilmedi. “Denetim” satırları ana ajanın kontrolüdür.

## What this proposes

Sunucu, yüklenen her fotoğrafın 1600 px dosyasının yanına bir de küçük WebP dosyası yazar: 800 px, ağırsa 640 px, yine ağırsa kalite 55. Akış, listeler, detay ve düzeltme formu bu dosyayı `?size=small` ile ister. İnceleme ekranı ve yeni sekmede açılan “Fotoğrafı büyük aç” bağlantısı 1600 px'i kullanır. Eski fotoğrafların küçük boyunu elle çalıştırılan `small` komutu üretir; eksik kalırsa API açılışta uyarı yazar ve okuma 1600 px'e döner. İş beş aşamadır. İlk aşamadaki süre ve bellek ölçümü sınırı aşarsa iş durur. Amaç, K9 hız ölçütünü (medyan LCP ≤ 2,5 sn, CLS ≤ 0,1) gerçekçi fotoğraflarla geçmektir.

## How the existing system works, per this document

API yüklenen fotoğrafı çözer, yönünü düzeltir, 1600 px'e indirir, WebP kalite 85 ile özel bir depoya yazar ve anahtarını veritabanında `photo_key` olarak tutar. Aynı anda en fazla iki görsel işlenir. Kart ve deneme fotoğraflarının birer rotası vardır; bu rotalar dosyayı açmadan önce oturumu ve kart durumunu denetler, bütün ekranlara aynı 1600 px dosyayı `private, no-store` ile gönderir. Sahipsiz dosyaları ayrı bir `cleanup` komutu siler. 310 KB'lık fotoğraflarla LCP akışta 8,3 sn, detayda 3,9 sn'dir. Mevcut test 15–26 KB'lık örnekler kullandığı için bunu göstermez.

**Denetim** · İki özet de belgeyle ve onaylı kararlarla örtüşüyor. Yanlış anlaşılan bölüm yok.

## Bulgular

Blocker yok, 5 Major, 10 Nit. Hepsi `design_draft.md` içindir.

### Major

**1. Bugünkü tepe bellek için iki farklı sayı var**

- **Yer** · Satır 30, Goals: “Tepe bellek 209 ve 210 MB, yani değişmedi”. Satır 381, 1.5: “Bugünkü kod zaten 258–260 ölçüldü, yani pay 0–2”.
- **Boşluk** · İki ölçümün neden 50 MB ayrıldığı yazmıyor. Goals’u okuyan, 260 sınırına rahat bir pay olduğunu sanır. Oysa iş, değişiklik hiç bellek eklemese de durabilir. Bu risk 9. bölümdeki tabloda yok.
- **Birim** · Sınır satır 27 ve 121’de “260 MB”. Satır 375 aynı sayının aslında MiB olduğunu söylüyor, satır 379’da birim yok.
- **Denetim** · Doğru. 209 ve 210 MB yalnız görsel işleme ölçümünden, 258–260 ise yük altındaki API sürecinden geliyor. 5. aşamanın M3 bulgusuyla aynı kök.

**2. Onay ölçütünün dayandığı ürün terimleri tanımsız**

- **Yer** · Satır 54, CUJ 1: “bağlantı noktasını ve malzemeyi seçebilir”. Aynı terim satır 197, 226 ve 579’da da geçiyor.
- **Boşluk** · Boy kuralının kabulü “bağlantı noktası seçiliyor mu” sorusuna bağlı, ama terim ne tanımlı ne bağlantılı. Ağ uç noktası, “seçmek” de arayüzde seçim yapmak sanılabilir.
- **Aynı eksik** · Ürünün ne olduğu, “kart”, “deneme” ve kart durumları da açıklanmıyor. Overview’a iki üç cümle yeter.
- **Denetim** · Doğru. Görülmesi gereken ayrıntılar [kavram özetinde](../../../concepts_brief.md) yazılı, taslağa taşınmamış.

**3. `failed` kalıcı olarak sıfırlanamazsa çıkış yolu yok**

- **Yer** · Satır 185, 8. bölüm: “başarısız sayısı sıfır olmalıdır”. Satır 464, 3.4: “`failed` sıfır değilse web açılmaz, 1600 px dosyaları yedekle karşılaştırılır”.
- **Boşluk** · 1600 px kaynağı eksik kart her koşuda `failed` sayılır (satır 438, 450). Dosya yedekte de yoksa ne yapılacağı yazmıyor. İşletmeci tek bir kayıp fotoğraf yüzünden siteyi kapalı tutar veya kuralı kendi kararıyla çiğner.
- **Denetim** · Doğru. 5. aşamada N1 olarak da bulundu. İki bağımsız inceleyici aynı sonuca vardı, burada önemi Major.

**4. Uyarıyı gören kişiye web’i durdurması söylenmiyor**

- **Yer** · Satır 156, 4. bölüm: “Bu yüzden web durdurulmuşken çalışır”. Satır 161 ve 445: uyarıda yalnız sayı ve komut var.
- **Boşluk** · Uyarı en çok web açıkken görülür. İşletmeci komutu olduğu gibi çalıştırır ve API’nin iki işine üçüncü bir görsel işi eklenir. Satır 464’teki geri yükleme adımı da yalnız “aynı komut” diyor. Durdurmanın zorunlu mu, tavsiye mi olduğu belli değil.
- **Denetim** · Doğru. Yarışlar kilitle çözülüyor, durdurmanın nedeni yalnız işlemci ve bellek yükü. Belge bunu ayırmıyor.

**5. Pilottaki %5 eşiğinin nasıl ölçüleceği belli değil**

- **Yer** · Satır 196, 9. bölüm: “Pilotun ilk haftasında pay %5’i geçerse boy kuralı yeniden ele alınır”.
- **Boşluk** · Komut yalnız üç durumda çalışıyor, pilot izlemesi bunlardan biri değil. Kimin, ne zaman çalıştıracağı ve payın neye bölüneceği yazmıyor. Uygulama planındaki belge tablolarında da bu adım yok, yani plan aynen uygulanırsa önlem hiç çalışmaz.
- **Onay durumu** · “%5 bu taslağın önerisidir” cümlesi, onayın bu eşiği kapsayıp kapsamadığını açık bırakıyor.
- **Denetim** · Doğru. Uygulama planında bu izlemeyi README’ye veya pilot kaydına taşıyan bir satır yok.

### Nit

**6. Boy kuralı iki yerde farklı**

- **Yer** · Satır 22 ve 95–97 ile satır 104.
- **Boşluk** · Yalnız hedefi okuyan, 640 px ve kalite 75 ile sığacak bir fotoğrafın hiçbir zaman 55’e inmeyeceğini sanır. Satır 104 bunun olabileceğini kabul ediyor.
- **Denetim** · 5. aşamadaki M1 ile aynı çelişki, orada önemi Major.

**7. “En iyi sonuç 4,2 sn”, bugünkü 3,9 sn’den kötü görünüyor**

- **Yer** · Satır 15, 17 ve 210.
- **Boşluk** · 4,2 sn’nin hangi ekrana ait olduğu yazmıyor, iki sayı çelişiyor gibi okunuyor.
- **Denetim** · Doğru. 4,2 sn akışa ait: 9372 ms’den 4184 ms’ye indi ([pilot kaydı](../../PILOT_READINESS.md#k9-ölçümü)).

**8. Süre sınırı için seçilen çözüm eksik yazılmış**

- **Yer** · Satır 229: “Seçilen: hızlı kodlama ayarı”. Satır 117: “yalnız hızlı ayarla %21–23”.
- **Boşluk** · Sınırı 1. bölümdeki üç seçim birlikte tutuyor. Yalnız bu tabloyu okuyan öteki ikisini gereksiz sanabilir. Satır 30’daki %9’un hangi ağırlıkta fotoğrafla ve hangi kodlama ayarıyla ölçüldüğü de yazmıyor.

**9. “65 KB kesin sınır” ifadesi kuralla uyuşmuyor**

- **Yer** · Satır 234: “65 KB kesin sınır olmaktan çıkar”. Satır 22: “Bu son dosya sınırı aşsa da kullanılır”. Satır 115’te son dosya 92 KB.
- **Boşluk** · Sınır seçilen çözümde de kesin değil, ret gerekçesi yanlış anlaşılır.

**10. Bozuk küçük dosyanın hangi hataya düştüğü yazmıyor**

- **Yer** · Satır 402, 2. aşama: “`MissingPhoto` olursa 1600 px açılır, `StorageError` olduğu gibi yükselir”.
- **Boşluk** · Bozuk dosyanın 503 vereceği sanılabilir. “`MissingPhoto` (eksik veya bozuk)” demek yeter.
- **Denetim** · Kodda bozuk WebP `MissingPhoto` verir. Davranış belgedeki beklentiyle uyumlu, eksik olan açıklama.

**11. `discard_unbound` sonucu belirsiz**

- **Yer** · Satır 299, 1.1. Satır 166 yalnız 503’ü anlatıyor.
- **Boşluk** · Silinememenin ne zaman `False`, ne zaman `StorageError` olduğu ayrılmıyor. İlk silme hata verirse ikincinin denenip denenmeyeceği de açık değil.
- **Denetim** · Doğru. Kodda dosya yoksa veya değiştiyse `False`, sistem hatasında `StorageError`. `rollback_photo` ikisini de `StorageError` yapıyor, yani kullanıcı iki durumda da 503 görür.

**12. Kilit üç ayrı adla geçiyor**

- **Yer** · Satır 155: “ortak veritabanı kilidi”. Satır 453: “Temizlik kilidi”. Satır 454: “bakım kilidi”.
- **Boşluk** · Tek kilit mi, aynı kilidin paylaşımlı ve özel kipleri mi olduğu anlaşılmıyor.
- **Denetim** · Tek kilit, iki kip: yükleme ve `small` paylaşımlı, temizlik özel.

**13. “Sweep” ve sayı çiftleri açıklanmıyor**

- **Yer** · Satır 324–335, 1.3 tablosu: “Sweep `(2, 0)`”.
- **Boşluk** · Sweep’in `cleanup` olduğu ve çiftin (silinen, başarısız) anlamına geldiği yazmıyor.

**14. “Test kalırsa” iki anlama geliyor**

- **Yer** · Satır 270: “Burada olmayan bir test kalırsa iş durur ve sahibe sorulur”. Aynı kullanım satır 15’te de var.
- **Boşluk** · “Başarısız olursa” yerine “geriye kalırsa” diye okunabilir. Bu bir durma kuralı, açık yazılmalı.

**15. “C dikey” örneğinin karara girip girmediği belirsiz**

- **Yer** · Satır 373 ve 379, 1.5: “A–D’nin her birinde”.
- **Boşluk** · Tabloda beş örnek var, “C dikey” ayrı satır. “Beş örneğin her birinde” demek yeter.
- **Denetim** · Doğru. Gürültü denetimindeki “A–D” ifadesi de aynı belirsizliği taşıyor.
