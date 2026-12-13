# ElseForm | Teknoloji kararları

**TECH_STACK.md · v1.0 · 13 Aralık 2026**  
**Kapsam** — Davetli, mobil web öncelikli PoC. Bu belge teknoloji seçimini kaydeder. Kurulum durumu ve açık işler [STATUS.md](STATUS.md) içindedir.

## 1. Onaylanan kararlar

| Karar | Seçim | Gerekçe ve maliyet |
|---|---|---|
| B · Uygulama | Next.js + FastAPI | Etkileşimli web deneyimi ve Python tabanlı iş kuralları. İki çalışma ortamı ve aralarında bir HTTP sözleşmesi yönetilir. |
| D · Veri ve altyapı | Yerel Docker Compose + PostgreSQL | Geliştirici ve CI aynı veritabanı davranışını sınar. Bulut sağlayıcısı seçimi ertelenir. |
| A · CI | GitHub Actions | Pull request kontrolleri ekipte aynı şekilde çalışır. Dağıtım yetkisi verilmez. |
| B · Kalite | Risk bazlı yerel testler ve zorunlu CI | Değişen davranış hızlı sınanır. Birleşmeden önce kritik akışlar korunur. |
| D · Dağıtım | Önce yerel çalışma, pilot öncesi ortam kararı | Kullanıcı erişimi, veri saklama ve maliyet netleşmeden ücretli altyapı kurulmaz. |

**Sınır** — PoC’de iki uygulama süreci, tek modüler backend, tek PostgreSQL veritabanı ve özel görsel deposu vardır. LangGraph, observability ve AI evaluation araçları ilk kuruluma girmez.

## 2. İstek ve veri akışı

```mermaid
flowchart TD
    U["Tarayıcı"] -->|İlk sayfa| N["Next.js App Router"]
    N -->|Oturumlu sunucu isteği| F["FastAPI"]
    U -->|Etkileşimler /api| F
    F --> S["Uygulama servisleri"]
    S --> P[("PostgreSQL")]
    S --> O["Özel görsel deposu"]
```

- **İlk açılış** — Next.js, gereken veriyi FastAPI’den oturum bağlamıyla alır. İlk HTML ve TanStack Query önbelleği aynı sonucu kullanır. Tarayıcı aynı sorguyu açılışta tekrarlamaz. Sunucular arası istek yine vardır.
- **Etkileşim** — Tarayıcı aynı origin üzerindeki `/api` yolunu kullanır. Yerelde bu yol FastAPI’ye yönlendirilir. Next.js içinde ikinci bir iş kuralları katmanı veya ayrı BFF kurulmaz.
- **Sahiplik** — Kimlik, nesne erişimi, doğrulama, moderasyon ve yazma işlemleri FastAPI’ye aittir. Next.js veri tabanına doğrudan bağlanmaz. Her sunucu isteği kendi kullanıcı bağlamını taşır. Kişiye özel yanıtlar ortak cache’e girmez.
- **API sözleşmesi** — FastAPI ve Pydantic’in ürettiği OpenAPI şeması HTTP sözleşmesinin kaynağıdır. TypeScript tiplerini bu şemadan üretmek önerilir. Zod form geri bildirimi sağlar. Kritik kurallar backend ve veritabanında doğrulanır.

## 3. PoC teknoloji matrisi

| Alan | Seçilen araçlar | Kullanım sınırı |
|---|---|---|
| Web | Next.js App Router, React, TypeScript, Node.js, npm | İlk sayfa sunucuda, etkileşimler gerekli istemci bileşenlerinde. |
| Arayüz | Tailwind CSS, shadcn/ui, Radix UI, Motion for React | Gerekli bileşenleri ekle. Overlay için odak yönetimini ve azaltılmış hareket tercihini koru. |
| Durum ve form | TanStack Query, React Hook Form, Zod | Sunucu verisi sorgu önbelleğinde, filtre URL’de, form durumu yerelde. Redux veya Zustand başlangıçta yok. |
| API | Python, uv, FastAPI, Pydantic, Uvicorn | Tek backend içinde davet, kart, deneme, kayıt ve moderasyon modülleri. |
| Veri | PostgreSQL, SQLAlchemy, Psycopg 3, Alembic | İşlem sınırları uygulama servislerinde. Şema değişiklikleri gözden geçirilmiş migration ile yapılır. |
| Görsel | Pillow, özel dosya deposu | Biçim, boyut ve görsel içeriği doğrulanır. Konum bilgisi temizlenir. Veritabanında nesne anahtarı saklanır. |
| Yerel ortam | Docker, Docker Compose | Web, API ve PostgreSQL. Görseller için API’ye bağlı özel volume başlangıç önerisidir. Pilot öncesi S3 uyumlu depolama sağlayıcısı değerlendirilir. |
| Otomasyon | GitHub Actions | Kod, veri, güvenlik ve davranış kontrolleri. Otomatik production deployment yok. |

### Oturum ve erişim

Davet tek kullanımlık ve sürelidir. Kullanıcı kimliği kalıcıdır. Önerilen uygulama FastAPI’nin yönettiği sunucu oturumu ve HttpOnly çerezdir. Pilot ortamında HTTPS ve Secure çerez kullanılır. Durum değiştiren isteklerde CSRF koruması uygulanır. İstemciden gelen kullanıcı kimliği yetki kanıtı sayılmaz. Auth.js ile ikinci bir oturum sistemi kurulmaz. Google ile giriş ileride değerlendirilebilir.

### Bağımlılık ve sürüm politikası

