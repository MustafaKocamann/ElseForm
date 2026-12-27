# ElseForm tehdit modeli

**14 Aralık 2026 · Yerel PoC, Faz 3A–3B. 27 Aralık 2026’da Faz 4C eklendi.** Kaynak kod incelemesi. Anonim ziyaretçi, kötü niyetli üye, yanlış alıcı ve işletmen hatası dikkate alındı. Önem, kontrol başarısız olursa beklenen etkiyi gösterir. **Yüksek** hesap, özel veri veya katılımcı güvenliğini, **Orta** sınırlı içerik, ölçüm doğruluğu veya hizmet sürekliliğini etkiler. Olasılık ölçülmedi. Bir senaryonun listelenmesi gerçekleşmiş ihlal kanıtı değildir.

## Güven sınırları ve veri akışları

- **Pilot sorumlusu → alıcı → tarayıcı.** [Davet](../../frontend/components/auth/InviteGate.tsx) URL parçasından okunur, adres geçmişindeki mevcut kayıttan kaldırılır ve açık kabulde görünen adla POST gövdesine girer. Bağlı hesabı belirleyen davettir. Ad kimlik kanıtı değildir.
- **Tarayıcı → Next.js → FastAPI.** [Web katmanı](../../frontend/next.config.ts) `/api/*` çağrılarını iletir. [İlk yüklemede](../../frontend/lib/session.ts) sunucu oturum çerezini API’ye, kişisel verileri ve CSRF değerini tarayıcıya taşır. [Sonraki isteklerde](../../frontend/lib/api.ts) istemci CSRF başlığı ekler. Doğrudan API çağrılarında da yetkiyi sunucu belirler.
- **API → [PostgreSQL](../../backend/app/models.py) ve fotoğraf dizini.** Veritabanı davet ve oturum belirteçlerinin SHA-256 özetlerini, CSRF değerini, adları, kartları, fotoğraf anahtarlarını, kayıtları ve denemeleri tutar. Kaydedilenler ve kişisel durum işaretleri hesaba özeldir. Yayımlanmış kartların fotoğraflarını, deneme sonuçlarını, notlarını ve yazar adlarını tüm oturumlu üyeler görebilir. Arşivlenen kart yazara, önceden deneyenlere ve inceleyenlere açıktır. Kapatılan kart kimseye açılmaz, inceleme kararları ve gerekçeleri veritabanında kalır.
- **İşletmen → servisler.** [Yerel Compose](../../compose.yaml) web ve API portlarını yalnız yerel makineye bağlar, veritabanı portunu yayımlamaz. Migration, davet üretimi, [inceleyen atama](../../backend/app/reviewers.py), dosya yazma ve geri yükleme ayrıcalıklıdır. [E2E ortamı](../../compose.e2e.yaml) yayımlanmayan API portu, geçici veritabanı ve salt okunur test dosyaları kullanır. [Test aracı](../../backend/tests/seed.py) komut satırında `ELSEFORM_E2E=1` koşuluyla hesaba bağlı davet üretebilir ve belirteci çıktıya yazar.

## Mevcut kontroller ve sınırları

