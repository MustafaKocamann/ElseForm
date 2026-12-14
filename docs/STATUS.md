# ElseForm — Proje durumu

**14 Aralık 2026 · Faz 3A yerelde tamamlandı**

- **Tamamlanan iş** — [Deneme formu](../frontend/components/trials/) ve [şema](../frontend/lib/trial-schema.ts) iki kategoriye göre seçim ve 1–500 karakter not alıyor. Yanıt kaybında aynı istek kimliği korunuyor. Kaydedilmemiş metinle geri dönüş onay gerektiriyor.
- **Doğrulama** — Lint, biçim, tip, Next.js derlemesi, 20 Vitest ve üretim derlemesinde 33 Chromium testi geçti. [Yolculuk](../frontend/e2e/journey.spec.ts) 390 ve 1440 px’te tamamlandı. [İki temada](../frontend/e2e/accessibility.spec.ts) axe ihlali yok. Radix odak hedefleri tek tek sınandı. K6–K7 için gerçek cihaz ve ekran okuyucu kontrolleri pilot öncesinde açık.
- **Sonraki adım** — 3B’de sentetik veriyi testlere taşı, sunucu oturumuyla aynı akışı PostgreSQL üzerinde doğrula.

## Önceki çalışmalar

**14 Aralık 2026 · Faz 3A · Keşfet ve Kaydedilenler**

- **Tamamlanan iş** — [37 sentetik kart](../frontend/public/demo/cards.json), [akış ve ortak detay](../frontend/components/cards/) ile filtreli dönüş ve kaydetme çalışıyor. Örnek veri yalnız 3A için. 3B’de testlere taşınacak.
- **Doğrulama** — [Keşif](../frontend/e2e/discovery.spec.ts) ve [kaydetme](../frontend/e2e/journey.spec.ts) için 3 Chromium testi geçti. Vitest ile geç filtre yanıtı, yenileme hatası ve hızlı kaydet/kaldır doğrulandı. Elle yüklemede odak, kart DOM’a eklendiğinde taşınıyor.
- **Sonraki adım** — Deneme formu ve sonuçları ekle, ardından 3A kabul testlerini çalıştır.

**14 Aralık 2026 · Faz 2 kapanış incelemesi tamamlandı**

- **Düzeltmeler** — [RadioGroup](../frontend/components/ui/RadioGroup.tsx) açıkça sıfırlanan seçimi temizler ve zorunlu grubu tekrar geçersiz sayar. [Yerleşim](../frontend/app/globals.css) daralan ekranda içerik için en az 4rem ayırır. Gezinme sığmazsa dış alan da kayar. Sistem teması değiştiğinde düğme yazısı, dolgu ve bağlantılar aynı anda güncellenir.
- **Doğrulama** — [Seçim sıfırlama](../frontend/tests/ui.test.tsx), [320 × 300 görünümde %200 metin ve K7 aralıklarıyla odak](../frontend/e2e/controls.spec.ts) ve [hareket açıkken iki yönlü tema değişimi](../frontend/e2e/accessibility.spec.ts) testleri düzeltme öncesinde üç hatayı da yeniden üretti. Düzeltmelerden sonra 11 Vitest ve yerel üretim imajında 22 Chromium testi geçti. ESLint, Prettier, TypeScript, Next.js ve Docker web derlemesi başarılı.
- **Kararlar** — [SPEC §2](SPEC.md) metin sınırları ve [sayfalama](client/client_architecture_spec.md) onaylandı. Deneme notu 1–500, başlık 1–80, farklılık 1–240, malzeme en fazla 300, adımlar 1–800 karakter. Keşfet’te sayfa başına 12 kart ve en çok iki otomatik ek sayfa, detayda ilk 5 deneme. [Plan](PLAN.md), [ürün tasarımı](design/PRODUCT_DESIGN_SPEC.md) ve [tasarım sistemi](../DESIGN.md) eşitlendi.
- **Sonraki adım** — [Faz 3A](PLAN.md) örnek verilerle başlayacak. Gerçek cihaz, elle yakınlaştırma ve ekran okuyucu kontrolleri pilot öncesinde açık kalıyor.