- Önerilen dizinler `backend/` ve `frontend/`. Python için `pyproject.toml` ve `uv.lock`, web için `package.json` ve `package-lock.json` esas alınır.
- Başlangıçta desteklenen uyumlu Python, Node.js ve PostgreSQL sürümlerini seç. Runtime sürümlerini yerel ortam ve CI’da eşleştir. Lock dosyalarını repoya dahil et.
- Yeni bağımlılık için çözdüğü problemi ve mevcut araçların neden yetmediğini belirt. Geliştirme bağımlılıklarını çalışma ortamından ayır.

## 4. Risk bazlı kalite kontrolleri

| Değişiklik | Araçlar | ElseForm kabul örneği |
|---|---|---|
| Python iş kuralları | Ruff check + format, ty, pytest, Hypothesis | Aynı gönderim iki kayıt oluşturmaz. Yeni deneme ayrı tutulur. |
| API ve yetki | HTTPX, pytest, gerektiğinde pytest-asyncio | Kullanıcı başkasının özel kayıtlarını okuyamaz. Yazar kendi kartını onaylayamaz. |
| Şema ve veri | Alembic, Testcontainers ile gerçek PostgreSQL | Boş veritabanına ve önceki şemaya migration uygulanır. Eş zamanlı arşiv ve deneme sınanır. |
| Web | ESLint, Prettier, tsc, Vitest, React Testing Library | Hızlı filtre geçişinde eski yanıt son seçimi bozamaz. |
| Kritik kullanıcı akışı | Playwright, axe-core ve manuel klavye kontrolü | Davet → keşif → kaydetme → deneme. Overlay kapanınca odak ve liste konumu korunur. |
| Bağımlılık ve sırlar | npm audit, uv audit, Gitleaks, Dependabot | Lock değişiklikleri ve sızan sırlar kontrol edilir. Seçilen uv sürümünde audit yoksa pip-audit kullanılır. |
| Uygulama ve imaj | Ruff S kuralları, Trivy | Python güvenlik kontrolleri ve oluşturulan container imajlarının taranması. |

**Yerel çalışma** — Yalnız etkilenen kontrolleri çalıştır. Örneğin salt Markdown değişikliği web build’i gerektirmez. Komutları ilgili paket yapılandırmalarından doğrula.

**Pull request** — GitHub Actions değişen yolları belirler. İlgili lint, format, tip, test ve build işlerini çalıştırır. API değişikliğinde iki tarafın sözleşmesini, migration değişikliğinde PostgreSQL’i, kritik akış değişikliğinde E2E’yi doğrular. Sır taraması her PR’da çalışır. Zorunlu sonuç işi beklenen bir kontrol başarısız veya eksikse birleşmeyi engellemelidir. Bunun için repo kuralı ayrıca yapılandırılır.

**Pilot öncesi** — Kritik akışların tamamını, yetki sınırlarını, migration ve geri yükleme prosedürünü doğrula. Testler çalışmadan başarı beyan etme. Şu anda çalıştırılabilir proje scriptleri ve CI kurulumu bu belgenin kapsamı dışındadır.

## 5. Ertelenen kararlar ve geçiş koşulları

| Bileşen | Ne zaman tekrar ele alınacak? |
|---|---|
| LangGraph ve PostgreSQL checkpointer | Temel PoC doğrulanınca agent akışları için. Checkpoint saklama ve silme politikası belirlenmeden kalıcı sohbet kaydı açılmaz. |
| LangSmith, Arize Phoenix ve AI evaluation | Agent prototipi, örnek soru kümesi ve veri paylaşım sınırları hazır olduğunda. |
| Prometheus, Grafana, OpenTelemetry, Sentry | Pilot sonrasında somut operasyonel ihtiyaç çıktığında. PoC’de SDK, exporter veya dashboard kurulmaz. |
| Redis, görev kuyruğu, ayrı worker | Ölçülen cache ihtiyacı veya isteğin dışında yürütülmesi gereken güvenilir bir iş oluştuğunda. |
| pgvector veya ayrı vektör deposu | PostgreSQL metin araması yeterli sonuç vermediğinde. |
| k6, Lighthouse CI, ileri güvenlik taramaları | Somut kapasite, performans veya risk gereksinimi belirlendiğinde. |

**Pilot ölçümü korunur.** SPEC §5’teki 14 gün, 30 aktif kullanıcı, 10 benzersiz bağımsız deneyen ve 5 farklı kart mevcut PostgreSQL kayıtlarından hesaplanır. Dönüşüm oranı raporlanır. Ayrı bir gözlemleme platformu veya model değerlendirme sistemi gerekmez.

## 6. Uygulama sırası

1. Repo düzeni, sürümler, lock dosyaları, yerel Compose ve ilk zorunlu CI kontrolü.
2. PostgreSQL migration, davetli oturum, yetkilendirme ve özel görsel yükleme.
3. Kart oluşturma, manuel güvenlik incelemesi ve ilk SSR akışı.
4. Kaydetme, deneme, arşivleme ve pilot sayımının uçtan uca doğrulanması.
5. Pilot öncesinde sağlayıcı, bütçe, HTTPS, yedekleme ve erişim kararları.

**İlgili belgeler** — [Ürün](SPEC.md) · [Veri](data/architecture_spec.md) · [İstemci](client/client_architecture_spec.md) · [Agent](agent/memory_architecture_spec.md)

**Teknik referanslar** — [Next.js](https://nextjs.org/docs/app/getting-started/server-and-client-components) · [FastAPI](https://fastapi.tiangolo.com/features/) · [uv](https://docs.astral.sh/uv/reference/cli/) · [LangGraph](https://docs.langchain.com/oss/python/langgraph/add-memory)
