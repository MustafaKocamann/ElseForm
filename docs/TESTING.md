# ElseForm — PoC test politikası

Algoritmayı gereksinimlere göre seç. Sağlam, bakımı ve genişletilmesi kolay bir çözüm geliştir. Testler çözümün doğruluğunu teyit eder, nasıl uygulanacağını belirlemez.

## Test yazarken

- Mevcut testleri incele. Eksik kontroller için aynı kuralları izleyen yeni birim testleri yaz.
- Değişen davranışı en dar uygun testle doğrula. Her hata düzeltmesinde hatayı önce yeniden üret, ardından regresyon testiyle kapat.
- Mevcut testleri değiştirme, kaldırma, atlama veya zayıflatma. Onaylı planda adı ve yeni beklentisi yazılı testler hariçtir, onlarda yalnız planda yazan değişikliği yap. Gereksinimler çelişkili ya da uygulanamazsa veya bir test hatalıysa geçici çözüm üretmeden sorunu gerekçesiyle kullanıcıya bildir.

## Hangi test ne zaman çalışır?

| Değişiklik | Araç | Beklenen sonuç |
|---|---|---|
| İş kuralı | pytest, Hypothesis | Aynı istek tek kayıt, yeni deneme ayrı kayıt üretir. |
| API veya yetki | pytest, HTTPX | İstemci ve API sözleşmesi uyuşur. Başkasının özel kayıtlarına erişim ve kendi kartını onaylama reddedilir. |
| Şema veya işlem | Alembic, Testcontainers, PostgreSQL | Migration boş ve önceki şemada çalışır. Arşivleme önce tamamlanırsa deneme reddedilir. |
| Arayüz | Vitest, React Testing Library | Geç yanıt son filtreyi değiştirmez. Hatalı gönderimde form korunur. |
| Kritik akış | Playwright, axe-core, klavye kontrolü | Davet → keşif → kaydetme → deneme tamamlanır. Kart kapanınca odak ve liste konumu korunur. |

### Kart oluşturma · 4B.2

- `test_migrations.py` boş ve eski verili geçişi, özet uzunluğunu ve silmeyi doğrular.
- `test_card_creation.py` ile `test_validation_responses.py` multipart, oturum kaybı, alan sınırları, hata gizliliği, yazar sayfalaması ve OpenAPI sözleşmesini sınar.
- `test_photo_persistence.py` izole Linux ortamında gerçek HTTP tekrarlarını, özgün üst veri farkını, iki yazarı ve yeniden oluşturma sonrası okumayı sınar. İçinde çalışan `photo_cases.py` iki bağlantıyı aynı yazmada buluşturur ve işlem hatalarından sonra bağlı dosyanın korunduğunu doğrular.

### Deneme fotoğrafı · 4B.3

