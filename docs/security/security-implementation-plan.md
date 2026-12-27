# ElseForm · Security Implementation Plan

**15 Aralık 2026 · Faz 3B sonrası · Uygulama onaylandı.** [İlerleme ve doğrulama kayıtları](../STATUS.md)

[Bağımsız incelemenin §1’inde](security-gap-analysis-review.md) doğrulanan üç uyumsuzluk kapsamdadır. İncelenen `ff56a8c` ile planın ilk sürümü `8257fcd` arasında uygulama, test ve CI kodu değişmedi.

| Sıra | Görev ve kanıt sınırı | Bağımlılık |
| --- | --- | --- |
| 1 | **GA-01** · Reddedilen deneme notu gönderenin 422 yanıtında görüldü. T8, Yüksek. | Faz 4’ü ve günlük incelemesini beklemez. GA-02 için alan hatası biçimini belirler. |
| 2 | **GA-02** · Açık kartta üç ayrı 404 sonrası eski içerik kaldı. 409 ve 422 ayrılmadı. T3, etkiye bağlı Yüksek. Kanıt aynı oturumdaki bileşenle sınırlı. | Erişim kaybı GA-01’den bağımsız. 422 eşlemesi için önce GA-01 sözleşmesini doğrula. |
| İlk ilgili PR’dan önce | **GA-12** · Yalnız `main` için zorunlu sonuç kuralının eksikliği doğrulandı. Birleşmiş hatalı değişiklik veya açık içeren paket saptanmadı. | GA-01 ve GA-02 ile paralel hazırlanabilir. Ürün fazından bağımsız birleştirme koşulu. |

**Kapsam dışı.** GA-03’te servis günlüğü veya CI sızıntısı doğrulanmadı. GA-04–11, gerçek arşiv yarışı (4C), pilot doğrulamaları ve bildirim kanalı kararları [incelemedeki](security-gap-analysis-review.md) yerlerinde kalır. Yeni servis, bağımlılık, kalıcı taslak, veri modeli, migration veya ajan belleği gerekmez.

## Implementation Plan

### Onay ve doğrulama sırası

[AGENTS.md](../../AGENTS.md) uyarınca GA-01 (özel veri çıktısı) ve GA-02 (erişim ve izolasyon) ayrı **High** işlerdir. GA-12’de salt okuma **Low** (plan → kontrol → sonucu doğrulama). Birleştirme yetkisini etkileyen depo ayarı **High** olarak ele alınır. Bu sınıflar değişiklik riskini gösterir.

1. Her High görev için Elephant tasarımı → bağımsız Goldfish incelemesi → kanıta göre Resolve → güncel kapsama açık insan onayı → uygulama → test. Kritik inceleme bulgusu açıkken başlama. Onayı görev ID’si ve plan sürümüyle kaydet.
2. Paylaşılan depo ayarı, push ve PR açma için ayrıca açık izin gerekir. Yalnız GA-12 dal kuralı için ek izin verildi.
3. [Test politikasına](../TESTING.md) göre GA-01 ve GA-02’de önce hatayı yeni testle göster. Mevcut testleri koru. Düzeltme sonrası aynı testi ve ilgili paket kontrollerini çalıştır. [Güvenlik politikası](../../SECURITY.md) uyarınca yalnız sentetik veri kullan. Her ID için commit, ortam, beklenen ve gözlenen sonuç, doğrulayan kişi ve eksik kanıtı `docs/STATUS.md` içinde kaydet. Hassas değerleri kaydetme.

**EGM durumu · 15 Aralık 2026.** Elephant taslağı `8257fcd` üzerinden üç bağımsız Goldfish incelemesi tamamlandı. Resolve aşamasında GA-01 için karma hatalar ve davet koşulu, GA-02 için ayrı sorgu istemcileri, notun korunması ve 409 sonrası davranış, GA-12 için uzak kanıt türleri netleştirildi. Kullanıcı `ed7b40a` sürümünün uygulanmasını onayladı.

### GA-01 · Reddedilen girdiyi 422 yanıtından çıkar

