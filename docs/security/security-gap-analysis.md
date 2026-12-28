# ElseForm · Güvenlik fark analizi

**15 Aralık 2026 · Faz 3A–3B · Yerel inceleme**

Kod ve test tabanı `9e49b63`. [SECURITY.md](../../SECURITY.md) için inceleme başında hazırlanmış Git sürümü (`adf8bfa` dosya nesnesi) esas alındı. [Tehdit modeli](threat-model.md) ve [geliştirme planı](../PLAN.md) faz ayrımını belirler. Özel inceleme kaydıdır. Paylaşımda politikanın bildirim kuralları geçerlidir.

**Önce GA-01’i kapatın.** Reddedilen sentetik deneme notu API hata gövdesine girdi. Gözlem aynı isteğin yanıtıyla sınırlı. Başka hesaba aktarım veya günlük kaydı doğrulanmadı. Gerçek katılımcı verisi kullanılmadı. GA-02’de istemcinin erişim kaybını işlemesinde statik bir fark var. Diğer kayıtlar test kapsamını, ortam kanıtını veya açık kararları gösteriyor.

## Öncelik ve kanıt

| Sıra | Hedef | Ayrı işler |
| --- | --- | --- |
| 1 | Mevcut PoC | GA-01 hata gövdesi, GA-02 erişim kaybı, GA-03 günlük ve CI çıktıları |
| 2 | Faz 4A | GA-04 oturum, GA-05 davet, GA-06 hesap değişimi |
| 3 | Faz 4B–4C | GA-07 nesne erişimi, GA-08 metin doğrulama, GA-09 eşzamanlı yazma |
| 4 | Faz 5 öncesi ve pilot | GA-10 işletim yetkileri, GA-11 kapasite |
| Sürekli | İlgili PR ve pilot sürümü | GA-12 bağımlılıklar ve zorunlu kontroller |

**Severity** [politikadaki](../../SECURITY.md) olası etkiyi gösterir. Kanıt eksikliğinin kendisi ihlal sayılmaz. Olasılık ölçülmedi. **Threat Reference** içindeki T1–T8, [mevcut kontroller tablosunun](threat-model.md) yukarıdan aşağı satır numaralarıdır. Modelde ayrı senaryosu olmayan konular ayrıca belirtilmiştir.

**Yürütme sınırı.** Her ID ayrı bir görev önerisidir. [AGENTS.md](../../AGENTS.md) uyarınca High işler `egm` ile Elephant → bağımsız Goldfish → Resolve → güncel plana açık insan onayı → uygulama → test sırasını izler. Kritik bulgu açıkken uygulamaya geçilmez. Medium işler plan → `egm-lite` → uygulama → test, Low işler plan → uygulama → test akışını izler. Önerilen risk, düzeltmenin kapsamına aittir. Mimari, veri modeli, kimlik doğrulama, yetkilendirme, veri izolasyonu veya ajan belleğine dokunan işler daima High’dır. Bu rapor hiçbir düzeltmeyi onaylamaz.

### Çalışma zamanı kanıtı

14–15 Aralık 2026, yerel Windows ortamı, Codex. Testler sentetik verilerle yürütüldü. Statik kanıtlar aşağıdaki kayıtlarda dosya ve satırlarla gösterildi.

