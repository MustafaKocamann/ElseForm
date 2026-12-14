# ElseForm · Security Implementation Plan

**15 Aralık 2026 · Faz 3B sonrası · Uygulama için açık onay bekleniyor.**

[Bağımsız incelemenin §1’inde](security-gap-analysis-review.md) doğrulanan üç uyumsuzluk kapsamdadır. İncelenen sürüm `ff56a8c` ile plan tabanı `ab4c4d9` arasında uygulama, test ve CI kodu değişmedi. Aşağıdaki testler uygulama sırasında çalıştırılacak. Hiçbir bulgu bu planla kapanmaz.

| Sıra | Görev ve kanıt sınırı | Bağımlılık |
| --- | --- | --- |
| 1 | **GA-01** · Reddedilen deneme notu gönderenin 422 yanıtında görüldü. T8, Yüksek. | Faz 4’ü ve günlük incelemesini beklemez. GA-02 için alan hatası biçimini belirler. |
| 2 | **GA-02** · Açık kartta üç ayrı 404 sonrası eski içerik kaldı. 409 ve 422 ayrılmadı. T3, etkiye bağlı Yüksek. Kanıt aynı oturumdaki bileşenle sınırlı. | Erişim kaybı GA-01’den bağımsız. 422 eşlemesi için önce GA-01 sözleşmesini doğrula. |
| İlk ilgili PR’dan önce | **GA-12** · Yalnız `main` için zorunlu sonuç kuralının eksikliği doğrulandı. Birleşmiş hatalı değişiklik veya açık içeren paket saptanmadı. | GA-01 ve GA-02 ile paralel hazırlanabilir. Ürün fazından bağımsız birleştirme koşulu. |

**Kapsam dışı.** GA-03’te servis günlüğü veya CI sızıntısı doğrulanmadı. GA-04–11, gerçek arşiv yarışı (4C), pilot doğrulamaları ve bildirim kanalı kararları [incelemedeki](security-gap-analysis-review.md) yerlerinde kalır. Yeni servis, bağımlılık, kalıcı taslak, veri modeli, migration veya ajan belleği gerekmez.

## Implementation Plan

### Onay ve doğrulama sırası

[AGENTS.md](../../AGENTS.md) uyarınca GA-01 (özel veri çıktısı) ve GA-02 (erişim ve izolasyon) ayrı **High** işlerdir. GA-12’de salt okuma **Low**, kimin hangi koşulda birleştirebildiğini değiştiren depo ayarı **High**. Bunlar değişiklik riskidir.

1. Her High görev için Elephant tasarımı → bağımsız Goldfish incelemesi → kanıta göre Resolve → güncel kapsama açık insan onayı → uygulama → test. Kritik inceleme bulgusu açıkken başlama. Onayı görev ID’si ve plan sürümüyle kaydet.
2. Bu aşama planla sınırlı. Kod, test ve ayar değişikliği bekler. Paylaşılan depo ayarı, push ve PR açma için ayrıca açık izin gerekir.
3. [Test politikasına](../TESTING.md) göre önce hatayı yeni testle göster. Mevcut testleri koru. Düzeltme sonrası aynı testi ve ilgili paket kontrollerini çalıştır. [Güvenlik politikası](../../SECURITY.md) uyarınca yalnız sentetik veri kullan. Her ID için commit, ortam, beklenen ve gözlenen sonuç, doğrulayan kişi ve eksik kanıtı mevcut inceleme kaydına işle. Hassas değerleri kaydetme.

### GA-01 · Reddedilen girdiyi 422 yanıtından çıkar

[Şema](../../backend/app/schemas.py) notu reddediyor. [Mevcut test](../../backend/tests/test_trials.py) yalnız durum koduna bakıyor. [SPEC §4](../SPEC.md) hata çıktısında deneyim metnini ve davet bağlantısını yasaklıyor. Davet örneği aynı hata yolunun regresyon kontrolüdür.

**Bileşenler ve uygulama sırası** · Yollar `backend/` altında. [Mevcut TestClient ve geçici PostgreSQL](../../backend/tests/conftest.py) için Docker gerekir.