**4B.3** · [Alan eşlemesi](../../backend/app/main.py) fotoğraflı POST için yalnız `card_id`, `outcome`, `note`, `request_id`, `photo`, `photo_alt` ve `photo_equivalent` adlarına izin verir. Fotoğraf GET yolunda yalnız `card_id` adlandırılır. Geçersiz deneme kimliği ve bilinmeyen alanlar `request` koduna düşer. [Negatif testler](../../backend/tests/test_validation_responses.py) gövde, dosya adı, dosya içeriği, oturum ve CSRF değerlerinin hata yanıtına veya günlüklere yansımadığını sınar.

4B.2 kart POST’u oturum, Origin ve CSRF denetiminden sonra gövdeyi okur. Görsel işleminden ve yarış temizliğinden sonra aktörü yeniden doğrular. 422 yalnız kart formu alanlarını, photo veya request adını ve izinli hata kodunu içerir. Yapısal hatalar request/invalid döner. Ham girdi, ayrıştırıcı ayrıntısı, dosya adı, depo yolu ve özet yanıta veya günlüğe girmez. Kanıt için [kart testleri](../../backend/tests/test_card_creation.py) ve [OpenAPI kontrolleri](../../backend/tests/test_validation_responses.py) kullanılır.

[Şema](../../backend/app/schemas.py) notu reddediyor. [Mevcut test](../../backend/tests/test_trials.py) yalnız durum koduna bakıyor. [SPEC §4](../SPEC.md) hata çıktısında deneyim metnini ve davet bağlantısını yasaklıyor. Davet örneği aynı hata yolunun regresyon kontrolüdür.

**Bileşenler ve uygulama sırası** · Yollar `backend/` altında. [Mevcut TestClient ve geçici PostgreSQL](../../backend/tests/conftest.py) için Docker gerekir.

1. Yeni `tests/test_validation_responses.py` içinde geçerli oturum, Origin ve CSRF ile `POST /api/cards/{card_id}/trials` çağrısında 501 karakterlik işaretli notun 422 gövdesine girdiğini, içerik yazdırmadan yeniden üret.
2. `app/schemas.py` içinde doğrulama yanıtını tanımla. Örnek gövde `{"detail":[{"field":"note","code":"too_long"}]}`. İki nesne düzeyinde de ek anahtar yasak. Liste boş olamaz. Yalnız tanınan tam alan konumlarını sabit değerlere çevir.
   - Deneme gövdesi için `note`, `outcome`, `request_id`, yol için `card_id`. Davet gövdesi için `token`, `name`.
   - `missing` → `required`, `string_too_short` → `too_short`, `string_too_long` → `too_long`, diğer nedenler → `invalid`. Her tanınmayan konumu, ek anahtarı veya bozuk JSON’u `request/invalid` olarak eşle. Tanınan alan hatalarını koru. Ham alan yolu, anahtar, değer, `input`, `msg`, `ctx` ve istisna metnini taşıma.
