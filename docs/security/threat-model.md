# ElseForm tehdit modeli

**14 Aralık 2026 · Yerel PoC, Faz 3A–3B.** Başlıca riskler, ele geçirilen davetle mevcut hesaba giriş ve başka bir üyenin özel kayıtlarının açığa çıkmasıdır. Model anonim ziyaretçiyi, kötü niyetli üyeyi ve yanlış yapılandırılmış işletim ortamını dikkate alır.

## Güven sınırları ve hassas veri akışları

- **Tarayıcı → Next.js → FastAPI.** [Web katmanı](../../frontend/next.config.ts) `/api/*` isteklerini iletir. [Sunucu tarafında ilk yükleme](../../frontend/lib/session.ts) oturum çerezini API’ye, kişisel sorgu sonucunu ve CSRF değerini tarayıcıya taşır. İstemciye güvenilmez. Yetkiyi her korumalı istekte [API](../../backend/app/auth.py) belirler.
- **API → PostgreSQL ve fotoğraf dizini.** Veritabanı davet ve oturum belirteçlerinin SHA-256 özetlerini, CSRF değerini, adları, özel kayıtları ve denemeleri saklar. [Yayımlanmış kartların](../../backend/app/routers/cards.py) fotoğrafları, deneme sonuçları, notları ve yazar adları oturum açmış üyelere görünür. Kaydedilenler ve kişisel durum işaretleri yalnız ilgili hesaba aittir.
- **Yerel makine → servisler.** [Compose](../../compose.yaml) web ve API portlarını yerel makineye bağlar. PostgreSQL portunu dışarı açmaz. Makineye, konteyner ağına, ortam sırlarına ve kalıcı diske erişen işletmenlere güvenilir.

## Saldırı yüzeyleri ve mevcut kontroller

| Güvenilmeyen girdi | Tehdit ve etkisi | Kodun uyguladığı kontrol |
| --- | --- | --- |
| [Davet](../../frontend/components/auth/InviteGate.tsx) bağlantısı, belirteç ve görünen ad | Daveti ilk kullanan kişi bağlı hesabı açabilir. Görünen ad kimliği kanıtlamaz. | İstemci URL parçasını geçmişten kaldırır ve açık kabulde POST gövdesiyle gönderir. [API](../../backend/app/routers/invites.py) Origin, süre ve tek kullanımı denetler, davet satırını kilitler. |
| Çerez, Origin ve CSRF başlıkları | Oturumun çalınması veya üye adına yazma | Sunucu oturumu 24 saat geçerlidir. Çerez HttpOnly ve SameSite=Strict kullanır. Secure, HTTPS olarak ayarlanmış `WEB_ORIGIN` değerine bağlıdır. Oturumlu yazmalarda Origin ve oturuma bağlı CSRF zorunludur. |
| Kart kimliği, kategori, sayfalama imleci, depodaki fotoğraf anahtarı | Yayın dışı içeriğe, başka hesabın [kayıtlarına](../../backend/app/services/bookmarks.py) veya dizin dışı dosyalara erişim | [Sorgular](../../backend/app/services/cards.py) yayın durumunu ve özel kayıtlarda oturum sahibini esas alır. İmleç yalnız sayfalama içindir. Çözümlenen fotoğraf yolu doğrudan izinli dizindeki bir WebP dosyasını göstermelidir. |
| [Deneme](../../backend/app/services/trials.py) sonucu, notu ve istek UUID’si | Yinelenen yazma veya notta kişisel bilgi paylaşımı | [Şema](../../backend/app/schemas.py) sonucu sınırlar, kırpılmış notta 1–500 karakter arar. Aynı hesap ve istek kimliğiyle farklı içerik 409 döndürür. Uzunluk kontrolü hassas bilgiyi ayıklamaz. |
| Hesap değişimi ve eski sekmeler | Önceki hesabın verisinin ekranda kalması | [API](../../backend/app/main.py) yanıtları `private, no-store` olarak işaretler. [İstemci](../../frontend/app/providers.tsx) oturum değişikliği bildiriminde istekleri iptal eder ve sorgu önbelleğini temizler. |

## Ayrıcalıklı işlemler ve pilot öncesi açıklar

1. **Hesap erişimi.** Davet üretimi, hesapla eşleme ve teslim yetkisini sınırla. [Test aracı](../../backend/tests/seed.py) mevcut hesaba davet üretebilir ve belirteci çıktıya yazar. Yalnız izole test verisiyle çalıştır. Pilot için HTTPS, doğru Origin, oturum iptali ve günlüklerde belirteç, çerez ve notların gizlendiğini doğrula.
2. **Veri bütünlüğü.** Migration, yayın durumu değişikliği ve fotoğraf dizinine yazma tüm üyeleri etkileyebilir. [API bağlantısı](../../backend/app/config.py) Compose ile aynı PostgreSQL başlangıç rolünü kullanır. Pilot öncesi çalışma rolünün yetkilerini ve yedek erişimini incele. [Arşiv erişimi, saklama ve kalıcı silme](../SPEC.md) henüz açık kararlardır.
3. **Kullanılabilirlik.** Oturumsuz davet kabulü ve veritabanına sorgu gönderen `/api/health` yoğun isteklerle kaynak tüketebilir. Uygulama katmanında hız sınırı, davet belirteci ve ad için şemada üst uzunluk sınırı görünmüyor. Pilot girişinde istek boyutu ve hız sınırlarını doğrula.

**Kapsam sınırı.** Kart yükleme, moderasyon ve [ajan belleği](../agent/memory_architecture_spec.md) mevcut API akışlarında yer almıyor. Devreye alınırken taslakların ve izinsiz kişisel verilerin modele veya dizine aktarılması ayrıca değerlendirilmeli.