**14 Aralık 2026 · Faz 2 yerelde tamamlandı**

- **Karar** — [Literata](https://github.com/google/fonts/tree/main/ofl/literata) 3.103 (600, optik boyut 24) ve [Source Sans 3](https://github.com/google/fonts/tree/main/ofl/sourcesans3) 3.052 (400–600) Latin alt kümeleri `frontend/app/fonts/` içinde. İki OFL 1.1 metni dosyalarda ve fontların içinde yer alıyor. Adobe'nin [korunan adı](https://openfontlicense.org/webfonts-and-reserved-font-names/) nedeniyle değiştirilmiş ikinci fontun adı ElseForm Sans.
- **Yazılar** — FontTools 4.69.1 ile Türkçe harfler ve gömülü lisanslar doğrulandı. [Dosyalar](../frontend/tests/fonts.test.ts) 133.468 bayt. Chromium yalnızca uygulamanın kendi adresinden 134.068 bayt (130,9 KiB) aktardı. Sınır 160 KiB. İki temada altı genişlikte yazıları 400 ms geciktirince ana ekrandaki en yüksek yerleşim kayması 0,003 oldu.
- **Arayüz** — Tailwind ve PostCSS, [tasarım değişkenleri](../frontend/styles/tokens.css), [ortak kontroller](../frontend/components/ui/) ve [gezinme](../frontend/components/layout/) eklendi. Keşfet'te Yenile sağlık sorgusunu tekrarlar. Açılmamış sayfalar bağlantı üretmez. İnceleme yalnız erişim verildiğinde görünür.
- **Doğrulama** — ESLint, Prettier, TypeScript, [Vitest](../frontend/tests/) (10), Next.js ve Docker derlemeleri geçti. npm audit bulgu bildirmedi. [Playwright](../frontend/e2e/) ile yerel üretim imajında 20 test geçti. Henüz uygulama ekranı olmayan kontrolleri [ayrı test görünümünde](../frontend/e2e/controls.tsx) aynı CSS ile sınadık. Üretime test rotası eklenmedi.
- **Erişilebilirlik** — İki temada axe-core ihlal bildirmedi. Diyalog arkasındaki olası odak noktaları klavyeyle ve tek tek odaklanma denemeleriyle kontrol edildi. En düşük kontrast metinde 5,74∶1 ve düğme yazısında 7,70∶1. 320–1440 CSS px, eşiklerin iki yanı, %200 metin, K7 metin aralıkları, azaltılmış hareket ve zorlanmış renkler sınandı. Daralan ekranda odak kaybı ve ekran çentiğinin diyalog ile geçiş bağlantısını örtmesi giderildi.
- **Açık kontroller** — Sanal klavye, güvenli alan ve %400 yakınlaştırma Chromium'da eşdeğer ekran ölçüleriyle sınandı. Gerçek mobil cihaz, tarayıcıda elle yakınlaştırma, VoiceOver/Safari ve NVDA/Firefox kontrolleri pilot öncesinde tamamlanmalı. K6–K7 için tam uygunluk henüz doğrulanmadı.
- **Ayrı çalışma** — [Node.js 26 geçişi](PLAN.md#nodejs-26-geçişi) ayrı kalıyor.

**14 Aralık 2026 · Faz 2 öncesi sürümler korundu**

- **Karar** — [Dependabot](../.github/dependabot.yml) kurallarına Docker için `node`, npm için `@types/node` ana sürüm istisnaları eklendi. Minor ve patch önerileri açık. Paketler ve imaj sürümleri değişmedi.
- **Doğrulama** — YAML kontrolü önce iki eksik kuralı yakaladı, ardından geçti. Yerel ortam, Docker, CI ve kilit dosyasındaki tipler 24 serisinde. Beş CI testi geçti.
- **Sonraki adım** — Faz 2’ye mevcut sürümlerle devam et. [Node.js 26 geçişini](PLAN.md#nodejs-26-geçişi) daha sonra tek PR’da yap. Ayrı sürüm PR’ları birleştirilmedi. Yeni kuralların GitHub’da uygulanması varsayılan dala ulaşmasını bekliyor.

**14 Aralık 2026 · Faz 1 sonrası Dependabot ayarı**

- **Karar** — [Dependabot](../.github/dependabot.yml) yapılandırmasında yalnızca TypeScript ve PostgreSQL ana sürüm önerileri kapatıldı. Minor ve patch güncellemeleri açık. [PR #4](https://github.com/MustafaKocamann/ElseForm/pull/4) TypeScript 7 ile typescript-eslint uyumsuzluğunu, [PR #1](https://github.com/MustafaKocamann/ElseForm/pull/1) PostgreSQL 19 ile veri dizini uyumsuzluğunu gösterdi.
- **Doğrulama** — Yerel YAML kontrolü değişiklik öncesinde iki eksik kuralı yakaladı. Sonrasında yalnızca bu iki paket için ana sürümlerin dışlandığı ve diğer ayarların korunduğu doğrulandı. Beş CI testi geçti.
- **Açık konu** — Açık PR’lar değiştirilmedi. Yeni ayarın GitHub’da uygulanması varsayılan dala ulaşmasını bekliyor. TypeScript geçişinden önce lint uyumluluğunu, PostgreSQL geçişinden önce veri taşıma ve geri yüklemeyi doğrula.

**14 Aralık 2026 · Faz 1 yerelde tamamlandı**

- **Tamamlanan iş** — Python dosyaları ayrı commit ile taşındı. `backend/` içinde FastAPI, SQLAlchemy, Psycopg 3 ve Alembic kuruldu. `frontend/` içinde Next.js App Router, aynı origin üzerinden `/api` yönlendirmesi ve sağlık durumu sayfası hazır.
- **Karar** — Yerel Python 3.13 ve Node.js 24 serileri korunuyor. Testler ve Compose aynı PostgreSQL 17 imajını kullanıyor. FastAPI TestClient için Starlette’in önerdiği HTTPX 2 seçildi.
- **Doğrulama** — `uv sync --frozen`, Ruff, ty, pytest (3 test) ve `uv audit --locked` geçti. Testcontainers ile boş PostgreSQL üzerinde Alembic ve sağlık kontrolünün 200/503 yanıtları sınandı. ESLint, Prettier, TypeScript, Vitest (2 test) ve Next.js derlemesi geçti.
- **Ortam** — İki Dockerfile, `compose.yaml` ve `.env.example` ile üç servis kuruldu. Web ve API yalnız yerel makineye açılıyor. PostgreSQL verileri volume’da kalıyor. [README](../README.md) ve [PLAN](PLAN.md) kurulum ve test sırasını gösteriyor.
- **Entegrasyon** — Compose yapılandırması, üç sağlık kontrolü, Alembic CLI ve temiz `npm ci` kurulumu geçti. Playwright (2 test) Chromium’da aynı origin yanıtını ve kesinti mesajını doğruladı. Yerel PostgreSQL durdurulunca web üzerinden 503, yeniden başlatılınca 200 alındı. Uygulama tablosu veya önceki migration henüz yok.
- **CI** — [İş akışı](../.github/workflows/ci.yml), [yol ve sonuç kontrolleri](../.github/ci.py) ve [Dependabot](../.github/dependabot.yml) eklendi. actionlint, YAML ve 5 CI testi geçti. Zorunlu işin eksik, atlanmış, iptal edilmiş veya başarısız olduğu durumlar yerelde sınandı.
- **Güvenlik** — Gitleaks ve npm audit bulgu bildirmedi. İlk imaj taramasındaki bulgular nedeniyle Alpine tabanına geçildi ve kurulum araçları çalışan imajlardan çıkarıldı. Trivy son iki uygulama imajında yüksek veya kritik bulgu bildirmedi. Alpine 3.25 sürümünün destek sonu listesinde bulunmadığı uyarısını verdi.
- **Açık konu** — GitHub API, `main` dalının korumasız olduğunu gösterdi. Push ve PR yapılmadı. Gerçek GitHub Actions çalışması ve `CI result` kontrolünün birleştirmeyi engellemesi yerelde doğrulanamaz. Dal kuralı değiştirilmedi.
- **Sonraki adım** — İlk PR’da CI sonuçlarını kontrol et. Faz 2’de yerel fontların lisansını, Türkçe glifleri ve aktarım boyutunu doğrula.

**13 Aralık 2026 · PoC geliştirme planı hazır**

- **Tamamlanan iş** — [PLAN.md](PLAN.md) beş fazın dosyalarını, bağımlılıklarını, paralel işleri, testleri ve geri alma adımlarını tanımlar. [TECH_STACK.md §6](TECH_STACK.md) artık aynı plana yönlendirir. Bu kayıtla birlikte yalnızca üç belge değişti. Uygulama geliştirmesine başlanmadı.
- **Karar** — Temel kullanıcı akışını kart oluşturma ve inceleme süreçlerini beklemeden doğrulamak için Faz 3A’da örnek veriler kullanılacak. Tarayıcı ve erişilebilirlik kontrolleri geçince Faz 3B’de gerçek davet, oturum, API ve PostgreSQL bağlanacak. K10 Faz 5’te kalacak.
- **Doğrulama** — Yerel bağlantılar, dosya taşıma sırası, R1–R8 ve K1–K10 eşlemeleri ile belge farkları kontrol edildi. Çalışan uygulama gerektiren testler henüz yapılmadı.
- **Açık kararlar** — Sürümler ve yerel fontların lisans, Türkçe glif ve boyut doğrulaması ilk iki fazda ele alınacak. Fotoğrafa özgü bilgi, arşiv erişimi ve saklama, güvenlik nedeniyle kapatma ve bildirim için [ürün tasarımı §D4](design/PRODUCT_DESIGN_SPEC.md) geçerli.
- **Sonraki adım** — Ayrı bir geliştirme talebiyle Faz 1’e başla. Önce yerel ortam ve CI için uyumlu sürümleri doğrula.

13 Aralık 2026 — [TESTING.md](TESTING.md) içinde gereksinimlere göre çözüm seçme, eksik birim testlerini ekleme, mevcut testleri koruma ve sorunları bildirme kuralları netleştirildi. Belge bağlantıları ve tutarlılık kontrol edildi. Faz 1 planı değişmedi.

13 Aralık 2026 — [DESIGN.md](../DESIGN.md) denetimindeki sekiz bulgu giderildi. İnceleme, erişim kaybı, belirsiz gönderim, düğme geçişi, URL filtresi ve taslak fotoğrafı kuralları netleşti. Deneme satırının sırası ve koyu tema açıklaması düzeltildi. YAML ve K1–K10 matrisi değişmedi.

13 Aralık 2026 — Deneme Defteri onaylandı. [DESIGN.md](../DESIGN.md) görsel değerlerin tek kaynağı oldu. [Görsel referans](design/atmospheric-glass.md), [AGENTS.md](../AGENTS.md) ve ürün tasarımı eşitlendi.

13 Aralık 2026 — [Ürün tasarım spesifikasyonu](design/PRODUCT_DESIGN_SPEC.md) hazırlandı. [INTENT](INTENT.md) içindeki fotoğraf sorusu SPEC R2 ile eşitlendi.

13 Aralık 2026 — [AGENTS.md](../AGENTS.md) içinde Skill Usage Policy tanımlandı. Örnek skill adları yerel katalogla karşılaştırıldı. [CODE_STANDARDS.md](CODE_STANDARDS.md) artık mevcut ve incelendi.

13 Aralık 2026 — [TESTING.md](TESTING.md) oluşturuldu. Yerelde risk bazlı testler, PR’da zorunlu CI ve pilot sayım sınırları tanımlandı. Paket komutları ve CI kurulumu bekliyor.

13 Aralık 2026 — [TECH_STACK.md](TECH_STACK.md) onaylandı. Yerel Docker Compose, Next.js, FastAPI ve PostgreSQL seçildi. Pilot sağlayıcısı, bütçe, arşiv erişimi ve saklama süreleri açık. LangGraph, observability ve AI evaluation ertelendi.

13 Aralık 2026 — AGENTS.md sadeleştirildi. Görev bazlı belge rehberi ve bu durum kaydı oluşturuldu.
