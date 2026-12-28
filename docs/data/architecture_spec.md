# ElseForm | 01 · Veri mimarisi

**v0.6 · Veri sözleşmesi**

**Uyumluluk** — SPEC v0.3 · TECH_STACK v1.0 · 01 Veri v0.6 · 02 İstemci v0.7 · 03 Agent ve hafıza v0.6

Bu belge kayıtların kaynağını, sahipliğini ve yaşam döngüsünü tanımlar. İstemci davranışı 02’de, hafıza politikası 03’te tanımlanır.

**Onaylanan kararlar · PoC sonrası** — İzinli davranış sinyalleri için 30 günlük pencere, açık değişikliklerde doğrudan güncelleme ve belirsizlikte soru, Hot Path + Background Processing ve kullanıcı isteğiyle öneri açıklaması.

## Tasarım kuralı

Bir gerçeğin tek yazma kaynağı olsun. Hesaplanabilen bilgiyi sorgula. Kaynaktan geri kazanılamayan olayları, açık kullanıcı kararlarını ve ölçüm için gerekli en küçük geçmişi sakla.

| Soru | Tek kaynak | Ayrı saklanmayacak veri |
|---|---|---|
| Kullanıcı kaç fikir denedi? | Trial üzerindeki farklı card_id değerleri | Profil sayacı, deneme geçmişinin metin özeti |
| En çok hangi kategoriyi kaydetti? | Bookmark ile Card birleşimi | Kalıcı “favori kategori” etiketi |
| Kendi kartını mı denedi? | Trial.user_id ile Card.author_id karşılaştırması | is_self_trial |
| Son görüşü ne? | Kişinin o karttaki en son görünür sonucu | İkinci bir güncel sonuç tablosu |
| Pilot sırasında kim aktifti? | Pilot üyeliği ve ilk uygun görüntüleme | is_active, dönüşüm yüzdesi |
| Artık bu öneriyi istemiyor mu? | Kullanıcının açık tercih değişikliği | Geçmiş tıklamalardan çıkarılan kesin hüküm |

**İstisna** — Bir kartın ilk yayın zamanı ve o sırada geçerli pilot üyeliği geçmişe ait gerçeklerdir. Bugünkü kart durumu veya kullanıcı rolü bunları geri getiremez. Yavaş bir sorgu ölçülmeden sayaç, materialized view veya ikinci bir veri deposu eklenmez.

## 1. İki aşama, tek veri kaynağı

**PoC** — FastAPI, SQLAlchemy ve Psycopg 3 üzerinden tek PostgreSQL veritabanına erişir. Alembic şemayı yönetir. Özel görsel deposuna yalnız backend erişir. Next.js veriyi FastAPI üzerinden alır. Davet, kart, inceleme, deneme, kaydetme ve pilot ölçümü aynı backend içindedir. Akış yayın tarihine göre sıralanır.

**PoC doğrulanınca** — Soru yanıtlama ve topluluk kartı önerileri için kullanıcı profili, izinler, davranış olayları ve hafıza eklenir. İlk sürümde metin araması ve SQL yeterliliği örnek sorgularla sınanır. Ayrı vektör deposu ve Redis başlangıç bağımlılığı değildir.

## 2. PoC kayıtları

Her tabloda aksi belirtilmedikçe birincil anahtar `id` ve sunucunun ürettiği UTC zamanı bulunur. İlişkiler yabancı anahtarla korunur. Sahiplik oturumdan belirlenir.