1. Yeni `tests/test_validation_responses.py` içinde geçerli oturum, Origin ve CSRF ile `POST /api/cards/{card_id}/trials` çağrısında 501 karakterlik işaretli notun 422 gövdesine girdiğini, içerik yazdırmadan yeniden üret.
2. `app/schemas.py` içinde doğrulama yanıtını tanımla. Örnek gövde `{"detail":[{"field":"note","code":"too_long"}]}`. İki nesne düzeyinde de ek anahtar yasak. Liste boş olamaz. Yalnız tanınan tam alan konumlarını sabit değerlere çevir.
   - Deneme gövdesi için `note`, `outcome`, `request_id`, yol için `card_id`. Davet gövdesi için `token`, `name`.
   - `missing` → `required`, `string_too_short` → `too_short`, `string_too_long` → `too_long`, diğer nedenler → `invalid`. Fazladan anahtar, bozuk JSON veya tanınmayan konum için yalnız `request/invalid` döndür. Ham alan yolu, anahtar, değer, `input`, `msg`, `ctx` ve istisna metnini taşıma.
3. [app/main.py](../../backend/app/main.py) içinde `RequestValidationError` işleyicisini ekle. Yalnız `request.scope["endpoint"]` ile eşleşen `trials.create` ve `invites.accept` için bu modelden 422 JSON üret. Diğer uçları FastAPI’nin mevcut işleyicisine bırak. `private, no-store` ve yetki denetimlerini koru.
4. [app/routers/trials.py](../../backend/app/routers/trials.py) ve [app/routers/invites.py](../../backend/app/routers/invites.py) POST tanımlarında 422 modelini OpenAPI’ye bildir. Davette eksik ad için elle üretilen `HTTPException(422)` sabit metinli `detail` döndürmeye devam eder. Bu ikinci biçimi yalnız davet şemasında göster. İmleç hatası değişmez. Mevcut [istemci](../../frontend/lib/api.ts) ve [davet ekranı](../../frontend/components/auth/InviteGate.tsx) durum koduyla çalışmayı sürdürür.

**Güvenlik testleri ve kabul ölçütleri**

- 501 karakter, boş not, geçersiz sonuç veya UUID, fazladan işaretli anahtar ve bozuk JSON için HTTP 422 gelir. Her yanıt yalnız beklenen sabit alan ve kodları içerir. Serileştirilmiş gövdede ve çözümlenen JSON’da sentetik işaretler yoktur. Deneme sayısı değişmez.
- `POST /api/invites/accept` için geçerli sentetik belirteç ve geçersiz gövdeyle 422 al. Belirteç ve ad yansımaz, hesap veya oturum oluşmaz, davet tüketilmez. Aynı davet düzeltilince bir kez çalışır. Eksik adın elle üretilen 422’sini ayrıca doğrula.
- İki POST’un OpenAPI şemalarını gerçek yanıtlarla karşılaştır. 1 ve 500 karakterlik geçerli notlar kabul edilir. Mevcut 401/403/404/409/410 ve tekrar gönderim testleri geçer. Günlük ve CI çıktıları için bu sonuçtan hüküm çıkarma.

### GA-02 · Erişimi kaybedilen kartı açık ekrandan ve listelerden kaldır

[İstemci §2.2](../client/client_architecture_spec.md) ve [C3–C5](../design/PRODUCT_DESIGN_SPEC.md) kaynak içeriğini kullanıcının paylaşmadığı nottan ayırır. [Sunucu](../../backend/app/auth.py) yanlış Origin veya eksik CSRF için de 403 döndürüyor. Kararı işlemin türü belirler.

**Bileşenler ve uygulama sırası** · Yollar `frontend/` altında. Mevcut oturum başına [QueryClient](../../frontend/app/providers.tsx), React Hook Form ve GA-01 hata kodlarını kullan.

