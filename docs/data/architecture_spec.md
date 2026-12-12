# ElseForm | 01 · Veri mimarisi

*v0.1 · Tasarım önerisi · Dayanak: SPEC.md v0.2*

Bu belge kayıtların kaynağını, sahipliğini ve yaşam döngüsünü tanımlar. İstemci davranışı 02’de, hafıza politikası 03’te tanımlanır.

## 1. İki aşama, tek veri kaynağı

PoC — Davetli kullanıcı, kart, güvenlik incelemesi, deneme, özel kaydetme ve pilot ölçümü. Uygulama sunucusu tek ilişkisel veritabanına ve özel görsel deposuna erişir. PostgreSQL öneridir. Akış yayın tarihine göre sıralanır.

PoC doğrulanınca — Soru yanıtlama ve topluluk kartı önerileri için kullanıcı profili, izinler, davranış olayları ve hafıza eklenir. İlk sürümde metin araması ve SQL yeterliliği örnek sorgularla sınanır. Ayrı vektör deposu ve Redis başlangıç bağımlılığı değildir.

## 2. PoC kayıtları

Her tabloda aksi belirtilmedikçe birincil anahtar id ve sunucunun ürettiği UTC zamanı bulunur. İlişkiler yabancı anahtarla korunur. Sahiplik oturumdan belirlenir.

| Kayıt | Kaynak ve alanlar | Kural |
| --- | --- | --- |
| User / Invite | Davet kabulünde görünen ad, rol ve kullanıcı kimliği. Davette token özeti, son geçerlilik, kullanım zamanı ve kullanıcı bağlantısı | Kullanım ve hesap bağlama aynı işlemde. Yeni erişim bağlantısı aynı hesabı açar. |
| PilotMember | Pilot başlangıcında pilot kimliği, kullanıcı, başlangıç ve bitiş | Üye listesi sabitlenir. Test hesapları dışarıda kalır. |
| Card | Yazar, kategori, başlık, farklılık, malzeme, adımlar, süre, görsel anahtarı, durum, yayın ve arşiv zamanı | Food veya Life Hacks. Malzeme ve süre opsiyonel. Görsel zorunlu. |
| Review | Kart, inceleyen, karar, gerekçe, zaman | Kendi kartını onaylama engellenir. Karar ve durum birlikte yazılır. |
| Trial | Kart, deneyen, sonuç, not, isteğe bağlı fotoğraf anahtarı, request_id | Sonuç positive, mixed veya negative. Tekillik kullanıcı ve request_id çiftindedir. |
| Bookmark | Kullanıcı, kart, kayıt zamanı | Kullanıcı ve kart çifti benzersiz. Kaldırınca yalnızca bu ilişki silinir. |
| CardView | Kullanıcı, kart, açılma zamanı, olay kimliği | Gerçek detay açılışı sayılır. Ön yükleme sayılmaz. Pilot amacıyla ayrı tutulur. |

### Yazma ve okuma

1. Görsel doğrulanır, konum bilgisi temizlenir ve özel depoya yazılır. Uygulama veritabanına yalnızca nesne anahtarını kaydeder. Başarısız işlemde sahipsiz nesne temizlenir.
2. Kart pending başlar. İnceleme sonunda published veya rejected olur. Düzeltilen ret yeniden incelemeye girer. Yayından sonra içerik sabit kalır.
3. Deneme ve kaydetme işleminde kart durumu işlem içinde doğrulanır. Aynı gönderim tekrar gelirse önceki yanıt döner. Aynı anahtarla değişik gövde çakışma üretir. Yeni deneme yeni anahtar alır.
4. Arşivlenen kart akıştan, kaydedilenlerden, aramadan ve agent önerilerinden çıkar. Geçmiş sonuçlar korunur. Önerilen salt okunur erişim yazar ve önceki deneyenlerle sınırlıdır. Güvenlik nedeniyle kapatma tüm katılımcı erişimini keser.

Önerilen indeksler: yayındaki kartlarda (published_at DESC, id DESC) ve kategori önekli karşılığı, denemelerde (card_id, user_id, created_at DESC, id DESC), görüntülemelerde (user_id, viewed_at). Ölçüm için 14 günlük yarı açık zaman aralığı ve SPEC §5 geçerlidir.