| Kayıt | Kaynak ve alanlar | Kural |
|---|---|---|
| User / Invite | Davet kabulünde görünen ad, rol ve kullanıcı kimliği. Davette token özeti, son geçerlilik, kullanım zamanı ve kullanıcı bağlantısı | Kullanım ve hesap bağlama aynı işlemde. Yeni erişim bağlantısı aynı hesabı açar. |
| Pilot | id, starts_at. Bitiş başlangıçtan tam 336 saat sonradır ve saklanmaz. | Zaman aralığı başlangıç dahil, bitiş hariçtir. Başlangıç sonradan değiştirilmez. Aynı anda en çok bir pilot açıktır. |
| PilotMember | pilot_id, user_id | Bileşik anahtar. Pilotla aynı işlemde yazılır ve sabit kalır. İşletmen test hesaplarını dışlar. |
| Card | Yazar, request_id, kategori, başlık, farklılık, malzeme, adımlar, süre, görsel anahtarı, özgün dosya özeti, eşdeğerlik beyanı, alternatif metin, durum, gönderim numarası, son yeniden gönderimde dosya olup olmadığı, yayın ve arşiv zamanı | Food veya Life Hacks. Malzeme ve süre opsiyonel. Görsel zorunlu. |
| Review | Kart, gönderim numarası, inceleyen, karar (`approved`, `rejected`, `closed`), gerekçe, zaman | Kendi kartına onay veya ret verilemez. Bir gönderimde en çok bir onay veya ret, bir kartta en çok bir kapatma bulunur. Gerekçe onayda boş, diğerlerinde 1–500 karakterdir. Karar ve durum birlikte yazılır. |
| Trial | Kart, deneyen, sonuç, not, request_id ve isteğe bağlı fotoğraf anahtarı, açıklama, eşdeğerlik beyanı, özgün dosya özeti | Sonuç positive, mixed veya negative. İki gönderim yolu kullanıcı ve request_id tekilliğini paylaşır. |
| Bookmark | Kullanıcı, kart, kayıt zamanı | Kullanıcı ve kart çifti benzersiz. Kaldırınca yalnızca bu ilişki silinir. |
| CardView | pilot_id, user_id, card_id, first_viewed_at | Pilot, kullanıcı ve kart başına ilk gerçek detay açılışı. Bileşik anahtar. Tekrarda yeni satır yok, ilk zaman değişmez. Ön yükleme ve kendi kartı hariç. Üyeliğe yabancı anahtarla bağlıdır, üye olmayan için satır yazılamaz. |

### Yazma ve okuma

4B.2’de `0002` yalnız cards tablosuna `photo_alt` (350 karakter), `photo_equivalent` ve `photo_sha256` (32 bayt) ekler. Eski satırlarda üçü de NULL kalır. Uygulama geri alınırsa sütunlar korunur. Yeni kartta beyan, özgün baytların özeti ve WebP anahtarı tek işlemde kaydedilir. Özet satırla silinir, API’ye çıkmaz. Aynı yazar ve request_id için eksik veya farklı özet 409 üretir.