1. Yeni `tests/card-access.test.tsx` ile açık detayda kaydetme, daha fazla deneme yükleme ve deneme gönderme işlemlerinin her birine ayrı 404 döndür. Önce eski başlık ve deneme metninin kaldığını göster. 409 ve 422 için bugünkü belirsiz sonuç mesajını ayrı vakalarda yakala.
2. `lib/api.ts` içinde `ApiError.status` ve 401 için mevcut `expire()` yolunu koru. Deneme gönderimindeki 422’den yalnız GA-01’in izinli alan ve kodlarını al. Ham gövdeyi hataya ekleme.
3. `components/cards/BookmarkButton.tsx`, `components/cards/CardDetail.tsx`, `components/trials/TrialList.tsx` ve `components/trials/TrialForm.tsx` içinde aşağıdaki kararları uygula. Kaydetme sonucunu doğrulayan ikinci detay okumasını da kapsa.

| Sinyal | Beklenen davranış |
| --- | --- |
| Kart detayı veya geçmiş GET 403/404, kaydet/kaldır veya deneme yazması 404 | İlgili kartı hemen temizle. “İçerik artık erişilebilir değil” göster. Arşiv, sahiplik veya silinme nedeni çıkarma. Tek başına görsel hatası bu kararı tetiklemez. |
| Yazma 403 | İsteği tekrarlama. Kaydetmeyi geri al veya notu koruyup reddi bildir. Yalnız ilgili detay GET ile erişimi doğrula. 200’de kart kalır, 403/404’te temizlenir. Ağ hatasında doğrulanamadığını bildir. |
| Deneme 409 | Notu koru, aynı içeriği otomatik gönderme. Bir detay GET ile güncel durumu kontrol et. 200’de çakışmayı bildir, erişim reddinde temizle. Yeni UUID yalnız düzenlenmiş içerik veya yeni deneme içindir. |
| Deneme 422 | `note` ve `outcome` hatalarını yerel metinle ilgili kontrole bağla, ilk hataya odaklan. Diğer alanlarda veya okunamayan yanıtta genel form hatası göster. Girdiyi koru. |
| 401 veya oturum değişimi | Mevcut oturum temizliğini uygula. Eski not ve geç yanıt yeni hesaba geçmez. |
| Bağlantı koptu veya 5xx geldi | Erişim kaybı varsayma. Deneme formunu koru. Kullanıcı aynı gönderimi tekrarlarsa aynı `request_id` kullan. Kaydetmede mevcut detay kontrolünü koru. |

4. `lib/queries.ts` içinde aynı oturumun sorgu istemcisi üzerinde kart kimliğine göre ortak temizliği uygula. Önce kimliği erişilemez olarak işaretle. İlgili detay ve liste sorgularını iptal et. `["card", id]` ve `["bookmark", id]` verisini kaldır. Tüm `["cards", filtre]` ve `["saved"]` sayfalarından yalnız bu kartı çıkar. İmleçler, diğer kartlar ve filtreler korunur.
5. `components/cards/Feed.tsx` içindeki elle yenileme doğrudan önbelleğe yazıyor. Bu yol, normal sayfalama, `components/cards/SavedList.tsx` ve geç kalan kaydetme, geçmiş ve gönderim yanıtları işaretli kartı geri getiremez. Listeleri yazmadan önce süz. Kart işlemlerinde geç başarıyı ve sıradaki yazmayı yok say. İşaret oturuma özgü sorgu istemcisinde kalır, kalıcı depoya yazılmaz.
6. `components/cards/CardDetailDialog.tsx` içindeki seçili önizlemeyi başlık içermeyen kimlikle değiştir. Detay ve diyalogda fotoğrafı, yazarı, kaynak metni, eski denemeleri ve işlem düğmelerini kaldır. Form kapanmadan önce güncel notu detayın yerel durumunda tut. Erişim kaybında yalnız kullanıcının yazdığı metin seçilebilir ve salt okunur kalır. Yeniden gönderme kapalıdır. Çıkış uyarısını koru. Onaylı çıkışta veya oturum değişiminde not silinir.

**Güvenlik testleri ve kabul ölçütleri**

