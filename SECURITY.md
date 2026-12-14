# ElseForm güvenlik politikası

Bu politika davetli PoC’nin Next.js istemcisini, FastAPI hizmetini, PostgreSQL verilerini, fotoğrafları ve bunları işleyen test ve işletim araçlarını kapsar. [Tehdit modeli](docs/security/threat-model.md) mevcut kontrolleri ve doğrulanmamış varsayımları açıklar. Aşağıdaki kurallar değişiklikleri değerlendirmek içindir. [Faz 4 ve pilot koşulları](docs/PLAN.md) ilgili akış açılmadan önce doğrulanmalıdır.

## Güvenlik bulgusu bildirme

Depoda henüz doğrulanmış bir özel bildirim adresi yok. Depoda **Report a vulnerability** seçeneği görünüyorsa onu kullanın. Aksi halde proje sahibinden veya pilot sorumlusundan özel kanal isteyin. Yalnızca herkese açık iletişim mümkünse sadece kanal talebini paylaşın. Açık issue, PR veya commit içine bulgu ayrıntısı, gerçek davet, oturum bilgisi veya katılımcı verisi koymayın.

Etkilenen sürümü veya commit’i, ortamı, gereken rolü, beklenen ve gözlenen davranışı, olası etkiyi ve varsa sentetik verilerle elde edilmiş asgari kanıtı iletin. Şüpheyi doğrulanmış etkiden ayırın. Başkasının verisi görünürse durun, veriyi kopyalamadan bildirin. Doğrulamayı kendi izole test ortamınız ve sentetik hesaplarınızla sınırlayın.

**Raporlanabilir bulgular** arasında aşağıdaki değişmezlerin ihlali, yetkisiz işlem, gizli bilgi sızıntısı, güvenilmeyen içeriğin kod olarak çalışması, ölçüm bütünlüğünün bozulması ve hizmeti etkileyen kaynak tüketimi bulunur. Bağımlılık bildiriminde etkilenen bileşeni ve ElseForm’daki kullanımını belirtin. Zarar oluşmasını beklemeyin.

Yayımlanmış deneme notunun diğer üyelere görünmesi ve aynı hesaba yeni davetle dönülmesi beklenen davranışlardır. Tehlikeli içerik için pilot sorumlusuna kart kimliğini özel olarak iletin. Yayın veya erişim kuralı da ihlal edilmişse ayrıca güvenlik bulgusu bildirin.

## Güvenlik değişmezleri

### Kimlik doğrulama ve oturum

- [Davet](backend/app/routers/invites.py) süreli ve tek kullanımlıdır. Önizleme daveti tüketmez. Açık kabulde sunucu Origin’i, süreyi ve kullanım durumunu denetler. Hesap bağlama ve tüketim tek işlemde gerçekleşir. Görünen ad kimlik kanıtı değildir. Mevcut hesaba erişim veren daveti yalnız yetkili sorumlu doğru alıcıya özel olarak teslim eder.
- Davet belirteci URL parçasından okunup geçmişten kaldırılır. Sorgu dizesine taşınmaz. Davet ve oturum belirteçlerinin yalnız özetleri veritabanında tutulur.
- [Sunucu](backend/app/auth.py) her korumalı istekte geçerli oturumdan kullanıcıyı belirler. Oturumlu yazmalarda beklenen Origin ve oturuma bağlı CSRF değeri zorunludur. Çerez HttpOnly ve SameSite=Strict kullanır. Pilotta HTTPS, doğru `WEB_ORIGIN` ve Secure zorunludur.
- Yerel oturum süresi 24 saattir. Yeni kabul yalnız istekte sunulan eski oturumu siler. Diğer cihazların iptali ve pilot süresi ayrıca karara bağlanmalıdır. Hesap değişiminde eski yanıtlar ve özel önbellek yeni hesaba gösterilmez.

### Yetkilendirme ve bütünlük

- Tarayıcı, Next.js ve doğrudan API çağrıları aynı nesne erişim kurallarına tabidir. Kimlik, rol veya sahiplik istemciden alınmaz. Sunucu yetkiyi doğrulayamazsa işlemi reddeder. Oturumsuz sağlık denetimi yalnız hizmet durumunu verir.
- [Üye okuma yolları](backend/app/routers/cards.py) yalnız yayındaki kartları ve bağlı fotoğraf, deneme, sonuç ve yazar bilgilerini gösterir. Liste, detay, geçmiş ve doğrudan dosya erişiminde aynı yayın kuralı geçerlidir. Kaydedilenler ve kişisel durum işaretleri yalnız oturum sahibine aittir.
- [Kaydetme](backend/app/services/bookmarks.py) ve [deneme](backend/app/services/trials.py) yazılırken yayın durumu aynı işlemde yeniden denetlenir. Kaydetme kullanıcı ve kart başına tekildir. Denemede aynı kullanıcı ve istek kimliğiyle tekrar, erişim kontrolünden sonra önceki sonucu verir. Farklı içerik 409 ile reddedilir.