| [Kabul ölçütü](PLAN.md#integration-and-verification) | Kanıt |
|---|---|
| Veri geçişi | `test_migrations.py` eski anahtar ve boş satırı, özet boyutunu, geri dönüş engelini ve satırla silinmeyi sınar. |
| Gönderim ve kapasite | `test_trials.py` iki rotayı, hesap ve erişim değişimini, alanları ve görsel sınırlarını sınar. `test_card_creation.py` ortak kapasite dolduğunda gövdenin okunmadığını, JSON erişimini, iptal ve bağlantı kopmasını doğrular. |
| Gizlilik ve okuma | `test_validation_responses.py` güvenli hata alanlarını ve OpenAPI’yi, `test_cards.py` iki sayfayı, yanlış kartı, eski fotoğrafı, yayın kaybını ve akışın kapanmasını sınar. |
| Yarış ve kalıcılık | `test_photo_persistence.py` Docker içinde `photo_cases.py` çalıştırır. Eşzamanlı yazma, arşivleme kilidi, belirsiz işlem ve bakım sonrasında dosya ve satırları karşılaştırır. Gerçek HTTP isteklerinde rota değişikliği, farklı hesap, üst veri ve API yeniden oluşturulduktan sonra aynı URL ile tekrar doğrulanır. |

### Formlar ve Kartlarım · 4B.4

[4B.4 planındaki](PLAN.md#4b4--forms-and-my-cards) K4 ve K5 senaryoları için [izole web ortamını](../README.md#web) kullan. Test kapsamı ve gerçekleşen koşu sonuçları ayrı tutulur. Son koşular [proje durumunda](STATUS.md) yer alır.

| Kontrol | Otomatik kapsam |
|---|---|
| Kart ve deneme gönderimi | Vitest ile alan sınırları, dosya seçimi, önizleme temizliği ve tekrar kimliği. Playwright ile [kartın özel görünürlüğü](../frontend/e2e/card-creation.spec.ts), [denemelerde JSON ve multipart tekrarı](../frontend/e2e/trials.spec.ts) ve odak dönüşü. |
| Taslak ve hesap değişimi | [Depolama testleri](../frontend/tests/card-draft.test.ts) ile bozuk kayıt, eski sahip ve erişim hataları. [Oturum testleri](../frontend/e2e/session.spec.ts) ile davet, geçmişe dönüş ve geciken yanıtlar. |
| Erişilebilirlik | [Fotoğraf testleri](../frontend/tests/photo-input.test.tsx) ile alternatif metin ve yükleme hatası. [Klavye ve axe](../frontend/e2e/accessibility.spec.ts) ile form alanları, [dar ekran](../frontend/e2e/responsive.spec.ts) ile yerleşim. |

**Manuel ekran okuyucu kontrolü · 27 Aralık 2026**

Kontrolleri kullanıcı, Windows’ta NVDA 2026.3.3 ve Chrome 159.0.8154.113 ile izole test ortamında yaptı. Uygulama kodu `8c06d47` ile aynı. Sonuçlar kullanıcının bildirimidir. DOM ve axe kontrolleri seslendirilen içeriği doğrulamaz. Yeniden uygularken tarayıcı, ekran okuyucu, sürüm, commit ve duyulan metni kaydet.

| Durum | Beklenen davranış | Gözlenen sonuç |
|---|---|---|
| Bilgiyi tekrarlayan fotoğraf | Görsel atlanır. Kart başlığı bağlantıda bir kez okunur. | Geçti. Duyulan metin kaydedilmedi. |
| Yalnız fotoğrafta bulunan bilgi | Açıklama kartta ve denemede duyulur. Kart bağlantısı tek odak durağıdır. | Geçti. Kartta duyulan metin kaydedilmedi. Denemede bildirilen metin: “Beğendim · Kontrol”, “Naneyle daha ferah oldu.”, “görsel, Kâsenin kenarında nane var”. Test açıklamaları karta veritabanından, denemeye API üzerinden eklendi. |
| Yüklenemeyen fotoğraf | Hata metni ve varsa benzersiz açıklama okunur. Başlık ve eylemler erişilebilir kalır. | Geçti. Duyulan metin kaydedilmedi. Kart görselinin 404 döndürdüğü doğrulandı. |

### İnceleme ve arşiv · 4C

| [Kabul ölçütü](PLAN.md#acceptance-evidence) | Kanıt |
|---|---|
| Yetki ve karar | [test_reviews.py](../backend/tests/test_reviews.py) rolleri, kendi kartını, eski gönderim numarasını, tekrarı ve iki eşzamanlı kararı sınar. [test_reviewers.py](../backend/tests/test_reviewers.py) işletmen komutlarını ve geri alınan rolü sınar. |
| Düzeltme | [test_resubmission.py](../backend/tests/test_resubmission.py) alanları, tekrarı ve çakışmayı, Linux’ta [photo_cases.py](../backend/tests/photo_cases.py) yeni fotoğrafı ve belirsiz işlemi sınar. [correction-form.test.tsx](../frontend/tests/correction-form.test.tsx) kaybolan yanıtı ve çıkışı kapsar. |
| Fotoğraf görülmeden onay yok | [review-queue.test.tsx](../frontend/tests/review-queue.test.tsx) ve [moderation.spec.ts](../frontend/e2e/moderation.spec.ts) içindeki engellenen fotoğraf. |
| Arşiv ve kapatma | [test_archive.py](../backend/tests/test_archive.py) yarışları iki sırada, [test_cards.py](../backend/tests/test_cards.py) erişim tablosunu rol rol sınar. Tarayıcı, korunan notu, kaybolan deneme yanıtını ve açık fotoğraf adresini sınar. |
| Tam akış | `moderation.spec.ts` üç hesapla ret, düzeltme, onay, yayın ve arşivi yürütür. Kart yayımladığı için diğer Playwright dosyalarından sonra çalışır. |

**Manuel ekran okuyucu kontrolü · 27 Aralık 2026**

Kontrolü kullanıcı izole test ortamında yaptı. Uygulama kodu `85d83c0` ile aynı. Sonuçlar kullanıcının bildirimidir. Ekran okuyucu, tarayıcı, sürümleri ve duyulan metin bildirilmedi. Yazar adımları ilk denemede test ortamı kapatıldığı için yarım kaldı ve yeniden yapıldı. Tekrarlarken [izole web ortamını](../README.md#web) kullan, inceleyen daveti için `docker exec elseform-e2e-api-1 python -m tests.seed --reviewer` çalıştır. Tarayıcı, ekran okuyucu, sürüm, commit ve duyulan metni kaydet.

| Durum | Beklenen davranış | Gözlenen sonuç |
|---|---|---|
| Kuyruk | Karardan ve atlamadan sonra sonuç duyurulur, odak sıradaki kartın başlığına geçer. Boş kuyrukta “İncelenecek kart yok” okunur. | Geçti. Duyulan metin kaydedilmedi. |
| Kapalı onay düğmesi | Fotoğraf yüklenmezse “Onayla” kapalı olarak, nedeniyle birlikte okunur. | Geçti. Duyulan metin kaydedilmedi. |
| Ret gerekçesi | “Gerekçe” alanı zorunlu olarak ve ipucuyla okunur. Boş gönderimde hata duyulur, odak alana döner. | Geçti. Duyulan metin kaydedilmedi. |
| Yazarın gördüğü gerekçe | Yazar ret gerekçesini Kartlarım’da duyar. | Geçti. Duyulan metin kaydedilmedi. |
| Arşiv diyaloğu | Başlık ve sonuçları okunur, ilk seçenek “Vazgeç” olur. Kapanınca odak kaybolmaz. | Geçti. Duyulan metin kaydedilmedi. Sunucu arşiv isteğine 200 döndü, kart “Arşivlendi” oldu. Yarım kalan ilk denemede sunucu kapalıyken diyalog açık kaldı ve “Arşivleme doğrulanamadı. Tekrar dene.” gösterdi. |
| Kapatma diyaloğu | Uyarı ve zorunlu gerekçe okunur. Başarıda “Kart kapatıldı” başlığı odak alır. | Geçti. Duyulan metin kaydedilmedi. |

### Pilot ölçümleri · 4D

| [Kabul ölçütü](PLAN.md#4d-acceptance-evidence) | Kanıt |
|---|---|
| Başlatma | [test_pilot.py](../backend/tests/test_pilot.py) onaylanan üyelerin önizlemeyle aynı olduğunu, önizlemenin kayıt yazmadığını, değişen listenin, bilinmeyen kimliğin ve ikinci açık pilotun reddedildiğini sınar. İki eşzamanlı komuttan biri pilot açar. |
| Açılış kaydı | `test_pilot.py` sayılmayan her durumu, arşiv ve kapatma sonrasındaki tekrarı ve iki eşzamanlı isteği sınar. [pilot.test.tsx](../frontend/tests/pilot.test.tsx) gizli sekmeyi, tek isteği, tek tekrarı ve sessiz hatayı, [pilot-views.spec.ts](../frontend/e2e/pilot-views.spec.ts) gizli sekmeyi ve yeniden açmayı gerçek sunucuyla sınar. |
| Rapor | `test_pilot.py` eşikleri, başlangıç ve bitiş sınırlarını, sonradan arşiv ve kapatmayı, üç durumu, eksik görüntülemeleri ve dönüşümü sabit zamanlarla sınar. |
| Ölçüm akışı bekletmez | `pilot-views.spec.ts` kayıt isteği başarısızken ve hiç yanıt almazken kartı okur ve deneme paylaşır. |
| İstek bütçesi | [network.spec.ts](../frontend/e2e/network.spec.ts) pilot üyesinin akışında tam 5, iki ek sayfayla 7 veri isteği bekler. Adresleri ve sırayı da karşılaştırır. |
| Şema | [test_migrations.py](../backend/tests/test_migrations.py) boş veritabanını, dolu `0004` şemasından geçişi, bileşik anahtarları ve reddedilen geri dönüşü sınar. |

### Pilot hazırlığı · Faz 5

Sonuçlar ve açık kontroller [pilot hazırlık kaydında](PILOT_READINESS.md).

| Konu | Kanıt |
|---|---|
| Yetki | [test_permissions.py](../backend/tests/test_permissions.py) her rotayı her çağıran türüyle sınar. Yeni rota, kimin çağırabileceği yazılmadan testi geçemez. HTTPS’te Secure çerezi de sınar. |
| Yedek | [test_migrations.py](../backend/tests/test_migrations.py) `pg_dump` ve `pg_restore` sonrasında tüm satırları, şemayı ve tekillik kurallarını karşılaştırır. |
| Hız | [performance.spec.ts](../frontend/e2e/performance.spec.ts) K9 koşullarını uygular ve diğer tarayıcı testlerinden sonra tek başına çalışır. Örnek fotoğraflar 15–26 KB’tır, gerçek fotoğrafların hızını göstermez. |
| Ekranlar | [responsive.spec.ts](../frontend/e2e/responsive.spec.ts) ve [accessibility.spec.ts](../frontend/e2e/accessibility.spec.ts) davet, form, özel liste ve erişilemez kart ekranlarını da kapsar. |

Pilot testleri için üye daveti `docker exec elseform-e2e-api-1 python -m tests.seed --pilot-member` ile yalnız izole ortamda üretilir. Bu komut açık pilot yoksa başlatır.

## Pilot sayımı

Sabit saat ve sentetik veriler kullan. 14 günlük pencerede 30 aktif kullanıcı, 10 farklı bağımsız deneyen ve 5 farklı kart birlikte yeterlidir. Her eşiğin bir altını ayrı test et. Yazarın kendi denemesi, test hesapları ve bitiş anındaki kayıtlar sayılmaz.

## Birleştirme koşulları

- **Yerel** — İlgili testleri çalıştır. Komutları paket yapılandırmasından doğrula. Yalnız belge değiştiyse bağlantıları ve tutarlılığı kontrol et.
- **Her PR** — GitHub Actions’ta Gitleaks ve değişikliğe uygun lint, format, tip, test, build ve güvenlik kontrolleri çalışır. Eksik veya başarısız zorunlu kontrol birleştirmeyi engeller.
- **Pilot öncesi** — Kritik akışları mobil ve masaüstünde doğrula. Yetki, migration ve yedekten geri yükleme testlerini tamamla.

Çalıştırılamayan kontrolleri gerekçesiyle bildir.

Ayrıntılar — [TECH_STACK.md §4](TECH_STACK.md) · [SPEC.md §5–6](SPEC.md) · [İstemci §5](client/client_architecture_spec.md)