Yarışı kaybeden işlem kesin geri alma sonrası yalnız kendi dosyasını yeni işlemde denetleyerek temizler. Belirsiz sonuçta 503 döner ve dosya [bakıma](../../README.md#özel-fotoğraf-deposu) kalır.

4B.3’te [0003](../../backend/migrations/versions/0003_trial_photo.py) aynı üç alanı denemeye ekler. Kullanıcı oturumdan alınır. İki POST yolunda da önce hedefin yayında olduğu paylaşımlı kilitle doğrulanır. Özgün dosya baytları, beyan ve kırpılmış açıklama tekrar kimliğine dahildir. Eski anahtardan özet türetilmez. Bu fotoğraf okunabilir ancak aynı UUID ile tekrarı doğrulanamadığı için 409 döner. Fotoğrafsız denemede dört fotoğraf alanı da NULL kalır. Okumada yayın ve kart-deneme bağı yeniden sorgulanır. Kart yazarı da bu kurala tabidir.

1. Görsel doğrulanır, üst verileri temizlenir ve özel depoya WebP olarak yazılır. Özgün dosya ve adı saklanmaz. Sunucudaki 32 baytlık SHA-256 özeti kart veya deneme satırı silindiğinde silinir. Kesin geri almada yalnız oluşturma kanıtıyla ve iki tabloda referans yoksa anlık silme yapılır. Belirsiz sonuç veya silme hatası [kilitli bakıma](../../README.md#özel-fotoğraf-deposu) kalır.
2. Kart `pending` başlar. İnceleme sonunda `published` veya `rejected` olur. Düzeltilen ret, numarası bir artarak `pending` durumuna döner. Yazar `published` kartı `archived`, inceleyen `published` veya `archived` kartı `closed` yapar. `closed` durumundan çıkış yoktur. Yayından sonra içerik sabit kalır.
3. Kart oluşturma ve deneme gönderiminde (kullanıcı, işlem türü, request_id) isteği tekilleştirir. Aynı içerikle tekrarda önceki işlem sonucu erişim kontrolünden sonra döner. Farklı gövde aynı anahtarla gönderilirse 409 döner. Yeni deneme yeni anahtar alır. Düzeltilmiş kart aynı satırda kalır, `request_id` değişmez ve isteği gönderim numarası tanır. Aynı düzeltmenin tekrarı kartın güncel durumunu, farklı içerik 409 döndürür. Tekrar gönderim yalnızca rejected durumundan pending durumuna geçer. Reddedilen metin ve değiştirilen fotoğraf sonradan gösterilemez. Eski dosyayı [bakım](../../README.md#özel-fotoğraf-deposu) siler. Kaydetme ve kaldırma işlemleri kullanıcı-kart çifti üzerinden istenen son durumu uygular. Her yeni deneme ve kaydetme işleminde yayın durumu aynı işlem içinde doğrulanır.
4. Arşivlenen kart akıştan, kaydedilenlerden, aramadan ve agent önerilerinden çıkar. Geçmiş sonuçlar korunur. Salt okunur erişim yazar, arşivden önce deneyenler ve inceleyenlerle sınırlıdır. Güvenlik nedeniyle kapatma, yazar ve inceleyenler dahil herkesin erişimini keser. [Erişim tablosu](../PLAN.md#who-can-read-what) her durumu listeler.

**Ölçüm sınırı** — 4D’de [0005](../../backend/migrations/versions/0005_pilot.py) yalnız Pilot, PilotMember ve CardView tablolarını ekler ve geri alınmayı reddeder. CardView yalnızca açık pilot penceresinde, pilot üyesi başka bir üyenin yayındaki kartını açtığında oluşur. Uygunluk koşulu ve ilk zaman aynı veritabanı saatini kullanır. Kullanıcı ve kart bazında eksik görüntülemeyi araştırmaya yeterlidir. Tekrar ziyaret ve oturum süresi bu özetten çıkarılamaz. Bu bilinçli kısıt pilotta gereksiz izlemeyi önler. Pilot sonuçları hesaplanırken bugünkü yayın durumu filtrelenmez. Kaynak daha sonra arşivlense veya kapatılsa da olay anındaki geçerlilik korunur. Sayımlar saklanmaz, [rapor](../../backend/app/services/pilot.py) her seferinde Trial ve CardView kayıtlarından hesaplar. Açılışı bulunmayan geçerli deneme eksik görüntüleme olarak listelenir ve doldurulmaz.

**Durum ve geçmiş** — İnceleme kararı ve zamanının kaynağı Review’dur. 4C’den önce yayımlanmış kartların onay kaydı yoktur, [0004](../../backend/migrations/versions/0004_reviews.py) onlara karar uydurmaz. Card.status ve published_at listeleme için aynı işlemde tutulan sınırlı istisnalardır. Ayrı yazma yolu yoktur. Onay, yayın zamanı ve durum uyuşmazsa işlem geri alınır. Güvenlik nedeniyle kapatma arşivden önceliklidir.

**PoC ilişkileri**

```mermaid
erDiagram
    USER ||--o{ CARD : authors
    CARD ||--o{ REVIEW : receives
    USER ||--o{ REVIEW : performs
    USER ||--o{ TRIAL : submits
    CARD ||--o{ TRIAL : receives
    USER ||--o{ BOOKMARK : saves
    CARD ||--o{ BOOKMARK : target
    PILOT ||--o{ PILOT_MEMBER : includes
    USER ||--o{ PILOT_MEMBER : joins
    PILOT_MEMBER ||--o{ CARD_VIEW : opens
    CARD ||--o{ CARD_VIEW : target
```

Önce birincil ve benzersiz anahtarlar, akış için (published_at, id), denemeler için (card_id, user_id, created_at, id) yeterlilik açısından sınanır. CardView bileşik anahtarı pilot_id ile başlar. Ek indeks için gerçek sorgu planı incelenir.

## 3. Agent aşaması · mantıksal ilişkiler

Aşağıdaki öğeler PoC migration kapsamına girmez. Profil ekranı User, izinler ve etkin tercihlerden okunur. Ayrı bir Profile tablosu gerekmez. Konuşma bağlamı oturumla sınırlıdır. İzinli davranış sinyalleri oturumlar arasında kullanılabilir.

```mermaid
erDiagram
    USER ||--o{ CONSENT : controls
    USER ||--o{ SIGNAL : generates
    CARD ||--o{ SIGNAL : concerns
    USER ||--o{ MEMORY : owns
    MEMORY ||--o{ MEMORY_EVENT : changes
```

| Kayıt | Ne saklanır? | Yetkili kaynak |
|---|---|---|
| Consent | user_id, amaç, kapsam, karar, zaman, geri çekme zamanı | Kullanıcının açık eylemi. Hassas bilgi için kayıt bazlı izin. |
| Signal | event_id, user_id, card_id, kind, visible_ms, occurred_at, consent_id | Yalnızca detail_open veya visible_duration. Kullanıcı ve event_id çifti benzersiz. Sunucu user_id değerini oturumdan alır. |
| Thread / Message | Konuşma kapsamındaki çalışma bağlamı | Oturum sona erdiğinde temizlenir. Ayrı bir sohbet geçmişi özelliği onaylanmadıkça kalıcı tablo yok. |
| Memory | owner_id, key, scope, value, source_kind, isteğe bağlı source_ref, sensitivity, consent_id, expires_at, version | Yalnızca yeniden hesaplanamayan açık veya doğrulanmış tercih ve süreli not. Aynı sahip, anahtar ve kapsam için tek güncel değer. |
| MemoryEvent | Kayıt kimliği, işlem, yapan, zaman, sonuç, istek kimliği | Denetim kaydı. Eski veya yeni tercih metni ve fotoğraf içermez. |

**Yaşam döngüsü** — Kullanıcıya ait Trial zaten deneyimin kaynağıdır. İkinci bir episodic kayıt yazılmaz. Davranıştan türeyen adaylar geçicidir. Kullanıcı açıkça doğrularsa beyanın kendisi yeni kaynaktır. Başlangıçta tek kaynak referansı yeterlidir. Çoklu kanıt tablosu ancak birden fazla kaynağı izleme ihtiyacı doğrulanırsa eklenir.

**Sürüm ve unutma** — Güncelleme mevcut sürümle eşleşmelidir. MemoryEvent kaydıyla aynı işlemde tamamlanır. Eski değer geçmişe kopyalanmaz. Silmede kaynak içerikten bağımsız, User.personalization_cutoff_at alanındaki işlem sınırı ilerletilir. Etkilenen eski kaynaklar ve gecikmiş işler tekrar hafıza üretemez. Ayrıntılar 03 §5’tedir.

### Davranış verisinin yaşam döngüsü

- **Yazma** — Kişiselleştirme duraklatıldığında yeni olay alınmaz ve önceki sinyaller okunmaz. Sunucu kişiselleştirme için yalnızca bilinçli, görünür detay açılışını ve istemcinin 02 §4’e göre ölçtüğü görünür süreyi Signal olarak kabul eder. Kullanıcı oturumdan belirlenir, olay zamanı UTC olarak doğrulanır ve olay anında ve yazma anında aynı izin aranır. API ve otomatik sayfalama olayları, ön yüklemeler ve pilot CardView kayıtları kişiselleştirme girdisi değildir. Tekrar gönderim süreyi uzatmaz.
- **Olay sözleşmesi** — `detail_open` yalnızca kullanıcının açık eylemiyle görünür olan kart detayı için bir kez üretilir. `visible_ms` bu olayda boştur. `visible_duration` kesintisiz görünür aralık başına pozitif milisaniyedir. Otomatik sayfalama ve GET tek başına hiçbir olayı üretmez. İstemci ölçümü 02 §4, sinyal yorumu 03 §4 kapsamındadır.
- **Okuma** — Yalnızca geçerli izinle ilişkili ve işlem sınırından yeni olaylar kullanılır. Pencere `now - 30 gün < occurred_at <= now` olarak uygulanır. Süre olay bazındadır. Yeni bir tıklama önceki olayın ömrünü yenilemez.
- **Silme** — Tam 30 gün dolduğunda okuma kesilir. İzin geri alındığında erişim hemen kapanır. Arka plan işi geçersiz olayları ve türetilmiş kopyaları temizler. Yeniden izin verme eski verileri açmaz. Bu kural CardView, Trial, Bookmark ve açık tercihlere otomatik silme süresi getirmez.

**Kaydetme ve deneme kanıtı** — Davranışa dayalı kişiselleştirmede yalnızca erişilebilir, yayındaki kartlara ait mevcut Bookmark ve görünür Trial kayıtları kaynak alınır. Yalnızca güncel izin döneminde, son 30 gün içinde ve işlem sınırından sonra oluşan kayıtlar kullanılır. Bookmark için kaydetme anı, Trial için gönderim anı esas alınır. Kaldırılmış kayıt kullanılmaz. Bu kaynaklardan Signal kopyası üretilmez. Kullanıcının kart yayımlaması ayrıca kişisel ilgi sinyali sayılmaz. `Trial.outcome` aynı denemenin niteliği olarak okunur. Sinyallerin niteliksel sınıfları 03 §4’tedir.

### Taslak izolasyonu

PoC’de taslak istemcide oturum kapsamında tutulur. Sunucu tarafında otomatik kayıt eklendiğinde taslak okuma ve yazma yetkisi sahibinin kart oluşturma akışıyla sınırlıdır. Taslak yazma ve otomatik kayıt, agent veya indeksleme işi üretmez. Arama, embedding ve öneri işlemleri yalnızca yayımlanmış kart içeriğini alır ve çalıştıkları anda yayın durumunu ve geçerli erişim sınırlarını denetler. Taslaklar, inceleme bekleyen ve reddedilen içerikler bu işlemlerin dışında kalır. Taslak içeriği Signal ve Memory kayıtlarına ya da tercih çıkarımına kaynak olamaz.

### Güncelleme ve açıklama sözleşmesi

Açık değişiklik aynı işlemde tercih sürümünü ilerletir. Belirsizlikte yazma yapılmaz. Arka plan işi kaydı değiştirmeden önce izin ve sürümü yeniden denetler. Öneri sırasında kullanılan gerekçe kodları ve kaynak referansları, kullanıcıya bağlı geçici bir `recommendation_id` ile oturumda tutulur. Kalıcı bir gerekçe tablosu oluşturulmaz. İstek anında geçersiz kaynaklar elenir. Agent kuralları 03 §5’te, görünüm 02 §3’tedir. Referans oturum ve kullanıcıyla sınırlıdır. Kart kimliği tek başına açıklamaya erişim sağlamaz.

## 4. Topluluk önerisi için veri sözleşmesi

**Önerilen sayım** — Sadece erişilebilir, yayımlanmış kartlar. Test hesapları ve kart sahibi hariç. Kişi başına son görünür deneme, eşit zamanda sabit kimlik sırasıyla seçilir. Olumlu sayısı bu kümenin alt kümesidir. Kaydedenler mevcut benzersiz Bookmark sahipleridir. İki grup aynı kişiler olmak zorunda değildir. Bu sayım, 14 günlük pilot KPI’larından ayrıdır.

**Görünürlük** — Toplu kaydetme izni kararlaştırılana kadar `save_count` daima null döner. Kişisel `is_saved` alanı bağımsızdır. Önerilen gizlilik eşiği etkinleştirilirse toplam deneyen sayısı beşten az olduğunda `trial_users` ve `positive_users` birlikte gizlenir. Kaydetme sayısı için eşik ayrıca uygulanır. Gizli değer sıfıra çevrilmez. Topluluk sayımı için 30 günlük kişiselleştirme penceresi kullanılmaz.

**Sentetik örnek · mevcut görünürlük politikası**

```json
{"card_id":"c42","title":"Ton balıklı makarna","positive_users":8,"trial_users":10,"save_count":null,"as_of":"2026-12-12T10:00:00Z"}
```

Sayılar ayrı alt sorgularda hesaplanır. Deneme ve kaydetme satırlarını doğrudan birleştirmek sayıları çoğaltabilir. Öneri servisi yanıt öncesi kart erişimini tekrar kontrol eder.

### Örnek sorgu · bir kart için güncel kanıt

Aşağıdaki sorgu sözleşmesinde visible_trials ve visible_bookmarks erişim ve hesap filtrelerinden geçmiş mantıksal girdilerdir. Fiziksel tablo veya ek kopya gerektirmezler. Kart sahibi ve test hesapları girdiden çıkarılır. Gizlilik eşiği çıktı katmanında uygulanır.

```sql
WITH ranked AS (
  SELECT user_id, outcome,
         ROW_NUMBER() OVER (
           PARTITION BY user_id ORDER BY created_at DESC, id DESC
         ) AS rn
  FROM visible_trials WHERE card_id = :card_id
)
SELECT COUNT(*) AS trial_users,
       COUNT(CASE WHEN outcome = 'positive' THEN 1 END) AS positive_users,
       (SELECT COUNT(*) FROM visible_bookmarks WHERE card_id = :card_id) AS save_count
FROM ranked WHERE rn = 1;
```

## 5. Doğrulama ve geçiş

- Aynı kullanıcının önce olumlu sonra olumsuz sonucu iki Trial, bir deneyen ve sıfır güncel olumlu üretir. Kart sahibinin sonucu bu hesabı değiştirmez.
- Eş zamanlı arşiv ve denemede önce arşiv tamamlanırsa yeni yazma reddedilir. Arşiv geçmiş pilot sayımını bozmaz.
- Kullanıcı A’nın kaydetmeleri, mesajları ve hafıza kanıtları B’nin özel sorgularında okunamaz.
- Agent tabloları ayrı, eklemeli migration ile açılır. Özellik kapalıyken PoC akışları çalışır. Eski CardView olayları kişiselleştirmeye aktarılmaz.
- Zaman kontrollü testte 30 gün dolmadan bir saniye önce olay kullanılabilir. Tam sınırda elenir. Temizlik işinin gecikmesi, yeni tıklama veya izin yenileme eski olayı geri getirmez.
- Kaydetme ve deneme, geçerli izin ve zaman aralığıyla kendi kaynak kayıtlarından okunur. Bir denemenin olumlu sonucu ikinci bir etkileşim kaydı üretmez. Otomatik yükleme, sayfalama ve pilot görüntülemesi Signal üretmez.
- Sunucuda otomatik kaydedilmiş taslak, bekleyen ve reddedilen kart agent aramasına, embedding ve öneri işlemlerine girmez. İndeksleme işi çalışmadan önce kart yayından kalkarsa işlem atlanır. Taslağa sahibinin formu dışından erişim reddedilir.
- Arşivlenen, reddedilen ve kapatılan içerik, tüm kararlar ve pilot kayıtları pilot sonuna kadar saklanır.
- Karar bekleyenler: açılış kayıtları dahil pilot sonrası kalıcı silmenin yöntemi ve tarihi, toplu sayıların görünürlük eşiği ve yedek temizleme süresi. Davranış verisi için 30 günlük kullanım sınırı kesindir.