### Veri koruma ve girdi doğrulama

- Kişisel yanıtlar ortak önbelleğe girmez. Sırlar, davetler, çerezler, CSRF değerleri, deneyim metinleri ve görseller hata yanıtlarına, günlüklere veya CI çıktılarına taşınmaz. SQL parametrelerini gizlemek tek başına yeterli değildir. Hata gövdeleri ve günlükler ayrı ayrı sınanır.
- Veritabanı, migration, yedek, fotoğraf yazma ve geri yükleme erişimi görevle sınırlanır. Pilot öncesinde etkin yetkiler ve geri yükleme doğrulanır. Arşivleme veriyi silmez. Saklama ve kalıcı silme süreleri henüz kesinleşmemiştir.
- Sunucu [şemaları](backend/app/schemas.py) ve sorgu kurallarıyla kimlikleri, kategori ve sonuç değerlerini, imleci, UUID’yi ve gövdeleri doğrular. İmleç yetki vermez. Deneme notu kırpıldıktan sonra 1–500 karakter olmalıdır. Ad ve not dahil kayıtlı içerik güvenilmeyen metin olarak gösterilir. Pilot öncesi istek boyutu ve hız sınırı ihtiyacı değerlendirilir.
- Fotoğraf okumasında yetki kontrolünden sonra çözümlenen yol izinli dizinde doğrudan bir `.webp` dosyasını göstermelidir. Uzantı kontrolü gerçek dosya türünü kanıtlamaz.

## Faz 4 ve pilot koşulları

- **Taslak ve yükleme.** [Taslaklar](docs/client/client_architecture_spec.md) oturuma ayrılır, hesap değişiminde temizlenir ve analitiğe gönderilmez. Sunucu gerçek dosya türünü ve boyutu doğrular, konum bilgisini siler, dosyayı özel depoya yazar ve sahipsiz dosyaları temizler. Kesin yükleme sınırları açık karardır.
- **İnceleme ve arşiv.** [Yazar kendi kartını onaylayamaz](docs/SPEC.md). İnceleme kararı ve durum birlikte yazılır. Yayımlanan içerik yerinde değiştirilmez. Arşiv yeni kayıt ve denemeyi engeller. Güvenlik nedeniyle kapatma bağlı içerik dahil tüm katılımcı erişimini keser. Arşiv okuma yetkisi ve kapatma yöntemi onay bekler.
- **Ölçüm.** [Pilot sayımı](docs/data/architecture_spec.md) sabit katılımcılarla 14 günlük pencereye sınırlıdır. Başka bir pilot üyesinin yayındaki kartı için yalnız ilk gerçek açılış kaydedilir. Ön yükleme ve test hesapları dışlanır. [Ajan belleği](docs/agent/memory_architecture_spec.md) PoC kapsamı dışındadır.

## Önem derecesi ve bulgunun kapatılması

[Tehdit modelindeki](docs/security/threat-model.md) iki derece olası etkiyi gösterir. Birden fazla etki varsa en yüksek olanı kullanın. Gerekli erişimi, etkilenen hesapları, kanıt düzeyini ve gerçekleşme olasılığını ayrıca kaydedin.

| Derece | Ölçüt | ElseForm örneği |
| --- | --- | --- |
| Yüksek | Hesap, özel veri veya katılımcı güvenliği tehlikede | Başka hesabın kayıtlarını okuma, geçerli davetin günlükte görünmesi, güvenlik nedeniyle kapatılmış içeriğe erişim |
| Orta | Etki az sayıda içerik kaydıyla, sayım doğruluğuyla veya hizmet sürekliliğiyle sınırlı | Aynı denemenin iki kez yazılması, ön yüklemenin pilot sayımına girmesi |

Proje sorumlusu bildirimi özel olarak değerlendirir, etkiyi ve düzeltme sahibini kaydeder. Aktif sızıntıda önce erişimi sınırlar ve etkilenen sırları geçersiz kılar. Düzeltme, [ilgili regresyon testi](docs/TESTING.md) ve gerekiyorsa iki ayrı hesapla erişim kontrolü doğrulandıktan sonra kapatılır. Etkilenen akışın zorunlu kabul kanıtı eksikse pilot açılmaz.

## İstisnalar

- Yerel HTTP yalnız izole geliştirme ve test içindir. [E2E davet aracı](backend/tests/seed.py) belirteci yalnız [izole test ortamında](compose.e2e.yaml) sentetik hesap için üretebilir ve test sürecine aktarabilir. Değer kalıcı günlüklere veya CI artefaktlarına giremez. Bu izinler pilota taşınmaz.
- Diğer sapmalar için uygulamadan önce proje sahibinin açık onayı gerekir. Kapsam, gerekçe, kalan risk, telafi kontrolü, sorumlu, bitiş tarihi ve yeniden doğrulama yöntemi kaydedilir. Süre sonunda kural yeniden uygulanır. İstisna mimari değişiklik onayı veya zorunlu testleri atlama izni vermez.
