# Güvenlik fark analizi · Bağımsız inceleme

**15 Aralık 2026 · Faz 3B sonrası · İncelenen sürüm `ff56a8c`**

[İlk rapordaki](security-gap-analysis.md) 12 kayıttan **üçünde mevcut bir uyumsuzluk doğrulandı**. GA-01 API yanıtı, GA-02 istemci davranışı, GA-12 ise birleştirme kuralıyla sınırlı. Üçü de farklı kanıt türlerine dayanıyor. Hesaplar arası veri aktarımı veya zararlı bir değişikliğin birleştiği gösterilmedi.

Bağımsız Security Reviewer önceki konuşmayı görmeden gereksinim, kod ve testleri karşılaştırdı. Ana incelemede ek yerel kontroller ve salt okunur GitHub doğrulaması yapıldı. Aşağıdaki hükümler bu iki incelemeyi birleştirir. İlk rapor tarihsel kayıt olarak korundu. Kod ve testler ilk raporun dayandığı `9e49b63` ile aynı. [SECURITY.md](../../SECURITY.md) için çalışma kopyasıyla eşleşen, önceden stage edilmiş `adf8bfa` dosya nesnesi kullanıldı.

[Önem derecesi](../../SECURITY.md) olası zararı, **öncelik** ise mevcut aşamada hangi gereksinimin etkilendiğini gösteriyor. T1–T8 [tehdit tablosundaki](threat-model.md#L16) satır sırasını izliyor. Test eksikliği tek başına ilgili senaryonun gerçekleştiğini göstermez. [EGM değişiklik riski](../../AGENTS.md) bu derecelendirmeden ayrıdır.

## 1. Mevcut aşamada giderilmesi gerekenler

| Öncelik | Hüküm | Önem ve bağımlılık |
| --- | --- | --- |
| 1 · [GA-01](security-gap-analysis.md#L36) | **Doğrulandı.** [SPEC §4](../SPEC.md#L107) uyarınca reddedilen not hata çıktısında yer almamalı. Not, gönderen üyenin 422 yanıtında görüldü. | **Yüksek** olası etki, T8. Hata çıktısı kuralı bugün geçerli. GA-03’ün sonucunu veya Faz 4’ü beklemiyor. |
| 2 · [GA-02](security-gap-analysis.md#L52) | **Bileşende doğrulandı.** Açık kartta erişim kaybı bildirildiğinde önceki içerik görünür kalıyor. İlk rapordaki statik kanıt güçlendi. | **Koşula bağlı Yüksek** etki, T3. Özel veya güvenlik nedeniyle kapatılmış içerik söz konusu olduğunda geçerli. Bugünkü kanıt aynı oturumdaki eski görünümle sınırlı. [C3 ve C5](../design/PRODUCT_DESIGN_SPEC.md#L125) mevcut ekrana uygulanıyor. Arşivle gerçek yarış 4C’ye bağlı. |
| İlgili ilk PR’dan önce · [GA-12](security-gap-analysis.md#L216) | **Kısmen doğrulandı.** Varsayılan dalda zorunlu sonuç denetimi yok. [Birleştirme koşulu](../TESTING.md#L28) karşılanmıyor. | **Genel Yüksek derecesi desteklenmiyor.** Somut paket, etkilenen veri veya hizmet etkisi saptanmadı. Süreç önceliği yüksek. Ürün fazlarından bağımsız. |

### Kararı değiştiren kanıtlar

**GA-01 ve GA-03.** [Şemada](../../backend/app/schemas.py#L56) sınır uygulanıyor. [Mevcut test](../../backend/tests/test_trials.py#L38) 422’yi denetliyor, gövdeyi incelemiyor. Bağımsız inceleyici kurulu FastAPI 0.168.0 doğrulama işleyicisinde sonucu teyit etti. Ana incelemede aynı testin [izole PostgreSQL](../../backend/tests/conftest.py#L14) koşusunda reddedilen sentetik metin yanıt gövdesinde bulundu. Test çağrısında pytest’in yakaladığı INFO düzeyindeki günlükte aynı metin bulunmadı. Standart çıktı ve hata akışları boştu. Bu gözlem servis günlüklerini, diğer alanları veya CI’ı kapsamıyor.

**GA-02.** [İstemci §2.2](../client/client_architecture_spec.md#L106) ve [C3](../design/PRODUCT_DESIGN_SPEC.md#L125) kaynak içeriğini kullanıcının yazdığı nottan ayırıyor. React Testing Library ve jsdom ile [açık detay](../../frontend/components/cards/CardDetail.tsx#L19) üzerinde [sentetik kart](../../frontend/tests/fixtures/demo.ts) kullanıldı. Her satırda yalnız ilgili API işlemi sahte hata döndürdü.

| İşlem | Gözlem | Hüküm |
| --- | --- | --- |
| [Kaydetme](../../frontend/components/cards/BookmarkButton.tsx#L41), [geçmiş yükleme](../../frontend/components/trials/TrialList.tsx#L34) ve [deneme gönderme](../../frontend/components/trials/TrialForm.tsx#L82) ayrı ayrı 404 | Üçünde de başlık ve önceki deneme metni DOM’da kaldı. Formda kendi notu korundu, gönderim düğmesi etkin kaldı. | Geçmiş yükleme dalı ilk raporda eksikti. Notun korunması doğru. 404 tek başına arşiv sebebini kanıtlamıyor. |
| Deneme gönderme 409 veya 422 | Form ikisinde de belirsiz sonuç mesajı gösterdi. Ek detay sorgusu ve not alanında hata işareti gözlenmedi. | [C5](../design/PRODUCT_DESIGN_SPEC.md#L151) hata ayrımı eksik. Bu gözlem tek başına Yüksek güvenlik etkisi taşımıyor. |

[401 oturum bitişini tetikliyor](../../frontend/lib/api.ts#L42). [403 yazma doğrulamasından da gelebiliyor](../../backend/app/auth.py#L49). Her reddi nesne yetkisinin kaybı saymak hatalı. T4’teki hesap değişimi, GA-06 altında ayrı değerlendirildi. Gerçek tarayıcı, iki liste ve geç yanıt bu bileşen denemesinin dışında.

**GA-12.** [İş akışı](../../.github/workflows/ci.yml#L138) ve [sonuç denetimi](../../.github/ci.py#L28) tanımlı. [Birim testleri](../../.github/test_ci.py#L47) yerel karar mantığını doğruluyor. [TECH_STACK §4](../TECH_STACK.md#L72) ayrıca depo kuralı istiyor. Bağımsız inceleyicinin yerel kaynaklarla doğrulayamadığı bu bölüm, 15 Aralık’ta GitHub üzerinden kontrol edildi.

- [Depo](https://github.com/MustafaKocamann/ElseForm) özel, varsayılan dal `main`. Dal bilgisi `protected=false` ve boş zorunlu kontrol listesi döndürdü. [Etkin kurallar](https://api.github.com/repos/MustafaKocamann/ElseForm/rules/branches/main) boştu. [Klasik durum denetimi](https://api.github.com/repos/MustafaKocamann/ElseForm/branches/main/protection/required_status_checks) “Branch not protected” yanıtı verdi.
- `ff56a8c` için `pull_request` koşusu bulunmadı. [Yol seçimine](../../.github/ci.py#L8) göre yalnız belge değişikliğinde paket ve imaj işleri seçilmiyor. PR oluştuğuna veya zorunlu bir işin atlandığına dair kanıt yok. [Gitleaks](../../.github/workflows/ci.yml#L31) her PR için tanımlı.

## 2. Sonraki aşamaya ertelenebilecekler

Bu bölüm ek kabul kanıtları ve pilot kararlarını kapsıyor. [Faz 4A, 4B ve 4D paralel ilerleyebilir](../PLAN.md#L50). GA-07 ve GA-08’in GA-04–06’nın tamamlanmasını beklemesi gerekmiyor. Faz 4C, kart gönderimine bağlı.

| Kayıt ve zaman | Doğrulanan kontrol | Kalan belirsizlik ve olası etki |
| --- | --- | --- |
| GA-04 · 4A, ortam için 5 | [Oturum](../../backend/app/auth.py#L37) süre ve CSRF denetliyor. [Yazma testi](../../backend/tests/test_bookmarks.py#L13) iki 403 durumunu kapsıyor. | T2 Yüksek. [Çerezin testte temizlenmesi](../../backend/tests/test_auth.py#L26) sunucu iptalini kanıtlamıyor. [GET başlık testi](../../backend/tests/test_cards.py#L62) gerçek süre sonunu veya reddedilen tüm yazmalarda veri bütünlüğünü ölçmüyor. |
| GA-05 · 4A, gerçek davet öncesi | [Kabul işlemi](../../backend/app/routers/invites.py#L18), [sıralı tekrar](../../backend/tests/test_auth.py#L4) ve [önizleme testi](../../frontend/e2e/invite.spec.ts#L7) tutarlı. | T1 Yüksek. Eşzamanlı tüketim, tüm ağ URL’leri ve teslim alanın kimliği ayrı kanıt gerektiriyor. Görünen ad kimlik kanıtı sayılmıyor. |
| GA-06 · 4A, taslak 4B, pilot ağı 5 | [Oturum değişikliği](../../frontend/app/providers.tsx#L22) ve [iki sekme testi](../../frontend/e2e/session.spec.ts#L86) mevcut. | T4 Yüksek. [Elle iptal edilen istek](../../frontend/tests/session.test.tsx#L48) gerçek hesap geçişi ile gecikmiş yanıtı birlikte sınamıyor. Geçmiş önbelleği ve pilot önbellekleri açık. |
| GA-07 · 4B öncesi, arşiv 4C | [Sorgu](../../backend/app/services/cards.py#L49) ve [kaldırma](../../backend/app/services/bookmarks.py#L18) hesapla sınırlı. [Bekleyen kart testi](../../backend/tests/test_cards.py#L48) üç okuma yolunu kapsıyor. | T3 Yüksek. [İkinci hesap](../../backend/tests/test_bookmarks.py#L27) ilk hesabın kaydını kaldırmayı sınamıyor. Tüm yayın dışı durumlar ve geçersiz fotoğraf anahtarları kapsanmamış. |
| GA-08 · 4B öncesi | Ek kontrolde [şema](../../backend/app/schemas.py#L56) kırpılmış 1 ve 500 karakteri kabul etti, 0 ve 501’i ve geçersiz UUID’yi reddetti. [Listede](../../frontend/components/trials/TrialList.tsx#L76) sentetik ad ve not işaretlemeleri metin kaldı. | Bu örnekte T5 kapsamında betik çalışmasına işaret eden bir sonuç yok. [Mevcut testler](../../backend/tests/test_trials.py#L13) ile ek kontrol birlikte değerlendirildi. Şema sonucu HTTP kodunu, jsdom gerçek tarayıcıyı kanıtlamıyor. |
| GA-09 · 4C | [Üç paralel deneme](../../backend/tests/test_trials.py#L64) tek sonuç verdi. [Kaydetme tekrarı](../../backend/tests/test_bookmarks.py#L20) sıralı. | T6 Orta uygun. Eşzamanlı kaydetme doğrulanmadı. Gerçek arşiv yarışı [4C](../PLAN.md#L215) kapsamı. |
| GA-10 · 5 öncesi karar, 5’te geri yükleme | [Compose](../../compose.yaml#L5) ve [API](../../backend/app/config.py#L9) aynı rolü seçiyor. [İlk gözlem](security-gap-analysis.md#L193) yalnız [geçici E2E ortamına](../../compose.e2e.yaml#L3) ait. | Pilot için Yüksek koşullu. Rol yetkileri bu incelemede yeniden ölçülmedi. [Boş şema testi](../../backend/tests/test_migrations.py#L6) yedekten geri yüklemeyi doğrulamıyor. |
| GA-11 · 5, pilot öncesi | [Davet şeması](../../backend/app/schemas.py#L8) ve [sağlık kontrolü](../../backend/app/main.py#L34) ilk raporu destekliyor. [Sağlık testi](../../backend/tests/test_health.py#L6) işlevi sınıyor. | T7 Orta uygun. Pilot yükü ve ağ sınırları bilinmiyor. Belirli bir hız sınırını şimdiden zorunlu saymak için dayanak yok. |

## 3. Doğrulanamayanlar ve yanlış pozitifler

- **GA-03 · Şimdi açık kalan kanıt.** T8’in olası etkisi Yüksek. [503 gövdesi](../../backend/tests/test_health.py#L14) ve yerel günlük örneği, tüm hata yollarında ayıklamayı göstermiyor. [Test aracından](../../backend/tests/seed.py#L81) [test sürecine](../../frontend/e2e/accounts.ts#L4) geçici aktarım politika istisnasında. Kalıcı günlük veya CI sızıntısı doğrulanmadı.
- **GA-04–11.** Tablodaki eksik senaryoların başarısız olduğu çıkarılamaz. Pilot yetkileri, kullanıcılar arası sızıntı, çift kayıt ve hizmet kesintisi gözlenmiş olaylar olarak sayılamaz. Planlanan [4B–4D özellikleri](security-gap-analysis.md#L232) mevcut açık toplamına girmiyor.
- **GA-12.** Dal kuralı eksikliği, bağımlılık açığı veya başarısız bir kontrolün birleştiği anlamına gelmiyor. Paket taramaları önceki kayıtla sınırlı. Uzak iş sonuçları ve aday imajların durumu doğrulanmadı.
- **İlk rapordaki eksik ayrım.** [Özel güvenlik bildirimi](../../SECURITY.md) için doğrulanmış kalıcı kanal ile [pilot içerik bildirimi](../SPEC.md#L69) için sorumlu ve yedek ayrı konular. İlki bugün açık bir süreç kararı, ikincisi pilot öncesi koşul. Deponun özel olması bildirim kanalının hazır olduğunu göstermiyor. Açık paylaşım kanıtı yok.

**Doğrulama sınırı.** Bu incelemede 9 pytest, 28 Vitest ve 5 CI birim testi geçti. Ek gözlemler bellekte yapıldı ve kayıtlı test sayısına katılmadı. Chromium, bağımlılık ve imaj taramaları yeniden çalıştırılmadı. Kaynak kodu, testler ve depo ayarları değişmedi.