```mermaid
erDiagram
    USER ||--o| PROFILE : owns
    USER ||--o{ CONSENT : controls
    USER ||--o{ SIGNAL : generates
    CARD ||--o{ SIGNAL : concerns
    USER ||--o{ THREAD : opens
    THREAD ||--o{ MESSAGE : contains
    USER ||--o{ MEMORY : owns
    MEMORY ||--o{ MEMORY_EVIDENCE : derives_from
    MEMORY ||--o{ MEMORY_EVENT : changes
```

| Kayıt | Ne saklanır? | Yetkili kaynak |
| --- | --- | --- |
| Profile | user_id, hafıza ve davranış tercihleri, sürüm | Ayarlar. Özel profil alanları topluluğa açılmaz. |
| Consent | user_id, amaç, kapsam, karar, zaman, geri çekme zamanı | Kullanıcının açık eylemi. Hassas bilgi için kayıt bazlı izin. |
| Signal | event_id, user_id, card_id, tür, görünür süre, zaman, amaç | İzinli tıklama ve görünürlük olayları. Ham sohbet metni taşınmaz. |
| Thread / Message | Sahip, konuşma, rol, içerik ve zaman | Oturum bağlamı varsayılan olarak geçicidir. Kalıcı sohbet geçmişi ayrıca kararlaştırılır. |
| Memory | owner_id, tür, tercih anahtarı, değer, kapsam, kaynak tipi, hassasiyet, durum, geçerlilik, sürüm | Yalnızca Memory Service. Silinen içerik olay günlüğünde tutulmaz. |
| MemoryEvidence | memory_id, kaynak türü, kaynak kimliği, zaman | Aynı kullanıcıya ait ifade, deneme, kart, kayıt veya olay. Kaynağa erişim yeniden kontrol edilir. |
| MemoryEvent | Kayıt kimliği, işlem, yapan, zaman, sonuç, istek kimliği | Denetim kaydı. Eski veya yeni tercih metni ve fotoğraf içermez. |

Geçici konuşmada kalıcı tercih açıkça kaydedildiyse yalnızca gereken tercih ve kaynak türü korunur. Geçici mesaj silindiğinde kaynak bağlantısı kaldırılır. Türetilmiş bir çıkarımın son geçerli kanıtı kaybolursa çıkarım kullanım dışı kalır.

## 4. Topluluk önerisi için veri sözleşmesi

Önerilen sayım — Sadece erişilebilir, yayımlanmış kartlar. Test hesapları ve kart sahibi hariç. Kişi başına son görünür deneme, eşit zamanda sabit kimlik sırasıyla seçilir. Olumlu sayısı bu kümenin alt kümesidir. Kaydedenler mevcut benzersiz Bookmark sahipleridir. İki grup aynı kişiler olmak zorunda değildir. Bu sayım, 14 günlük pilot KPI’larından ayrıdır.

Özel kaydetmelerden toplu sayı üretimi için görünürlük politikası onaylanana kadar save_count null döner. İzin verilirse önerilen alt sınır metrik başına beş farklı kişidir. Eşik altı veya gizli sayı sıfır gibi sunulmaz. Deneme sayısı için eşik toplam deneyenlere uygulanır. Kaydedenlerin kimliği paylaşılmaz.

### Sentetik örnek · toplu sayılar izinli

```json
{"card_id":"c42","title":"Ton balıklı makarna","positive_users":8,"trial_users":10,"save_count":12,"as_of":"2026-12-12T10:00:00Z"}
```

Sayılar ayrı alt sorgularda hesaplanır. Deneme ve kaydetme satırlarını doğrudan birleştirmek sayıları çoğaltabilir. Öneri servisi yanıt öncesi kart erişimini tekrar kontrol eder.

## 5. Doğrulama ve geçiş

- Aynı kullanıcının önce olumlu sonra olumsuz sonucu iki Trial, bir deneyen ve sıfır güncel olumlu üretir. Kart sahibinin sonucu bu hesabı değiştirmez.
- Eş zamanlı arşiv ve denemede önce arşiv tamamlanırsa yeni yazma reddedilir. Arşiv geçmiş pilot sayımını bozmaz.
- Kullanıcı A’nın kaydetmeleri, mesajları ve hafıza kanıtları B’nin özel sorgularında okunamaz.
- Agent tabloları ayrı, eklemeli migration ile açılır. Özellik kapalıyken PoC akışları çalışır. Eski CardView olayları ayrıca izin alınmadan kişiselleştirmeye aktarılmaz.
- Pilot öncesi arşiv erişimi ve saklama süreleri, agent öncesi davranış izni, toplu kayıt görünürlüğü ve silme süreleri kesinleştirilir.