| Önem | Güvenilmeyen girdi ve tehdit | Kod kanıtı ve kontrolün sınırı |
| --- | --- | --- |
| Yüksek | Davetin yanlış kişiye ulaşması veya tekrar kullanımı | [Kabul](../../backend/app/routers/invites.py) Origin, süre, satır kilidi ve tek kullanımı uygular. İlk alıcının kimliğini doğrulamaz. Yalnız istekteki eski çerezin oturumunu siler. |
| Yüksek | Çerez ve başlıklar üzerinden hesap adına işlem | [Oturum](../../backend/app/auth.py) sunucuda 24 saat geçerli. HttpOnly, SameSite=Strict ve HTTPS olarak ayarlanmış `WEB_ORIGIN` ile Secure kullanılır. Oturumlu yazmalarda Origin ve CSRF zorunlu. Bunlar çalınmış oturumu iptal etmez. |
| Yüksek | Kart kimliği, kategori, imleç veya fotoğraf anahtarıyla yetkisiz okuma | [Sorgular](../../backend/app/services/cards.py) yayın durumunu ve özel kayıtlarda oturum sahibini esas alır. İmleç yalnız sayfalama içindir. [Fotoğraf okuma](../../backend/app/routers/cards.py) [özel depodaki](../../backend/app/services/images.py) eski veya yönetilen anahtarı denetler, bağlantıları reddeder ve WebP içeriğini doğruladığı açık dosyadan yanıt verir. [İstemci](../../frontend/lib/queries.ts) kart erişim kaybını öğrendiğinde ilgili içeriği açık ekrandan ve önbellekten kaldırır. Diğer açık ekranlar değişikliği kendi sunucu yanıtlarında öğrenir. |
| Yüksek | Hesap değişiminde eski sayfa veya yanıtın görünmesi | [API](../../backend/app/main.py) yanıtları `private, no-store` taşır. [İstemci](../../frontend/app/providers.tsx) oturum değişikliği bildiriminde veya geçmiş önbelleğinden dönüşte istekleri iptal eder ve sorgu önbelleğini temizler. Pilot ara katmanları doğrulanmadı. |
| Yüksek | Ad ve not üzerinden yanıltıcı içerik, özel bilgi paylaşımı veya kalıcı betik enjeksiyonu | [Liste](../../frontend/components/trials/TrialList.tsx) ad ve notu JSX metni olarak gösterir. [Şema](../../backend/app/schemas.py) sonuçları sınırlar ve kırpılmış notta 1–500 karakter arar. İçerik güvenliğini veya gizliliğini garanti etmez. |
| Orta | Tekrar gönderim veya yayından kaldırmayla yarışan yazma | [Deneme](../../backend/app/services/trials.py) ve [kaydetme](../../backend/app/services/bookmarks.py) işlemleri kartı kilitleyerek yayını denetler. Denemede hesap ve istek UUID’si tekildir, farklı içerik 409 döndürür. Kaydetmede hesap ve kart çifti tekildir. |
| Orta | Yoğun davet ve [sağlık](../../backend/app/main.py) istekleriyle kaynak tüketimi | Her iki uç oturumsuzdur ve veritabanına erişir. Uygulamada hız sınırı, kabul şemasında ad ve belirteç için üst uzunluk sınırı görülmedi. |
| Yüksek | Hata yanıtıyla istemciye veya günlüklerle işletmene hassas veri aktarımı | [SQLAlchemy](../../backend/app/database.py) SQL parametrelerini gizler. Sağlık denetimi bağlantı hatasında genel 503 döndürür. [Deneme ve davet POST doğrulamasında](../../backend/app/main.py) yalnız sabit alan ve hata kodları döner. Diğer hata yanıtları ve günlükler için kapsamlı ayıklama doğrulanmadı. |
| Yüksek | Yetkisiz karar, görülmemiş içeriğin yayını veya kapatılan içeriğin açık kalması | [Rol](../../backend/app/auth.py) her istekte veritabanından okunur. [İnceleme](../../backend/app/services/reviews.py) kartı kilitler, kendi kartını ve eski gönderim numarasını reddeder, karar ile durumu birlikte yazar. Kapatma arşivden önceliklidir ve sonraki her okumada 404 döndürür. Fotoğrafın yüklendiği yalnız tarayıcıda denetlenir. İnceleyenin yanlış kararı veya ele geçirilmiş inceleyen hesabı bu kontrollerle önlenmez. |

## Planlanan kontroller ve açık doğrulamalar

[PoC gereksinimleri](../SPEC.md) ve [uygulama planı](../PLAN.md) aşağıdaki kontrolleri tanımlar. Bunlar henüz uçtan uca doğrulanmadı.

- **Yüksek · PoC tanılama (§4).** Sentetik hatalarda istemciye dönen gövdeleri ve günlükleri ayrı denetle. Davet, deneyim metni veya görsel içeriği çıkmamalı. Çerez ve CSRF değerlerini de kontrol et.
- **Yüksek · Faz 4A–4B.** Hesap değişiminde eski yanıt ve [taslak](../client/client_architecture_spec.md) görünmemeli. Kart ve deneme fotoğraflarında gerçek tür ve boyutu doğrula, konumu temizle, özel depoya yaz ve sahipsiz dosyaları temizle. [Sınırlar](../PLAN.md#fotoğraf-politikası-ve-alternatif-metin) servis düzeyinde ve yükleme rotalarında uygulanır.
- **Yüksek · Faz 4C sonrası.** İnceleme, arşiv ve kapatma kontrolleri yukarıdaki tabloda. Denemeler ön incelemeden geçmez, tehlikeli bir deneme yalnız kartın tamamı kapatılarak gizlenir. Pilot öncesi bildirim kanalı, inceleme sorumlusu ve yedeği, kalıcı silme yöntemi belirlenmeli. Arşivleme ve kapatma silme değildir.
- **Orta · Faz 4D.** [Pilot ölçümünde](../data/architecture_spec.md) gereksiz izleme ve çift sayımı önlemek için sabit pilot üyeliği ve 14 günlük pencere içinde başka üyeye ait yayındaki kartın ilk gerçek açılışını kaydet. Ön yükleme, kendi kartı ve test hesaplarını dışla.

## Doğrulanmamış varsayımlar ve öneriler

- **Yüksek.** Davetin doğru kişiye teslimi, işletmenlerin yetkileri, servis ağı ve ortam sırlarının korunması varsayılıyor. [API](../../backend/app/config.py) ve Compose aynı PostgreSQL başlangıç rolünü kullanır. Etkin yetkileri, yedek erişimini ve geri yüklemeyi kontrol et. Pilot HTTPS, Origin, Secure çerez ve önbellek davranışını sınayıp kayıp cihazda oturum iptali beklentisini netleştir.
- **Orta.** Pilot trafik kapasitesi bilinmiyor. İstek boyutu ve hız sınırı ihtiyacını beklenen yükle değerlendir.

[Ajan belleği](../agent/memory_architecture_spec.md) PoC sonrasındadır. Devreye alınırken taslakların, izinlerin ve silmenin etkisini yeniden değerlendir.