| Kontrol | Beklenen ve gözlenen | Kanıtın sınırı |
| --- | --- | --- |
| Backend · Python 3.13.7, FastAPI 0.168.0, pytest | [Geçici PostgreSQL 17](../../backend/tests/conftest.py#L14) üzerinde 9/9 geçti. GA-01 için mevcut test ayrıca gözlendi. | Ek gözlem test sayısına dahil edilmedi. Durum kodu kontrolü gövdeyi doğrulamıyor. |
| İstemci · Node 24.14.0, Vitest | `npm run test` ile 28/28 geçti. | Sahte yanıtlar gerçek servis ve tarayıcı davranışını kapsamaz. |
| Chromium · [davet](../../frontend/e2e/invite.spec.ts) ve [oturum](../../frontend/e2e/session.spec.ts) | Mevcut [E2E ortamında](../../compose.e2e.yaml) seçilen 4/4 geçti. Geçici DB, salt okunur test bağlantısı ve yerel web portu doğrulandı. | İmajlar yeniden derlenmedi. Çalışan imajların commit ile birebir eşliği, pilot ağı ve HTTPS doğrulanmadı. |
| CI seçimi ve paketler | [5/5 birim testi](../../.github/test_ci.py) geçti. `uv lock --check --offline` başarılı. `uv audit --locked` 44 pakette, `npm audit` web paketlerinde bilinen açık bildirmedi. | Bu koşuya ait sonuç. GitHub Actions, Gitleaks, Trivy ve birleştirme kuralı doğrulanmadı. |

## Mevcut PoC

### GA-01 · Error Handling / Data Protection

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-01 |
| Requirement | [SPEC §4 · Tanılama](../SPEC.md#L107), SECURITY.md · hata çıktıları |
| Threat Reference | T8 · hata yanıtı |
| Current State | Oturumlu üyenin geçersiz denemesinde API 422 verdi. Aynı üyeye dönen hata gövdesinde gönderilen not bulundu. |
| Expected State | Alan ve hata nedeni anlaşılabilir olmalı. Reddedilen metin yanıta girmemeli. |
| Evidence | [Şema](../../backend/app/schemas.py#L56), [uygulama kurulumu](../../backend/app/main.py#L20). FastAPI’nin kurulu varsayılan işleyicisi doğrulama hatalarını serileştiriyor. [Mevcut 501 karakter testi](../../backend/tests/test_trials.py#L38) yalnız kodu denetliyor. Ek koşuda TestClient yanıtında sentetik metnin varlığı doğru/yanlış olarak ölçüldü. Beklenen hayır, gözlenen evet. |
| Status | **Doğrulandı · çalışma zamanı**. Yalnız bu yanıt için. |
| Severity | Yüksek · özel metin |
| Recommendation | **High** · Güvenli alan adları ve hata kodlarıyla sınırlı doğrulama yanıtını tasarla. İstemci ve OpenAPI uyumunu birlikte kontrol et. |
| Acceptance Criteria | Mevcut örnek önce regresyonu göstermeli. Düzeltme sonrası 422 ve alan bilgisi korunmalı, sentetik not ve davet değerleri hata gövdesinde bulunmamalı. Geçersiz istek kayıt üretmemeli. |
| Target Phase | Şimdi · Faz 4 çalışmalarından önce öncelikli |

### GA-02 · Authorization / Error Handling

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-02 |
| Requirement | [İstemci §2.2](../client/client_architecture_spec.md#L106), [ürün tasarımı C5](../design/PRODUCT_DESIGN_SPEC.md#L150), [SPEC §4](../SPEC.md#L104) |
| Threat Reference | T3 · nesne erişimi, T4 · eski yanıt |
| Current State | İlk detay yüklemesinde erişilememe durumu var. Açık kartta kaydetme reddedilirse düğme eski değere dönüyor. Deneme formu tüm retleri belirsiz sonuç gibi gösteriyor. Bu dallarda erişimi kaybedilen kartı listeden ve detaydan kaldıran adım görülmedi. |
| Expected State | Erişim kaybı öğrenildiğinde eski içerik kaldırılmalı. Aynı oturumdaki gönderilmemiş not korunmalı. Ağ kesintisi, erişim kaybı, çakışma ve alan hatası ayrılmalı. |
| Evidence | [API](../../frontend/lib/api.ts#L42), [detay](../../frontend/components/cards/CardDetail.tsx#L24), [kaydetme](../../frontend/components/cards/BookmarkButton.tsx#L41), [form](../../frontend/components/trials/TrialForm.tsx#L82). [API testi](../../backend/tests/test_trials.py#L58) arşiv sonrası 404’ü, [form testi](../../frontend/tests/trial-form.test.tsx#L85) ağ kaybını kapsıyor. İkisini bağlayan ekran testi görülmedi. |
| Status | **Statik uyumsuzluk** · tarayıcıda bu ret akışı doğrulanmadı. Sunucuda yetki aşımı gözlenmedi. |
| Severity | Yüksek · önceden erişimi olan üyenin ekranında kalabilecek içerik |
| Recommendation | **High** · Kart erişimi kaybedildiğinde etkilenen görünüm ve sorguları birlikte temizle. 403’ün yazma doğrulamasından da gelebileceğini hesaba kat. |
| Acceptance Criteria | Açık kartta erişim reddi sonrası detay, fotoğraf ve iki listedeki eski veri kaybolmalı. Geç yanıt bunları geri getirmemeli. Aynı oturumda not kalmalı, hesap değişiminde temizlenmeli. 409’da durum kontrol edilmeli, 422 ilgili alanda görünmeli. |
| Target Phase | Mevcut istemci · Faz 4C arşiv akışıyla yeniden sına |

### GA-03 · Security Testing / Data Protection

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-03 |
| Requirement | [SPEC §4](../SPEC.md#L107), SECURITY.md · tanılama ve E2E istisnası |
| Threat Reference | T8 · servis günlükleri ve test çıktıları |
| Current State | SQL parametreleri gizleniyor. Sağlık hatasının gövdesi genel. E2E daveti test sürecine standart çıktıdan aktarılıyor. Bu kontroller kalıcı iş günlüklerinin içeriğini ölçmüyor. |
| Expected State | Doğrulama ve servis hatalarında hassas verinin her çıktı kanalından ayrı dışlandığı gösterilmeli. |
| Evidence | [Veritabanı](../../backend/app/database.py#L6), [sağlık testi](../../backend/tests/test_health.py#L14), [test üreticisi](../../backend/tests/seed.py#L81), [tarayıcı yardımcısı](../../frontend/e2e/accounts.ts#L4), [CI](../../.github/workflows/ci.yml#L120). 503 gövdesi testi geçti. Günlük ve artefakt içerik denetimi görülmedi. |
| Status | **Doğrulanmadı** · GA-01 yalnız yanıt kanıtıdır. |
| Severity | Yüksek · çıktı erişimi olan kişilere hesap veya içerik verisi ulaşması |
| Recommendation | **Medium** · Sentetik hata testlerinde API, web ve CI çıktılarını ayrı denetle. Kimlik veya veri izolasyonu değişikliği gerekirse High görev aç. |
| Acceptance Criteria | Test işaretleri yanıt, günlük, hata raporu ve artefaktlarda bulunmamalı. Test daveti yalnız geçici sürece ulaşmalı. Her kanal için yalnız sonuç kaydedilmeli. Görsel kontrolü yüklemeyle genişletilmeli. |
| Target Phase | Şimdi · Faz 4B’de görsellerle tekrarla |

## Faz 4 ile tamamlanacak doğrulamalar

### GA-04 · Session Management

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-04 |
| Requirement | [TECH_STACK · Oturum ve erişim](../TECH_STACK.md#L48), [SPEC §4](../SPEC.md#L102), SECURITY.md · oturumlu yazma |
| Threat Reference | T2 · hesap adına işlem |
| Current State | Sunucu süreyi ve oturuma bağlı CSRF değerini denetliyor. Davet kabulü sunulan eski oturumu siler. Testte yeni kabul öncesi çerez silindiği için önceki oturumun geçersizleşmesi ölçülmüyor. |
| Expected State | Süresi dolan veya değiştirilen oturumla işlem yapılamamalı. Reddedilen yazma veri değiştirmemeli. |
| Evidence | [Kimlik bağımlılığı](../../backend/app/auth.py#L37), [çerez ve yenileme](../../backend/app/routers/invites.py#L34). [Davet](../../backend/tests/test_auth.py#L14) çerez niteliklerini, [kaydetme](../../backend/tests/test_bookmarks.py#L13) iki 403 durumunu, [kart testi](../../backend/tests/test_cards.py#L62) GET’te uyuşmayan başlığı, [Vitest](../../frontend/tests/api.test.ts#L27) sahte 401’i doğruladı. |
| Status | **Kısmi kanıt** · gerçek süre sonu, eski çerezle tekrar ve pilot yapılandırması doğrulanmadı. |
| Severity | Yüksek · oturum sahibi |
| Recommendation | **High** · Ret ve oturum değiştirme testlerini tamamla. Pilot süresini ve kayıp cihaz iptal kapsamını karara bağla. |
| Acceptance Criteria | Geçersiz, süresi dolmuş veya değiştirilmiş çerez 401 vermeli. Kaydetme, kaldırma ve denemede yanlış Origin veya eksik CSRF 403, uyuşmayan CSRF 401 vermeli. Her ret sonrası veritabanı değişmemeli. Pilotta gerçek HTTPS, Origin, Secure ve iptal kararı sınanmalı. |
| Target Phase | Faz 4A · pilot ortamı Faz 5 |

### GA-05 · Authentication

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-05 |
| Requirement | [SPEC R7 ve §4](../SPEC.md#L102), [veri §2](../data/architecture_spec.md#L38), [K1](../design/PRODUCT_DESIGN_SPEC.md#L181) |
| Threat Reference | T1 · davetin tüketimi ve alıcı eşleşmesi |
| Current State | Özetle arama, satır kilidi, hesap bağlama ve tüketim aynı işlemde. Testler sırayla tekrar kullanım, süre, Origin, önizleme, adres temizliği ve aynı hesaba dönüşü kapsıyor. |
| Expected State | Eşzamanlı kabuller de tek sonuç üretmeli. Bağlı davetin doğru kişiye verilmesi işletim sürecinde doğrulanmalı. |
| Evidence | [Kabul](../../backend/app/routers/invites.py#L14), [model](../../backend/app/models.py#L21), [tarayıcı](../../frontend/components/auth/InviteGate.tsx#L12). [pytest](../../backend/tests/test_auth.py#L4) ve [Chromium](../../frontend/e2e/invite.spec.ts#L4) geçti. [Sentetik davet](../../backend/tests/seed.py#L13) alıcı doğrulamasını sınamıyor. |
| Status | **Kısmi kanıt** · yarış doğrulanmadı. Gerçek teslim Faz 4A işi. |
| Severity | Yüksek · davete bağlı hesap |
| Recommendation | **High** · Paralel kabulü ve yetkili teslimi ayrı senaryolarda sına. |
| Acceptance Criteria | Aynı davette bir başarı ve diğer kabulde 410 olmalı. Tek hesap bağlantısı ve tek yeni oturum oluşmalı. Önizleme tüketmemeli, ağ isteklerinin URL’lerinde belirteç olmamalı. Sentetik alıcı eşleşmeden bağlı davet teslim edilmemeli. |
| Target Phase | Faz 4A · ilk gerçek davetten önce |

### GA-06 · Data Protection / Session Management

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-06 |
| Requirement | [İstemci §2.1](../client/client_architecture_spec.md#L99), [K5](../design/PRODUCT_DESIGN_SPEC.md#L185), SECURITY.md · hesap değişimi |
| Threat Reference | T4 · eski sayfa ve geç yanıt |
| Current State | API önbelleği sınırlandırıyor. İlk HTML oturuma göre hazırlanıyor. İstemci oturum değişiminde bekleyen istekleri ve sorguları temizliyor. |
| Expected State | Aynı cihazda ikinci hesap geri dönüş, yeniden yükleme ve gecikmiş yanıtta ilk hesabın özel durumunu görmemeli. |
| Evidence | [API](../../backend/app/main.py#L27), [ilk veri](../../frontend/lib/session.ts#L9), [istemci](../../frontend/app/providers.tsx#L22). [Vitest](../../frontend/tests/session.test.tsx#L48) iptal sonrası yanıtı, [Chromium](../../frontend/e2e/session.spec.ts#L86) iki sekmeyi ve [ilk HTML testi](../../frontend/e2e/session.spec.ts#L12) no-store değerini doğruladı. |
| Status | **Kısmi kanıt** · gerçek geçmiş önbelleği, gecikmeli hesap geçişi ve pilot ara katmanları doğrulanmadı. |
| Severity | Yüksek · aynı tarayıcıyı paylaşan hesaplar |
| Recommendation | **High** · İki hesaplı testi geç yanıt ve geçmişten dönüşle genişlet. Pilot ağında önbellek ayrımını tekrarla. |
| Acceptance Criteria | Geri/ileri ve yenilemede önceki özel liste, kişisel işaretler veya önceki oturumun CSRF değeri ikinci hesaba taşınmamalı. Kişisel HTML, JSON ve fotoğraf ortak önbellekten sunulmamalı. Geçmiş önbelleği kullanılmadıysa bu dal geçti sayılmamalı. |
| Target Phase | Faz 4A · taslak için 4B, pilot ağı için 5 |

### GA-07 · Authorization / Security Testing

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-07 |
| Requirement | [SPEC R6, §2.1 ve §6](../SPEC.md#L38), [TESTING · API ve yetki](../TESTING.md), SECURITY.md · yetkisiz okuma |
| Threat Reference | T3 · nesne, fotoğraf ve özel liste |
| Current State | Yayın ve sahiplik süzülüyor. Fotoğraf yolu çözümlenip dizin, uzantı ve dosya denetiminden geçiyor. Mevcut test ikinci hesabın boş listesini görüyor, bu hesapla kaldırma sonrası ilk hesabın kaydını kontrol etmiyor. |
| Expected State | Her erişim yolunda nesne ve hesap sınırı korunmalı. Bir üyenin işlemi diğerinin özel listesini etkilememeli. |
| Evidence | [Kart sorguları](../../backend/app/services/cards.py#L49), [detay ve fotoğraf](../../backend/app/routers/cards.py#L26), [kaldırma](../../backend/app/services/bookmarks.py#L18). [Kart testi](../../backend/tests/test_cards.py#L48) bekleyen kartın üç alt yolunu, [kayıt testi](../../backend/tests/test_bookmarks.py#L27) hesap ayrımını kapsıyor. |
| Status | **Kısmi kanıt** · yayın dışı durumların tamamı, geçersiz fotoğraf anahtarları ve hesaplar arası yazma etkisi doğrulanmadı. 27 Aralık 2026’da 4C, beş durumu beş kişi rolüyle detay, geçmiş ve iki fotoğraf yolunda [sınadı](../../backend/tests/test_cards.py). Kapatma rotasından sonra [aynı adresler](../../backend/tests/test_archive.py) 404 veriyor. |
| Severity | Yüksek · katılımcılar ve içerik sahipleri |
| Recommendation | **High** · Mevcut uçlar için oturumsuz, A ve B hesaplı parametrik erişim testleri ekle. |
| Acceptance Criteria | Oturumsuz korumalı istekler 401 dönmeli. Mevcut modelde yayın dışı kart listelerden çıkmalı, sıradan üyeye detay, geçmiş ve fotoğraf 404 vermeli. İzinli dizin veya dosya koşulunu sağlamayan fotoğraf sunulmamalı. B’nin ekleme/kaldırması A’nın kaydını ve kişisel işaretlerini değiştirmemeli. |
| Target Phase | Faz 4B öncesi · Faz 4C’de onaylanan arşiv kurallarıyla genişlet |

### GA-08 · Input Validation

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-08 |
| Requirement | [SPEC R2, §2.2](../SPEC.md#L62), SECURITY.md · güvenilmeyen üye içeriği |
| Threat Reference | T5 · üye metni, T3 · kategori ve imleç |
| Current State | API ve form kırpılmış notu ve sonuç kümesini sınırlandırıyor. Liste, yazar ve notu JSX metni olarak gösteriyor. |
| Expected State | API geçersiz işlem kimliğini reddetmeli. Geçerli metin görünümü değiştirip yeni HTML öğeleri oluşturmamalı. |
| Evidence | [Şema](../../backend/app/schemas.py#L56), [imleç](../../backend/app/services/cards.py#L12), [liste](../../frontend/components/trials/TrialList.tsx#L76). [Hypothesis ve API](../../backend/tests/test_trials.py#L13), [kategori ve imleç](../../backend/tests/test_cards.py#L29), [form sınırı](../../frontend/tests/trial-form.test.tsx#L51) geçti. Geçersiz UUID ve işaretlemenin tarayıcıdaki sonucu için doğrudan test görülmedi. |
| Status | **Test kapsamı eksik** · betik çalışması veya geçersiz kayıt gözlenmedi. |
| Severity | Yüksek · yayındaki içeriği gören üyeler |
| Recommendation | **Medium** · Mevcut API ve bileşen testlerine açık sınır örnekleri ve zararsız işaretleme içeren sentetik metin ekle. |
| Acceptance Criteria | Kırpma sonrası 1 ve 500 kabul, 0 ve 501 ret. Geçersiz UUID, sonuç, kategori, imleç ve fazladan sahiplik alanı 422 vermeli. Ret kayıt üretmemeli. Ad ve not metin olarak görünmeli, DOM’a ek öğe girmemeli. |
| Target Phase | Faz 4B · yeni metin alanları açılmadan |

### GA-09 · Data Integrity

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-09 |
| Requirement | [SPEC R1, R3, §4](../SPEC.md#L103), [veri §2](../data/architecture_spec.md#L51), [K4](../design/PRODUCT_DESIGN_SPEC.md#L184) |
| Threat Reference | T6 · tekrar ve eşzamanlı yazma |
| Current State | Tekillik ve işlem içi yayın denetimi var. Üç paralel deneme aynı kaydı döndürdü. Kaydetme tekrarı ve arşiv sonrası ret testleri sıralı. |
| Expected State | Eşzamanlı kaydetmeler de tek satır üretmeli. Yayın değişikliğiyle çakışan işlemlerde tamamlanma sırası korunmalı. |
| Evidence | [Yayın kilidi](../../backend/app/services/cards.py#L27), [deneme](../../backend/app/services/trials.py#L11), [kaydetme](../../backend/app/services/bookmarks.py#L9), [migration](../../backend/migrations/versions/0001_core.py#L121). [Tekillik](../../backend/tests/test_migrations.py#L17), [deneme ve 409](../../backend/tests/test_trials.py#L48), [kaydetme](../../backend/tests/test_bookmarks.py#L20) ve [kayıp yanıt](../../frontend/e2e/session.spec.ts#L37) geçti. |
| Status | **4C’de doğrulandı** · 27 Aralık 2026, yerel PostgreSQL 17. [Paralel kaydetme](../../backend/tests/test_archive.py) tek ilişki bıraktı. Arşiv ile kaydetme ve deneme iki bağlantıyla her iki sırada sınandı. Yukarıdaki durum ve kanıt satırları ilk incelemeye aittir. |
| Severity | Orta · kayıt bütünlüğü |
| Recommendation | **High** · PostgreSQL’de iki bağımsız işlemle yarış testleri ekle. Arşiv yazımını veri modeli incelemesine dahil et. |
| Acceptance Criteria | Paralel kaydetmede tek ilişki kalmalı. Aynı hesap ve UUID ile değişen içerik 409 vermeli, yeni UUID ayrı deneme oluşturmalı. Arşiv önce tamamlanırsa yeni ilişki veya deneme oluşmamalı, önceki kayıtlar korunmalı. |
| Target Phase | Faz 4C · arşiv kabulünden önce |

## Pilot hazırlığı ve sürekli kontroller

### GA-10 · Infrastructure / Data Protection

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-10 |
| Requirement | SECURITY.md · işletim, [TECH_STACK §4](../TECH_STACK.md#L74), [TESTING · pilot öncesi](../TESTING.md) |
| Threat Reference | [Doğrulanmamış varsayımlar](threat-model.md) · işletmen ve servis yetkileri |
| Current State | Compose web ve API’yi yerel adreslere bağlıyor. DB portu yayımlanmıyor. Uygulama imajları ayrıcalıksız işletim sistemi kullanıcıları seçiyor. E2E API’sinin seçtiği PostgreSQL başlangıç rolünde süper kullanıcı, veritabanı ve rol oluşturma yetkileri etkin. |
| Expected State | Pilot API’sinin veri işlemleri ile şema yönetimi, yedekleme ve geri yükleme yetkilerinin gerekçeleri ayrı gösterilmeli. |
| Evidence | [Compose](../../compose.yaml#L2), [bağlantı](../../backend/app/config.py#L6), [API](../../backend/Dockerfile#L11), [web](../../frontend/Dockerfile#L19). Geçici E2E’de API rol eşleşmesi ve PostgreSQL rol bayrakları salt okunur kontrol edildi. [Migration testi](../../backend/tests/test_migrations.py#L6) boş kurulum ve şemayı doğruluyor, geri yüklemeyi kapsamıyor. |
| Status | **Karar gerekli** · İzole geri yükleme 28 Aralık 2026’da [doğrulandı](../PILOT_READINESS.md#yetki-geçiş-ve-geri-yükleme). Süper kullanıcı rolü, pilot yetkileri ve yedek erişimi açık. |
| Severity | Yüksek · aynı yetkiler pilota taşınırsa tüm hesaplar |
| Recommendation | **High** · Pilot görevlerini fiilî izinlerle eşleştir. Gereksiz izinlerin ayrılmasını karara sun. İzole geri yükleme provası planla. |
| Acceptance Criteria | API’nin normal okuma ve yazmaları çalışmalı. Yönetim, görsel yazma ve yedek erişimi onaylı görevlerle sınırlı olmalı. İzole geri yüklemede ilişkiler, fotoğraf eşleşmeleri, tekillik ve iki hesabın ayrımı korunmalı. |
| Target Phase | Faz 5 öncesi yetki kararı · Faz 5’te prova |

### GA-11 · Infrastructure / Input Validation

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-11 |
| Requirement | SECURITY.md · kaynak tüketimi, [PLAN · pilot hazırlığı](../PLAN.md), [TECH_STACK §5](../TECH_STACK.md#L85) |
| Threat Reference | T7 · kaynak tüketimi |
| Current State | Davet ve sağlık yolları oturumsuz DB kullanıyor. Davet alanlarında üst sınır ve uygulama içinde hız politikası görülmedi. Beklenen pilot yükü ve ağ katmanındaki kontroller bilinmiyor. |
| Expected State | Beklenen trafik, sınır ihtiyacı ve kalan risk pilot açılmadan değerlendirilmeli. |
| Evidence | [Kabul şeması](../../backend/app/schemas.py#L8), [davet](../../backend/app/routers/invites.py#L18), [sağlık](../../backend/app/main.py#L34). [Davet](../../backend/tests/test_auth.py#L4) ve [sağlık](../../backend/tests/test_health.py#L6) testleri işlevi kapsıyor. Kapasite ölçmüyor. |
| Status | **Karar gerekli** · Yükleme kapasitesi yerelde [ölçüldü](../PILOT_READINESS.md#kapasite). Davet yolundaki sınırlar ve pilot sunucusu açık. |
| Severity | Orta · hizmet sürekliliği |
| Recommendation | **Medium** · Pilot yükünü ve mevcut altyapı sınırlarını değerlendir. Kimlik doğrulama veya mimari değişecekse ayrı High görev aç. |
| Acceptance Criteria | İstek boyutu ve hız için gerekçeli önlem veya kabul edilen kalan risk kaydedilmeli. Seçilen sınırların iki yanı izole ortamda sınanmalı. Normal kabul ve sağlık kontrolleri çalışmalı. |
| Target Phase | Faz 5 · pilot öncesi |

### GA-12 · Dependency Security / Security Testing

| Alan | Değerlendirme |
| --- | --- |
| ID | GA-12 |
| Requirement | [TECH_STACK §4](../TECH_STACK.md#L67), [TESTING · birleştirme](../TESTING.md), [PLAN · Faz 1](../PLAN.md) |
| Threat Reference | Modelde bağımlılıklar için ayrı senaryo yok. T8 yalnız hassas CI çıktılarıyla dolaylı ilişkili. |
| Current State | Kilitler sürüm kontrolünde. Dependabot haftalık tanımlı. CI her PR’da Gitleaks, seçilen işlerde paket ve uygulama imajı taramaları çalıştıracak şekilde yapılandırılmış. Yerel paket denetimlerinde bulgu yok. |
| Expected State | Seçilen kontrollerin gerçekten çalıştığı ve eksik ya da başarısız zorunlu sonucun birleşmeyi engellediği gösterilmeli. |
| Evidence | [uv.lock](../../backend/uv.lock), [package-lock.json](../../frontend/package-lock.json), [Dependabot](../../.github/dependabot.yml), [PR işleri](../../.github/workflows/ci.yml#L31), [Trivy](../../.github/workflows/ci.yml#L126), [sonuç denetimi](../../.github/ci.py#L28). [Birim testleri](../../.github/test_ci.py#L50) sentetik sonuçlarla çalıştı. Depo kuralını sınamıyor. |
| Status | **Yerel paket kontrolleri geçti** · uzak koşu, uygulama imajları ve kural doğrulanmadı. |
| Severity | Yüksek · kontrol atlanırsa olası hesap ve veri etkisi. Belirlenmiş riskli paket yok. |
| Recommendation | **Low** · İlgili PR’da mevcut kontrol sonuçlarını ve zorunlu `CI result` kuralını salt okunur doğrula. Paylaşılan ayar değişikliği gerekirse ayrı onay al. |
| Acceptance Criteria | Aynı sürümde PR sır taraması, seçilen paket kontrolleri ve entegrasyon seçildiğinde iki uygulama imajının HIGH/CRITICAL sonuçları kayıtlı olmalı. Eksik veya başarısız zorunlu işte birleşme engeli doğrulanmalı. |
| Target Phase | Her ilgili PR · Faz 5’te aday sürüm |

## Henüz uygulanmamış kapsam

Aşağıdakiler [planın](../PLAN.md) kabul noktalarıdır. Mevcut açık sayısına dahil edilmez. Uygulama işleri High akışına tabidir.

| Aşama | Karar ve doğrulama kaynağı |
| --- | --- |
| 4A | Davet teslimi ve cihaz iptali için GA-04–05. |
| 4B | [Taslak izolasyonu](../client/client_architecture_spec.md#L63) ve [görsel yaşam döngüsü](../data/architecture_spec.md#L49). [SPEC §4](../SPEC.md#L105) yükleme sınırları öneri düzeyinde. Mevcut fotoğraf okuma testi yükleme kanıtı sağlamaz. |
| 4C | Uygulandı. Rol ayrımı, karar ve yayın işlemi, arşiv ve güvenlik kapatması [kabul kanıtlarıyla](../TESTING.md#i̇nceleme-ve-arşiv--4c) sınandı. Kalıcı silme ve bildirim sorumluları pilot öncesi [açık kararlardır](../design/PRODUCT_DESIGN_SPEC.md). |
| 4D | Uygulandı. [Pilot sayımı](../SPEC.md#5-pilot-ölçümü-ve-karar-kuralı) ve [CardView](../data/architecture_spec.md#yazma-ve-okuma) için sabit zaman, üyelik, tekillik ve hariç tutma [kabul kanıtlarıyla](../TESTING.md#pilot-ölçümleri--4d) sınandı. Açılış kayıtlarının silinme yöntemi pilot öncesi açık karardır. [Ajan belleği](../agent/memory_architecture_spec.md#L9) PoC dışında. |

**Kapanış.** [Test politikasına](../TESTING.md) göre düzeltmeyi önce başarısız olan regresyonla gösterin. İlgili ID’ye sürümü, ortamı, beklenen ve gözlenen sonucu ve doğrulayan kişiyi ekleyin. [Faz 5](../PLAN.md) için eksik zorunlu kabul kanıtı veya kritik bulgu varken pilot açılmaz.
