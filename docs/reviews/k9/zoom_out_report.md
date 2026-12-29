# K9 · Küçük fotoğraf boyu · 5. aşama, genel bakış

**Hedef** · [design_draft.md](../../../design_draft.md), commit `8964931`, tamamı (1–585). Tasarım 1–254, uygulama planı 255–585.

**Ön denetim** · 1 hedef ve 54 bağlam dosyası, hepsi metin ve okunabilir. 42’si belgenin bağlantılarından, 12’si sahibin onayladığı ek listeden geldi. Görsel ve dış bağlantı yok.

**İnceleyiciler** · `egm-zoom-out` ve `egm-inventive-catalyst`. İkisi de bu konuşmayı görmeden, salt okunur çalıştı. Test veya ölçüm çalıştırmadılar.

**Sonuç** · Blocker yok, 3 Major, 7 Nit. İki inceleyici de ana mimariyi uygun buldu: tek ek dosya, anahtardan hesaplanan ad, mevcut rotaya tek parametre.

“Denetim” satırları ana ajanın kaynaklarda yaptığı kontroldür, inceleyicinin görüşü değildir.

## Major

### M1 · Boy kuralı hedefle çelişiyor ve üç hâl gereğinden karmaşık olabilir

- **Kaynak** · Zoom Out.
- **Yer** · `design_draft.md`, “Goals” 2. madde, “1. Küçük dosyayı üretmek”, 1.1 ve “Alternatives Considered”.
- **Alıntı** · Hedef: “Dosya 65.000 baytı aşarsa uzun kenar 640 px olur, yine aşarsa kalite bir kez 55’e iner.” Plan: “800 px dosya 101.500 baytı aşarsa doğrudan 3. adıma geçilir.”
- **Çelişki** · Atlama kuralı Hedef 2’de yok. Plan, atlanan bir fotoğrafın 640 px, kalite 75’e sığabileceğini, yine de kalite 55 ile saklanacağını kendisi söylüyor. Hedef ise bu fotoğraf için kalite 75 istiyor.
- **Karmaşıklık** · İki eşik ve üç çıktı hâli var. 101.500 değeri 10 sentetik görüntüye dayanıyor.
- **Yazılmamış seçenek** · 800 px kalite 75, sınır aşılırsa doğrudan 640 px kalite 55. En fazla iki kodlama olur. Atlama eşiği, üç kodlamalı aralık ve onun ölçümü kalkar. Bedeli: 640 px, kalite 75’e sığacak fotoğraflar kalite 55 ile saklanır. Örneğin B örneği.
- **Kanıt** · Sahibin altı görseli 800 px’te 29–58 KB, hiçbiri ikinci adıma girmiyor ([pilot kaydı](../../PILOT_READINESS.md#k9-ölçümü)). Ara adımın kaç gerçek fotoğrafa yarayacağı doğrulanamadı.
- **Denetim** · Çelişki doğru. İki metin de belgede duruyor ve ikisi de sahip tarafından onaylandı.

### M2 · En riskli iki varsayım bütün kod yazıldıktan sonra sınanıyor

- **Kaynak** · Zoom Out.
- **Yer** · `design_draft.md`, “9. Riskler ve sınırlar”, “Sıra ve kurallar”, 1.5 ve “Birleştirmeden önce sahibin yapacakları”.
- **Alıntı** · “800 px, 640 px ve kalite 55 örneklerini telefonda birlikte onaylamak.”
- **Boy onayı** · Telefonda ret çıkarsa eşikler, testler, K9 örnekleri, belgeler ve eski fotoğraflar için üretilen dosyalar yeniden yapılır. Örnekler 1. aşamada hazır olduğu hâlde 2. aşama onayı beklemiyor.
- **Yeni sekme ve not** · Bağlantının açacağı parametresiz rota bugün de var. Not yalnız React durumunda ([CardDetail.tsx](../../../frontend/components/cards/CardDetail.tsx)). Bu varsayım kod yazılmadan telefonda denenebilir.
- **Öneri** · Boy onayını 1. aşamanın commit koşulu yapmak, sekme denemesini 4. aşamadan önceye almak.
- **Denetim** · Boy onayının zamanını sahip 29 Aralık 2026’da bilerek seçti: birleştirmeden önce, üçü birlikte. İnceleyici bu kararı görmedi. Sekme denemesinin zamanı ayrıca kararlaştırılmadı, notun yalnız bellekte olduğu doğru.

### M3 · Bellek kapısı değişikliğin etkisini ölçmüyor ve işi ilgisiz bir nedenle durdurabilir

- **Kaynak** · İki inceleyici de ayrı ayrı buldu.
- **Yer** · `design_draft.md`, “Goals” 7. madde, “Durma koşulu” ve 1.5.
- **Alıntı** · “Bugünkü kod zaten 258–260 ölçüldü, yani pay 0–2. Eski sürüm de 260’ı aşarsa iş yine durur.”
- **Gerekçe** · Yeni kod belleği hiç artırmasa da sıradan oynama işi durdurabilir. Plan üç tekrarın en yükseğini alıyor, bugünkü kayıt ise satır başına tek koşu. Eski kodun bile sınırı geçmesi bu yüzden daha olası.
- **Seçenek A · Farka bağlamak (Zoom Out)** · Yeni tepe, aynı oturumdaki eski tepeyi en çok belirli bir miktar aşabilir. Mutlak sınır gerekiyorsa konteynerin gerçek bellek sınırından türetilir.
- **Seçenek B · Belleği düşürmek (Inventive Catalyst)** · JPEG baştan küçültülmüş açılır (`Image.draft`). 12 MP görüntü 2000 × 1500 açılır, açılmış hâli yaklaşık 48 MB yerine 12 MB tutar (hesap).
  - Yükleri: yeni yüklemelerin 1600 px baytları değişir, bu 1.1’deki “bayt bayt aynı kalır” sözüyle çelişir ve sahibin onayını ister. İnce ayrıntı farklı çıkabilir. Yalnız uzun kenarı yaklaşık 3200 px ve üstündeki JPEG’lerde işe yarar, büyük PNG ve WebP’de yaramaz. JPEG’e özel kod yolu ve test ekler.
  - Hazır yedek olarak da yazılabilir: ölçüm durursa sahibe bu seçeneğin sayıları da sunulur.
- **Denetim** · Kayıttaki 258, 259 ve 260 MB ile “tek koşu” ifadesi doğru. Kurulu Pillow ile 4000 × 3000 sentetik JPEG, 1600 × 1200 istenince 2000 × 1500 açıldı, 1600 × 1600 istenince küçülmedi. Açma ve küçültme bu bilgisayarda 170 ms’den 77 ms’ye indi. Tek görüntüyle yapılan kaba bir denemedir, bellek ölçülmedi. Hedef 7 onaylı olduğu için karar sahibin.

## Nit

### N1 · Tek bir eksik fotoğraf bütün siteyi kapalı tutabilir

- **Kaynak** · Inventive Catalyst.
- **Yer** · “8. Devreye alma ve geri dönüş” ve 3.4. “`failed` sıfır değilse web açılmaz, 1600 px dosyaları yedekle karşılaştırılır.”
- **Gerekçe** · `failed`, 1600 px dosyası önceden kayıp olan fotoğrafı da sayar. Tekrar çalıştırmak bunu çözmez, 3.3’teki test de ikinci koşuda `failed` 1 bekliyor. Dosya yedekte de yoksa belgede çıkış yok. Oysa onaylı davranış yalnız o fotoğraf için 404 ([PLAN.md](../../PLAN.md)).
- **Öneri** · Kaynağı eksik fotoğrafı ayrı saymak veya en azından README adımına çıkış yolunu yazmak. Yedekle karşılaştırma zorunlu kalmalı, çünkü yanlış volume da böyle görünür.
- **Denetim** · Doğru. Referans sorgusu kart durumuna bakmıyor, kapatılmış kartın eksik dosyası da sayılır.

### N2 · Unutulan komut için üçüncü yol yazılmamış

- **Kaynak** · Inventive Catalyst.
- **Yer** · “4. Eski fotoğraflar”, “9. Riskler ve sınırlar”, “Taslakta elenen seçenekler”.
- **Öneri** · Compose içinde `small` komutunu bir kez çalıştırıp kapanan servis. Bunu eklemek veya elenme gerekçesini yazmak.
- **Yükleri** · README ve CI servisleri migration’dan önce başlattığı için ilk açılışta tablo yoktur ve iş başarısız olur. Her açılışta bütün küçük dosyalar taranır. `compose.e2e.yaml` için de ayar gerekir.
- **Denetim** · CI ve README sırası doğru: önce `up --wait`, sonra `alembic upgrade head`.

### N3 · Açılış uyarısı geçici bir durum için kalıcı kod ekliyor

- **Kaynak** · Zoom Out. N2 ile aynı konuya ters yönden bakıyor.
- **Yer** · “4. Eski fotoğraflar”, 3.1, 3.2 ve 3.3.
- **Gerekçe** · Eksik dosya yalnız README’de yazan üç işletmen adımında doğar, komut da eksikleri zaten sayar. Uyarı, açılışa veritabanı ve depo okuması, üç yutulan hata türü ve üç test ekliyor.
- **Öneri** · “Yalnız README adımı ve komut çıktısı” seçeneğini de alternatiflere yazmak.
- **Denetim** · `lifespan` bugün yalnız bağlantı havuzunu yönetiyor, doğru. Uyarı sahibin onayladığı bir karar.

### N4 · Eski fotoğraf komutu, planın istemediği canlı çalışmaya göre tasarlanmış

- **Kaynak** · Zoom Out.
- **Yer** · “4. Eski fotoğraflar”, 3.1 ve 3.3. “web durdurulmuşken çalışır. O sırada dışarıdan yükleme gelemez.”
- **Gerekçe** · Fotoğraf başına oturum, ortak kilit ve yeniden denetim yalnız yükleme sürerken işe yarar. `cleanup` deseni yetebilir: tek oturum, bakım kilidi, anahtarları bir kez okumak. `test_fill_small_rechecks_the_reference` gereksizleşir.
- **Bedeli** · İşlem birkaç dakika açık kalır, web yanlışlıkla açıksa yüklemeler bekler.
- **Denetim** · Bakım kilidi [images.py](../../../backend/app/services/images.py) içinde var ve README temizlik için aynı bekletmeyi yazıyor.

### N5 · Hız testinin fotoğraf yolu mevcut desenden uzun

- **Kaynak** · Zoom Out.
- **Yer** · 5.1–5.3. “depoya ikili dosya eklenmez.”
- **Öneri** · İki sabit JPEG `backend/tests/fixtures/` altına konursa üretim, base64 ve `maxBuffer` işi kalkar. Bedeli yaklaşık 1,2 MB. Yükleyip onaylama adımı [moderation.spec.ts](../../../frontend/e2e/moderation.spec.ts) içindeki `publish` yardımcısında zaten var, ortak dosyaya taşınabilir.
- **Denetim** · İki ikili örnek dosya ve `publish` yardımcısı depoda var.

### N6 · Next.js görsel iyileştirmesinin neden seçilmediği yazmıyor

- **Kaynak** · Zoom Out.
- **Yer** · “Alternatives Considered”.
- **Öneri** · Tek satır eklemek: özel fotoğraf oturum denetiminden geçmeli ve herkese açık bir iyileştirme adresine taşınmamalı.
- **Denetim** · Ret gerekçesi [DESIGN.md](../../../DESIGN.md) “Fotoğraf” maddesinde yazılı.

### N7 · Bazı bölümler gereğinden ayrıntılı ve boy kuralı üç yerde yazılı

- **Kaynak** · Zoom Out.
- **Yer** · “1. Küçük dosyayı üretmek”, 1.1, 3.1 ve 4. aşama tablosu.
- **Öneri** · Kuralı tek yerde tutup diğerlerinden bağlantı vermek. M1’deki çelişki bu tekrardan doğdu. Test adları ve beklentileri kalmalı, [test kuralı](../../TESTING.md) bunu istiyor.

## Bakılıp sorun bulunmayanlar

- **Yeniden kullanım** · Depoda başka görsel küçültme veya WebP kodlama kodu yok.
- **Tek rota ve parametre** · İki rota da yetki sorgusunu dosya açılmadan önce çalıştırıyor.
- **Şemasız ad ve geri dönüş** · Eski temizlik `.small.webp` adını tanımıyor ve silmiyor.
- **Okurken üretmenin reddi** · Yanıtlar `no-store` ve okumalar iki işlik sınırın dışında.
- **1600 px’e sessiz dönüş** · K9 testi adresi, ağırlığı ve boyu denetlediği için gizli kalmaz.

## Doğrulanamayanlar

- Belgedeki süre yüzdeleri, dosya boyutları ve K9’un yeni örneklerle geçeceği.
- Telefonun arka plandaki sekmeyi yeniden yükleyip yüklemediği.
- Inventive Catalyst istemci testlerini, `photo_cases.py` dosyasının tamamını, `SPEC.md` ve `PRODUCT_DESIGN_SPEC.md` dosyalarını okumadı.
