# Goldfish Annotated Review Report

Status: resolved

21 Aralık 2026 · Elephant · [PLAN](../../../PLAN.md) 4B.1, inceleme girdisi `88aed07` satır 202–290 ve ilgili dosya listesi. [Birleşik rapor](consolidated_review_report.md) ve beş aşamanın bulguları esas alındı. Durum, bulguların değerlendirilip taslağın düzenlendiğini gösterir. İki Blocker için teknik doğrulama ve uygulama onayı bekleniyor.

## Öncelikli bulgular ve kararlar

Kimlikler aynı soruna işaret ettiğinde gerekçe ortaktır. Aşama 6 kimlikleri [okuma sırasını](comprehension_report.md) izler. Önem sütunu birleşik rapordaki önceliği gösterir. Bir önerinin plana eklenmesi ürün kararı sayılmaz.

### Blocker · Bakım bağlantısının kaybı

**C5, I8a · PROPOSE FIX** · Manuel bakım ve F4. Kilitli işlem sürerken mevcut plan yazıcıları dışlar. Ancak [PostgreSQL işlem kilidi](https://www.postgresql.org/docs/17/explicit-locking.html#ADVISORY-LOCKS) işlemle biter. Önce referansları okuyup bağlantı kaybını fark etmeden dizini taramak, sonradan eklenmiş bir anahtarı sahipsiz gösterebilir. Bu, çalışan kodda gözlenmiş bir silme olayı değildir.

Plan önce adayları sabitliyor, ardından aynı işlemde iki tabloyu sorguluyor. Anahtarlar yeniden kullanılmıyor. Aday listesi büyümüyor ve başka bağlantıya aktarılmıyor. Kilidini kaybeden yazıcı eski anahtarını yeniden bağlayamıyor. F4, sorgu öncesi ve sonrası kopmayı ayrı sınıyor. Ek maliyet aday sayısıyla büyüyen bellek ve sonraki taramaya kalan dosyalardır. Kilit tek başına dosya silmeyi veritabanıyla atomik yapmaz.

### Blocker · Yanlış dosyayı silme

**R9a, B9d · PROPOSE FIX** · Servis sınırı, anlık temizlik ve F5. [Modellerde](../../../../backend/app/models.py) tekillik kullanıcı ve istek kimliğindedir. İki tabloda görünmeyen bir ad başka bir açık işlemin dosyası olabilir. Taslak zaten yalnız kendi dosyasını silmeyi amaçlıyordu. Eksik olan, bu koşulun nasıl kanıtlanacağıydı.

Öneri, yalnız çakışmasız oluşturma sonrası çağrıya özel açık tanıtıcı vermek ve silmeden önce dosya kimliğini karşılaştırmak. Bu, yalnız backend'in yazdığı ve adların tekrar kullanılmadığı özel depo varsayımına dayanır. Tanıtıcı tüketimi ve tüm çıkışlarda kapatma sorumluluğu getirir. Kanıt yitirilirse anlık silme yapılmaz. F5, farklı anahtarlarla DB yarışını, aynı geçici veya son ad çakışmasından ayırır. Sonucu bilinmeyen commit ayrı olarak F4'e aittir.

### Major

| Kaynak | Karar | Kanıt ve plana işlenen sonuç |
|---|---|---|
| D7a, I8c | PROPOSE FIX | Karar 1, 10.000 × 1 girdisini kabul ediyor. 1600 px ölçeğinde kısa kenar 0,16 px olur. F2 iki yönü de kapsıyor. En az 1 px önerisi onaya açık. |
| D7b, S7 | PROPOSE FIX | Önceki D4 ve S1 için tek WebP'nin [mevcut okuyucuyla](../../../../backend/app/routers/cards.py) uyumu ve kayıplı dönüşüm maliyeti eklendi. Bakım alternatifleri zaten Manuel bakım altında karşılaştırılmıştı. |
| Z5, D7c, E7a | PROPOSE FIX | [SPEC](../../../SPEC.md), [veri kuralları](../../../data/architecture_spec.md), [DESIGN](../../../../DESIGN.md) ve [D4](../../../design/PRODUCT_DESIGN_SPEC.md) eski önerileri taşıyordu. PLAN kararları 1–4 ile eşitlendi. STATUS'taki politika onayı önceki committe düzeltilmişti. |
| I8b, A6a | PROPOSE FIX | Card ve Trial özgün özeti saklamıyor. F5 test çağırıcısı mevcut satırı döndürüp fazla dosyayı temizliyor. Kalıcı eşitlik kanıtı iddia edilmiyor. Migration sorumlusu sonraki yazma yolları öncesinde belirlenecek. |
| A6b | PROPOSE FIX | Kart rotasında yol çözümlendikten sonra üst dizin denetleniyor. Bu yüzden bağlantının bugün okunabilmesi mümkün. Gerçek eski kayıt envanteri bilinmiyor. Geçiş öncesi kontrol ve bağlama sonrası bayt doğrulaması eklendi. |
| R9b, B9c | PROPOSE FIX | Kart rotası bugün dosya yoluyla FileResponse döndürüyor. Açık tanıtıcıya geçişte kapanış sorumluluğu F3'e eklendi. Mevcut GET için 503 kararı açık. Yanıt başladıktan sonra yeni durum kodu gönderilemez. |
| T9a | PROPOSE FIX | [TrialInput](../../../../backend/app/schemas.py) yalnız JSON taşıyor. F2, servis hatası ve mevcut GET gövdesini ayrı inceliyor. Gelecek yükleme uçlarına ait HTTP kanıtı ertelendi. |
| B9a | CONTEST | Tüm dosya listesinin eksik olduğu iddiasını [PLAN](../../../PLAN.md) 4B genel dosya ve bitiş kapsamı tablosu çürütüyor. Silinecek dosya yok. Eksik test yolu B9b kapsamında mevcut tabloya eklendi. |
| B9b, R9c | PROPOSE FIX | [Compose](../../../../compose.yaml) portu sabitliyor ve [imaj](../../../../backend/Dockerfile) testleri içermiyor. Kalıcılık bölümünde ayrı proje, boş 8000 portu, standart girdiden çağırıcı ve [davet akışı](../../../../backend/tests/seed.py) belirtildi. |

### Nit

| Kaynak | Karar | Gerekçe ve düzenleme |
|---|---|---|
| Z6 | PROPOSE FIX | Proje adı port çakışmasını çözmez. Kalıcılık deneyi yalnız db ve api çalıştırır. |
| A6c, T9c | PROPOSE FIX | F5 geri alma sonrasında yeni işlemde paylaşımlı kilit alır. Özel kilit taramaya aittir. |
| I8d, T9b | PROPOSE FIX | Okuma bölümünde eski normal dosya ile bağlantı ayrıldı. I8d'nin kilit ve ortam gözlemleri de F5'e işlendi. |
| R9d | PROPOSE FIX | Geçici adın uzunluğu belirsizdi. Adım 3 tam biçimi, F4 benzer yönetilmeyen adın korunmasını tanımlar. |
| E7b | PROPOSE FIX | Ölçüm, tek yükleme ile iki eşzamanlı yüklemeyi ayırıyor. |
| E7c, D7d | PROPOSE FIX | DESIGN belirsiz gönderimde aynı içeriği koruyor. Fotoğrafı kaldırma kesin retle sınırlandı. Aynı kimlikle deneme ve düzeltilmiş gönderim ayrıldı. |

## Önceki tur ve kalan kararlar

[Önceki 24 bulgunun satır bazlı kanıtları](consolidated_review_report.md) üzerinden yeniden kontrol edildi. Çözülmüş 20 maddede yeni bir kapsam açılmadı. D4 ve S1 biçim gerekçesiyle, R3 ayrı bayt hatası ve F5 çağırıcısıyla taslakta karşılandı. I3 kısmen açık. Dosya eksikken kayıtlı özet kullanılabilir. Özet yokken dönüştürülmüş dosyadan özgün eşitlik çıkarılamaz.

- **4B.1** · İki silme önleminin yeterliliği, uç oranlarda yuvarlama ve GET depolama hatası yanıtı açık. F1–F5 çalıştırılmadı. Bağımsız doğrulama ve açık insan onayı olmadan uygulamaya geçilmez.
- **Sonraki yazma paketleri** · Eski özetsiz fotoğrafın tekrar yanıtı, yalnız beyan veya açıklama değişikliğinin eşitliğe etkisi ve migration sorumlusu açık. 4B.1 bu kararları dayatmıyor.

29 ham kimlik için 28 PROPOSE FIX, 1 CONTEST, 0 ESCALATE ve 0 DECLINE. Teknik karar beklemek, inceleyicinin erişemediği bir kanıt nedeniyle itiraz etmek anlamına gelmez.