- Vitest ve React Testing Library ile tablonun her dalını sına. Üç 404’ün her birinde DOM, diyalog adı, detay, yerel geçmiş, iki liste ve kaydetme durumunda eski kart verisi kalmaz. Geç liste, yenileme, geçmiş veya yazma yanıtı kartı geri getirmez. Diğer kartlar kullanılabilir.
- Yazma 403 → okuma 200 ile 403 → 404 farklı sonuç verir. 409’da tek doğrulama GET’i ve sıfır otomatik POST tekrarı, 422’de alan ilişkisi ve odak, ağ kaybında aynı istek kimliği doğrulanır. Başarılı akışa ek GET gelmez.
- Yeni `e2e/card-access.spec.ts` içinde izole Playwright ortamında yalnız hedef isteğin yanıtını değiştir. Keşfet ve Kaydedilenler diyalogları ile doğrudan detayda temizliği, notu seçmeyi, çıkış uyarısını ve odak dönüşünü doğrula. İkinci sentetik hesaba geçildiğinde önceki not görünmez. Bu test gerçek arşiv yarışını kapsamaz.

### GA-12 · main dalında CI result kontrolünü zorunlu kıl

[TECH_STACK §4](../TECH_STACK.md) ve [birleştirme koşulları](../TESTING.md) eksik veya başarısız zorunlu işte birleşmeyi engellemeyi gerektiriyor. [İş akışı](../../.github/workflows/ci.yml) ve [sonuç denetimi](../../.github/ci.py) mevcut. Değişecek tek bileşen GitHub’daki `main` dal kuralıdır.

**Bağımlılıklar ve uygulama sırası**

1. İlk ilgili PR’dan önce depo sorumlusu etkin kuralları ve klasik dal korumasını salt okunur yeniden kontrol eder. Özel depoda özellik desteğini, yönetim yetkisini, son başarılı `CI result` adını ve kaynağını doğrular. Eşdeğer kural varsa ek kural oluşturmaz.
2. Eksikse yalnız ayrı açık onayla `main` için GitHub Actions kaynaklı `CI result` denetimini zorunlu kılar. Mevcut kuralları korur, yeni muafiyet tanımlamaz. Koşullu işleri tek tek zorunlu yapmaz. Yetki, özellik veya seçilebilir kontrol yoksa engeli kaydeder. Birleşmeyi bekletir ve kararı depo sahibine bırakır.
3. Etkin kuralı geri oku. İzinli PR’da GitHub’ın değerlendirdiği güncel SHA, kontrol kaynağı, koşu ve birleştirme durumunu eşleştir. Deneme amacıyla birleştirme yapma veya CI’ı bozma.

**Güvenlik testleri ve kabul ölçütleri**

- Depo kökünde `python -m unittest discover -s .github` ile [yerel karar testlerini](../../.github/test_ci.py) çalıştır. `changes`, `gitleaks` veya seçilen iş eksik, iptal edilmiş, atlanmış ya da başarısızsa doğrulama hata verir. Yalnız seçilmeyen işler atlanabilir.
- Uzakta eksik veya başarısız `CI result` nedeniyle birleşmenin engellendiğini ve başarılı sonuçta bu engelin kalktığını doğrula. Sonucu bekleyen ve başarısız durumları ayrı kaydet. Kural metni veya yerel test tek başına yeterli değildir. Gözlenemeyen durum varsa GA-12 açık kalır.
- Aynı sürümde her PR için Gitleaks’i ve yol seçimini kontrol et. GA-01’de backend, frontend ve integration, tek başına GA-02’de frontend ve integration beklenir. Seçili paket denetimlerini ve integration’da iki imajın HIGH/CRITICAL tarama sonuçlarını kaydet. Yalnız belgede bu üç iş seçilmez.

### Uygulama sonrası kontrol

[Proje komutları](../../README.md) ve [CI](../../.github/workflows/ci.yml) geçerlidir. GA-01 için `backend/` içinde Ruff, biçim, ty ve `uv run pytest` çalıştır. GA-01 ve GA-02 için `frontend/` içinde `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test`, `npm run build` ve izole Compose ortamında `npm run test:e2e` çalıştır. Her görevin kabul kanıtını ve açık kalan kontrolleri `docs/STATUS.md` içinde güncelle.