3. [app/main.py](../../backend/app/main.py) içinde [FastAPI doğrulama işleyicisini](https://fastapi.tiangolo.com/tutorial/handling-errors/#override-request-validation-exceptions) `RequestValidationError` için ekle. Yalnız `request.scope["endpoint"]` ile eşleşen `trials.create` ve `invites.accept` için bu modelden 422 JSON üret. Diğer uçları FastAPI’nin mevcut işleyicisine bırak. `private, no-store` ve yetki denetimlerini koru.
4. [app/routers/trials.py](../../backend/app/routers/trials.py) ve [app/routers/invites.py](../../backend/app/routers/invites.py) POST tanımlarında 422 modelini [OpenAPI’ye](https://fastapi.tiangolo.com/advanced/additional-responses/) bildir. Yeni hesap davetinde eksik veya NUL içeren ad için elle üretilen `HTTPException(422)` sabit metinli `detail` döndürmeye devam eder. Bu ikinci biçimi yalnız davet şemasında göster. İmleç hatası değişmez. Mevcut [istemci](../../frontend/lib/api.ts) ve [davet ekranı](../../frontend/components/auth/InviteGate.tsx) durum koduyla çalışmayı sürdürür.

**Güvenlik testleri ve kabul ölçütleri**

- 501 karakter, boş not, geçersiz sonuç veya UUID, fazladan işaretli anahtar ve bozuk JSON için HTTP 422 gelir. Her yanıt yalnız beklenen sabit alan ve kodları içerir. Serileştirilmiş gövdede ve çözümlenen JSON’da sentetik işaretler yoktur. Deneme sayısı değişmez.
- 501 karakterlik notla birlikte ek bir anahtar gönderildiğinde `{"detail":[{"field":"note","code":"too_long"},{"field":"request","code":"invalid"}]}` beklenir. Sıra önemsizdir.
- `POST /api/invites/accept` için `user_id` atanmamış geçerli sentetik davet, ad ve fazladan alanla 422 al. Belirteç ve ad yansımaz, hesap veya oturum oluşmaz, davet tüketilmez. Eksik, boş, yalnız boşluk veya NUL içeren adın elle üretilen 422’sini ayrıca doğrula. Mevcut hesaba bağlı davet adsız kabul edilebilmeli. Aynı davet geçerli gövdeyle bir kez çalışır.
- İki POST’un OpenAPI şemalarını gerçek yanıtlarla karşılaştır. 1 ve 500 karakterlik geçerli notlar kabul edilir. Mevcut 401/403/404/409/410 ve tekrar gönderim testleri geçer. Günlük ve CI çıktıları için bu sonuçtan hüküm çıkarma.

### GA-02 · Erişimi kaybedilen kartı açık ekrandan ve listelerden kaldır

[İstemci §2.2](../client/client_architecture_spec.md) ve [C3–C5](../design/PRODUCT_DESIGN_SPEC.md) kaynak içeriğini kullanıcının paylaşmadığı nottan ayırır. [Sunucu](../../backend/app/auth.py) yanlış Origin veya eksik CSRF için de 403 döndürüyor. Kararı işlemin türü belirler.

**Bileşenler ve uygulama sırası** · Yollar `frontend/` altında. [Keşfet](../../frontend/app/page.tsx), [Kaydedilenler](../../frontend/app/saved/page.tsx) ve [doğrudan detay](../../frontend/app/cards/%5Bid%5D/page.tsx) ayrı [QueryClient](../../frontend/app/providers.tsx) örnekleri oluşturur. Her ekran erişim kaybını öğrendiğinde kendi verisini temizler. Yeni sayfa açılışında [sunucu sorgusu](../../frontend/lib/session.ts) erişimi yeniden denetler. Rotalar arası ortak depo veya anlık yayın ekleme.

1. Yeni `tests/card-access.test.tsx` ile açık detayda kaydetme, daha fazla deneme yükleme ve deneme gönderme işlemlerinin her birine ayrı 404 döndür. Önce eski başlık ve deneme metninin kaldığını göster. 409 ve 422 için bugünkü belirsiz sonuç mesajını ayrı vakalarda yakala.
2. `lib/api.ts` içinde `ApiError.status` ve 401 için mevcut `expire()` yolunu koru. Deneme gönderimindeki 422’den yalnız GA-01’in izinli alan ve kodlarını al. Ham gövdeyi hataya ekleme.
3. `components/cards/BookmarkButton.tsx`, `components/cards/CardDetail.tsx`, `components/trials/TrialList.tsx` ve `components/trials/TrialForm.tsx` içinde aşağıdaki kararları uygula. Kaydetme sonucunu doğrulayan ikinci detay okumasını da kapsa.

| Sinyal | Beklenen davranış |
| --- | --- |
| Kart detayı veya geçmiş GET 403/404, kaydet/kaldır veya deneme yazması 404 | İlgili kartı hemen temizle. “İçerik artık erişilebilir değil” göster. Arşiv, sahiplik veya silinme nedeni çıkarma. Tek başına görsel hatası bu kararı tetiklemez. |
| Yazma 403 | İsteği tekrarlama. Kaydetmeyi geri al veya notu koruyup reddi bildir. Yalnız ilgili detay GET ile erişimi doğrula. 200’de kart kalır, 403/404’te temizlenir. Ağ hatasında doğrulanamadığını bildir. |
| Deneme 409 | Çakışmayı bildir, notu koru. Bir detay GET ile durumu kontrol et. 200’de güncel detayı göster, 403/404’te temizle. Ağ hatası veya 5xx durumunda çakışma mesajına “Kartın güncel durumu doğrulanamadı” ekle. Aynı gönderimi elle veya otomatik tekrarlama. Sonuç veya kırpılmış not değişince yeni UUID ile gönderime izin ver. |
| Deneme 422 | `note` ve `outcome` hatalarını yerel metinle ilgili kontrole bağla, ilk hataya odaklan. Diğer alanlarda veya okunamayan yanıtta genel form hatası göster. Girdiyi koru. |
| 401 veya oturum değişimi | Mevcut oturum temizliğini uygula. Eski not ve geç yanıt yeni hesaba geçmez. |
| Bağlantı koptu veya 5xx geldi | Erişim kaybı varsayma. Deneme formunu koru. Kullanıcı aynı gönderimi tekrarlarsa aynı `request_id` kullan. Kaydetmede mevcut detay kontrolünü koru. |

4. `lib/queries.ts` içinde açık ekranın sorgu istemcisinde kart kimliğine göre ortak temizliği uygula. Önce `["unavailable", id]` değerini `true` yap. Detay ve diyalog bu işareti izleyip eski içeriği göstermeyi ve yeniden sorgulamayı durdursun. İlgili detay ve liste sorgularını iptal et. `["card", id]` ve `["bookmark", id]` verisini kaldır. Tüm `["cards", filtre]` ve `["saved"]` sayfalarından yalnız bu kartı çıkar. İmleçler, diğer kartlar ve filtreler korunur.
5. `components/cards/Feed.tsx` içindeki elle yenileme doğrudan önbelleğe yazıyor. Bu yol, normal sayfalama, `components/cards/SavedList.tsx` ve geç kalan kaydetme, geçmiş ve gönderim yanıtları işaretli kartı geri getiremez. Listeleri yazmadan önce süz. Kart işlemlerinde geç başarıyı ve sıradaki yazmayı yok say. İşareti yalnız bu istemci temizlenene kadar bellekte tut (`gcTime: Infinity`).
6. `components/cards/CardDetailDialog.tsx` içinde seçimi kimlikle tut. Erişim kaybında diyalog başlığını genel mesajla değiştir. Çıkış iptalinde `history.forward()` dönüşünü aynı açık kimlikle eşleştir. Listeden çıkarılan kartı `cards.find` ile yeniden seçmeye çalışma. Normal kayıttan çıkarma sırasında açık detay ve yeniden kaydetme davranışını koru.
7. `CardDetail` içinde yazılan notu kart kimliğine bağlı yerel durumda güncel tut. `TrialForm` kaldırılınca diyalog çıkış koruması ve `beforeunload` uyarısı salt okunur not boyunca devam etsin. Doğrudan detayda `app/cards/[id]/page.tsx` içindeki “Keşfe dön” bağlantısını korumalı detayda `CardDetail` içine taşı, ilk erişim reddinde mevcut bağlantıyı koru. Onaylanan çıkışta veya oturum bittiğinde notu sil. Oturum temizliğini uyarıyla engelleme.

**Güvenlik testleri ve kabul ölçütleri**

- Vitest ve React Testing Library ile tabloyu sına. Üç 404’ün her birinde başlık, fotoğraf, yazar, kaynak metni, geçmiş ve işlem düğmeleri DOM’dan ve diyalog adından kalkar. Yalnız kullanıcının açık notu seçilebilir ve salt okunur kalır. Yeniden gönderim yapılamaz. Her listeyi kendi istemcisinde sına. Detay, kayıt ve ilgili tüm liste sayfalarında eski kart kalmaz. Geç liste, elle yenileme, geçmiş veya yazma yanıtı kartı geri getirmez. Diğer kartlar kullanılabilir.
- Yazma 403 → okuma 200 ile 403 → 404 farklı sonuç verir. 409’da tek doğrulama GET’i bekle. Bu GET başarısız olsa da değişmemiş içerik için ikinci POST yapılamaz. Düzenlenmiş gönderimin UUID’si değişir. 422’de alan ilişkisi ve odak, ilk POST yanıtı kaybolduğunda aynı istek kimliği doğrulanır. Başarılı akışa ek GET gelmez.
- Yeni `e2e/card-access.spec.ts` içinde izole Playwright ortamında detay açıldıktan sonra yalnız tarayıcıdaki hedef yazmanın veya geçmiş GET’inin yanıtını değiştir. Keşfet ve Kaydedilenler diyaloglarında geri veya kapat ile uyarıyı sına. İptalde not kalır. Onayda silinir ve odak sıradaki kart başlığına, yoksa liste başlığına döner.
- Doğrudan detayda not seçilebilir kalır. “Keşfe dön” ve sayfadan ayrılma denemesinde uyarıyı iptal edip notu doğrula, sonra onaylayıp silindiğini doğrula. Ayrı bir senaryoda not açıkken ikinci sekmede [davet ekranıyla](../../frontend/components/auth/InviteGate.tsx) başka bir sentetik hesaba geç. İlk sekme `/invite` sayfasına döner ve önceki not görünmez. Bu test gerçek arşiv yarışını kapsamaz.

### GA-12 · main dalında CI result kontrolünü zorunlu kıl

[TECH_STACK §4](../TECH_STACK.md) ve [birleştirme koşulları](../TESTING.md) eksik veya başarısız zorunlu işte birleşmeyi engellemeyi gerektiriyor. [İş akışı](../../.github/workflows/ci.yml) ve [sonuç denetimi](../../.github/ci.py) mevcut. Değişecek tek bileşen GitHub’daki `main` dal kuralıdır.

**Bağımlılıklar ve uygulama sırası**

1. İlk ilgili PR’dan önce depo sorumlusu etkin kuralları ve klasik dal korumasını salt okunur yeniden kontrol eder. Özel depoda [dal koruma desteğini ve yetkileri](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), GitHub Actions kaynaklı `CI result` adını ve [son yedi günde başarılı bir koşuyu](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks) doğrular. Eşdeğer kural varsa ek kural oluşturmaz.
2. Eksikse yalnız ayrı açık onayla `main` için GitHub Actions kaynaklı `CI result` denetimini zorunlu kılar. Mevcut kuralları korur, yeni muafiyet tanımlamaz. Koşullu işleri tek tek zorunlu yapmaz. Yetki, özellik veya seçilebilir kontrol yoksa engeli kaydeder. Birleşmeyi bekletir ve kararı depo sahibine bırakır.
3. Etkin kuralı geri oku. İzinli PR’da GitHub’ın değerlendirdiği güncel SHA, kontrol kaynağı, koşu ve birleştirme durumunu eşleştir. Deneme amacıyla birleştirme yapma veya CI’ı bozma.

**Güvenlik testleri ve kabul ölçütleri**

- Depo kökünde `python -m unittest discover -s .github` ile [yerel karar testlerini](../../.github/test_ci.py) çalıştır. `changes`, `gitleaks` veya seçilen iş eksik, iptal edilmiş, atlanmış ya da başarısızsa doğrulama hata verir. Yalnız seçilmeyen işler atlanabilir.
- GitHub’da her gözlemi kendi PR sürümüyle kaydet. Kontrol hiç raporlanmadığında **eksik**, oluşturulup tamamlanmadığında **bekliyor**, hata verdiğinde **başarısız** olarak ayır. Üçünde de birleşme bu kontrol nedeniyle engellenmeli. Başarılı sonuç yalnız bu engeli kaldırmalı. Yerel test veya kural metni tek başına yeterli değildir. Gözlenemeyen durum varsa GA-12 açık kalır.
- Aynı sürümde her PR için Gitleaks’i ve yol seçimini kontrol et. GA-01’de backend, frontend ve integration, tek başına GA-02’de frontend ve integration beklenir. Seçili paket denetimlerini ve integration’da iki imajın HIGH/CRITICAL tarama sonuçlarını kaydet. Yalnız belgede bu üç iş seçilmez.

### Uygulama sonrası kontrol

[Proje komutları](../../README.md) ve [CI](../../.github/workflows/ci.yml) geçerlidir. GA-01 için `backend/` içinde Ruff, biçim, ty ve `uv run pytest` çalıştır. GA-01 ve GA-02 için `frontend/` içinde `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test`, `npm run build` ve izole Compose ortamında `npm run test:e2e` çalıştır. Her görevin kabul kanıtını ve açık kalan kontrolleri `docs/STATUS.md` içinde güncelle.
