# ElseForm — PoC ürün ve tasarım spesifikasyonu

**v0.3 · 13 Aralık 2026**
Dayanak — Paylaşılan ürün niyeti ve onaylanan ürün kararları. Teknoloji seçimi `docs/TECH_STACK.md` belgesinde tanımlıdır.

## 0. Endişeler ve açık sorular

| Soru | Öneri ve gerekçesi |
|---|---|
| %30 dönüşüm oranını geçiş koşulu yapalım mı? | Şimdilik yalnızca raporlayalım. 10/30 ile 10/100 aynı sayıda deneyen üretse de katılım düzeyleri farklıdır. |
| İlk katılımcılar kimler olacak? | Evde yemek hazırlayan ve gündelik pratik çözümler deneyen kişilerden, içerik üretmeyenleri de kapsayan bir grup seçelim. İlk gün iki kategoride toplam en az beş onaylı kart hazır olsun. |
| Güvenlik incelemesini kim, ne sıklıkla yapacak? | Pilottan önce bir sorumlu ve yedek belirleyelim. Yayın bekleme süresini izleyelim. Gecikmeler deneme fırsatını azaltabilir. |
| Arşivde kim neyi görebilecek ve veriler ne kadar saklanacak? | Erişim [4C’de kararlaştırıldı](PLAN.md#4c-author-decisions) ve §2.3’te tanımlı. İçerik ve kararlar pilot sonuna kadar saklanır. Kalıcı silmenin yöntemi ve tarihi pilot öncesinde belirlenir. Arşivleme veriyi silmez. |

## 1. Requirements

**Hipotez** — Bir katılımcı, başkasının fikrini keşfettikten sonra onu deneyip sonucunu kaynak kartta paylaşır. Ölçebildiğimiz davranış, kullanıcının bildirdiği deneyimdir.

| ID | Onaylanan karar | Beklenen davranış |
|---|---|---|
| R1 · C | Tekrarlanan denemeler | Aynı kişi aynı kartta birden çok deneme paylaşabilir. Her deneme ayrı kayıttır. Öncekiler korunur. |
| R2 · B | Kategoriye özgü sonuçlar | Sonuç seçimi ve kısa not zorunlu, tek fotoğraf isteğe bağlıdır. Etiketler kartın kategorisine göre değişir. |
| R3 · B | Arşivleme | Kart sahibi kartı yayından kaldırabilir. Kaynak kart ve geçmiş denemeler korunur. |
| R4 · D | Yayın öncesi güvenlik | Pilot boyunca her kartı yayımdan önce bir insan inceler. Sonraki aşamada otomatik kontrol ve manuel moderasyon birlikte planlanır. |
| R5 · B | Yapılandırılmış form | İki kategori için ortak alanlar kullanılır. Form yaratıcı kullanımlara yönlendirir. Özgünlük puanı veya yaratıcılık onayı aranmaz. |
| R6 · C | Keşif | En yeni yayımlanan kartlar önce gelir. Kullanıcı kategoriye göre filtreler, kartı kaydeder, yeniden açar ve kayıttan çıkarır. |
| R7 · D | Davetli katılım | Davet bağlantısı kalıcı kullanıcı kimliğine bağlanır. Google ile giriş ileride değerlendirilebilir. |
| R8 · B | Yazarın kendi denemesi | Yazar kendi kartına sonuç ekleyebilir. Bu sonuçlar gösterilir ancak bağımsız deneme metriklerine girmez. |

**PoC dışında** — Remix, kart versiyonlama, kişiselleştirilmiş sıralama, takip, mesajlaşma, otomatik moderasyon ve Google ile giriş.

## 2. Design

### 2.1 Kullanıcı akışı

1. **Katıl** — Daveti kabul eden kişi görünen adını belirler. Sonraki oturumlarda aynı kimlikle kayıtlarına döner.
2. **Keşfet** — Akışta görsel, başlık, kategori ve yazar görünür. Filtreler “Tümü”, “Food” ve “Life Hacks” seçeneklerini sunar. Boş filtre sonucunda “Tümünü göster” eylemi bulunur. Her sayfada en fazla 12 kart vardır. İlk sayfadan sonra en çok iki ek sayfa otomatik yüklenir. Sonrası için kullanıcı “Daha fazla göster”i seçer.
3. **Kaydet** — Kartı kaydetmek akıştaki sırasını değiştirmez. “Kaydettiklerim” yalnızca ilgili kullanıcıya açıktır. Kayıttan çıkarma kaynak kartı etkilemez.
4. **Dene** — Kart detayında malzemeler, adımlar ve ilk 5 deneme görünür. Daha eski denemeler kullanıcı istediğinde yüklenir. “Denedim” yeni bir form açar. Başarılı kayıt en üstte gösterilir. Yazarın sonuçları “Kart sahibi” etiketi taşır.
5. **Paylaş** — Yeni kart gönderen kişi inceleme durumunu görür. Kart yalnızca onaydan sonra akışa girer.

### 2.2 Kart ve deneme formları

Formun ana sorusu **“Neyi farklı yaptın?”** Kullanıcıya alışılmadık bir kombinasyon, alternatif kullanım veya yaratıcı dönüşüm örneği gösterilir. Örneğin, “Kaset kutusunu telefon standına çevirdim.”

| Kart alanı | Zorunlu | Doğrulama |
|---|---|---|
| Kategori | Evet | Food veya Life Hacks |
| Başlık | Evet | 1–80 karakter |
| Görsel | Evet | Tek fotoğraf |
| Neyi farklı yaptın? | Evet | 1–240 karakter |
| Neye ihtiyacın var? | Hayır | En fazla 300 karakter |
| Nasıl yaptın? | Evet | 1–800 karakter. Malzeme alanı boşsa gerekenleri burada belirtmeye yönlendir. |
| Tahmini süre | Hayır | Öneri · Dakika cinsinden pozitif tam sayı |

| Saklanan sonuç | Food | Life Hacks |
|---|---|---|
| `positive` | Beğendim | İşe yaradı |
| `mixed` | Kararsızım | Kısmen işe yaradı |
| `negative` | Beğenmedim | İşe yaramadı |

Deneme notu zorunludur ve 1–500 karakter olmalıdır. “Ne oldu, ikinci seferde neyi değiştirdin?” ipucu gösterilir. Boşluklar kırpıldıktan sonra zorunlu metinler boş kalamaz. Olumsuz sonuçlar da geçerli denemedir. Food kişisel beğeniyi, Life Hacks işlevi ölçer. İki kategorinin olumlu sonuçları tek bir etkililik puanında birleştirilmez.

### 2.3 Yayın ve arşiv kuralları

- **İnceleme** — Gönderilen kart `pending` olur. İnceleyen kişi riskli gıda uygulamaları, tehlikeli ev işlemleri ve yanıltıcı sağlık iddialarını kontrol eder. Güvenliği belirsiz içerik incelemede kalır. Yazar kendi kartını onaylayamaz.
- **Karar** — Onayla birlikte `published_at` atanır. Ret gerekçesi zorunludur, kırpıldıktan sonra 1–500 karakterdir ve yazarı görür. Düzeltilen kart aynı kaydın üzerine yazılır, gönderim numarası bir artar ve yeniden incelemeye girer. Yeni dosya seçilmezse fotoğraf korunur. Her karar, inceleyenin gördüğü gönderim numarasına bağlıdır. Yayımlanan içerik, bağlı sonuçların anlamını korumak için pilotta yerinde değiştirilmez.
- **Arşiv** — Yazarın arşivlediği kart akıştan ve kaydedilenler listesinden çıkar. Yeni kayıt ve deneme kabul etmez. Yazar, arşivden önce deneyenler ve inceleyenler kartı ve geçmişi salt okunur görür. Yalnız kaydetmiş olmak erişim vermez. Diğer katılımcılar doğrudan bağlantıyla erişemez.
- **Güvenlik istisnası** — Sonradan risk tespit edilirse inceleyen kişi yayındaki veya arşivlenmiş kartı, kendi kartı dahil, gerekçeyle kapatır. Kart, denemeleri ve fotoğrafları yazarı dahil herkese kapanır. Kapatma uygulamadan geri alınamaz ve arşiv erişiminden önceliklidir. Deneme notları ve fotoğrafları kartın ön incelemesinden geçmez. Pilot sırasında bunları bildirmek için bir iletişim kanalı belirlenmelidir.

## 3. Veri modeli ve yaşam döngüsü

Next.js web arayüzünü, FastAPI iş kurallarını yönetir. Tek PostgreSQL veritabanı ve özel görsel deposu kullanılır. Bir kartın tek yazarı vardır. Her deneme tek karta ve tek kullanıcıya bağlıdır. Kaydetme ilişkisi denemeden bağımsızdır.

```mermaid
erDiagram
    USER ||--o{ CARD : yazar
    USER ||--o{ TRIAL : deneyen
    CARD ||--o{ TRIAL : kaynak
    USER ||--o{ BOOKMARK : kaydeder
    CARD ||--o{ BOOKMARK : hedef
    USER ||--o{ CARD_VIEW : goruntuler
    CARD ||--o{ CARD_VIEW : acilir
    CARD ||--o{ REVIEW : incelenir
    USER ||--o{ REVIEW : inceler
```

| Kayıt | Temel alanlar ve oluşturulma anı |
|---|---|
| `Invite` | Davet oluşturulurken token özeti ve son kullanım tarihi saklanır. Kullanımda `used_at` ve `user_id` atanır. |
| `User` | İlk katılımda kalıcı `id`, görünen ad ve rol oluşturulur. Pilot başlarken başlangıç zamanı ve üyeler ayrı kayıtlarda birlikte sabitlenir. |
| `Card` | Gönderimde `id`, `author_id`, kategori, form alanları, görsel anahtarı, durum, gönderim numarası ve oluşturulma zamanı yazılır. Yayın ve arşiv zamanları ilgili işlemde eklenir. |
| `Review` | Her onay, ret ve kapatmada kart, gönderim numarası, inceleyen kişi, karar, gerekçe ve zaman kaydedilir. Kart durumu aynı işlemde güncellenir. |
| `Trial` | Gönderimde `id`, `card_id`, `user_id`, `outcome`, not, opsiyonel görsel anahtarı, `request_id` ve zaman kaydedilir. |
| `Bookmark` | Kaydetmede kullanıcı, kart ve zaman tutulur. Kullanıcı-kart çifti benzersizdir. Kayıttan çıkarmada yalnızca bu ilişki silinir. |
| `CardView` | Pilot üyesi başka bir üyenin yayındaki kartını görünür sekmede ilk kez açtığında pilot, kullanıcı, kart ve zaman kaydedilir. Tekrar açma, akış önizlemesi ve otomatik ön yükleme kayıt oluşturmaz. |

**Örnek** — Ece’nin kartına Can iki ayrı sonuç, Ece bir sonuç ekler. Veritabanında üç deneme bulunur. Pilot raporunda iki bağımsız deneme kaydı, bir benzersiz deneyen ve bir kaynak kart sayılır.

## 4. Güvenlik, tutarlılık ve hata davranışı

- **Kimlik** — Davet tek kullanımlık ve süreli olmalıdır. Yeniden erişim için pilot sorumlusu mevcut kullanıcıya bağlı yeni bir bağlantı üretebilir. Sunucu kimliği oturumdan alır ve her işlemde nesne erişimini kontrol eder.
- **Tekrar gönderim** — Yeni denemeye yeni `request_id` verilir. Ağ hatasında aynı gönderim aynı anahtarla tekrarlanır. `UNIQUE(user_id, request_id)` çift kaydı önler. Aynı anahtarla farklı içerik gönderilirse işlem reddedilir. Kullanıcı-kart benzersizliği yalnızca kaydetme için geçerlidir.
- **Eş zamanlı işlemler** — Deneme kaydı sırasında kartın yayında olduğu işlem içinde tekrar doğrulanır. Önce arşivleme tamamlandıysa deneme reddedilir ve girilen not ekranda korunur.
- **Görseller** — [4B.1 fotoğraf politikası](PLAN.md#fotoğraf-politikası-ve-alternatif-metin) uyarınca tek kareli JPEG, PNG veya WebP için en fazla 5.000.000 bayt, 25.000.000 piksel ve kenar başına 10.000 px kabul edilir. Sunucu gerçek dosya türünü doğrular, konum verilerini temizler ve özel depoya yazar. Kart ve deneme satırı görsel anahtarını, özgün dosyanın özetini, eşdeğerlik beyanını ve alternatif metni saklar. Çıktı yönü düzeltilmiş WebP’dir. Uzun kenar en fazla 1600 px, kısa kenar en yakın tam piksele yuvarlanmış en az 1 px olur. Yetkili kart fotoğrafı okumasında eksik veya geçersiz dosya 404, yanıt öncesi geçici depo hatası 503 verir. Başarısız işlemlerin sahipsiz dosyaları temizlenir.
- **Hata ve erişilebilirlik** — Hatalar ilgili alanın yanında metinle gösterilir. Klavyeyle tüm akış tamamlanabilir. Yükleme hatasında metinler korunur. Deneme fotoğrafı kaldırılıp tekrar gönderilebilir. Kart fotoğrafsız gönderilemez.
- **Tanılama** — PoC’de observability platformu, sürekli p95 takibi ve AI evaluation kurulmaz. Hata çıktıları davet bağlantısı, deneyim metni veya görsel içeriği taşımaz. §5’teki pilot sayımı korunur.

## 5. Pilot ölçümü ve karar kuralı

Pilot başlangıcında katılımcı kimlikleri ve başlangıç zamanı sabitlenir. Test hesapları hariçtir. Sunucu zamanıyla başlangıç dahil, 14 gün sonraki bitiş anı hariçtir. Önceden yayımlanmış pilot kartları uygundur. Pilot öncesi denemeler sayılmaz. Pilotu yalnız sunucuya erişen işletmen [başlatır ve raporlar](../README.md#pilot-ölçümü). Davet ekranı, ilk açılışların kaydedildiğini katılmadan önce söyler.

| Metrik | Hesaplama | Hedef |
|---|---|---:|
| Aktif kullanıcı | Başka bir üyenin yayımlanmış kartının detayını açan farklı katılımcılar. Kaybolan açılış görülemediği için en az değerdir. | ≥ 30 |
| Benzersiz deneyen | Başkasının kartına geçerli sonuç gönderen farklı aktif katılımcılar | ≥ 10 |
| Denenen kart | Aynı geçerli bağımsız sonuçların farklı kaynak kartları | ≥ 5 |
| Dönüşüm | 100 × benzersiz deneyen / aktif kullanıcı. Payda sıfırsa hesaplanmaz. | Raporlanır |

Geçerli bağımsız sonuç için kart yazarı ve deneyen farklı pilot katılımcıları olmalı, kart gönderim anında yayında bulunmalıdır. Sonradan arşivleme geçmiş sayımı değiştirmez. Eksik görüntüleme kaydı varsa rapor kesinleştirilmeden ölçüm tutarsızlığı incelenir. Rapor eksikleri kullanıcı ve kart kimliğiyle listeler, hiçbirini doldurmaz. Pilot bittikten sonra kalan her eksiğe proje sahibi karar verir ve kararı pilot sonucuyla kaydeder.

Üç sayısal hedef 14 gün içinde birlikte karşılanırsa sonraki aşama için erken kanıt vardır. Aktif kişi sayısı yetersizse katılımı, diğer eşikler eksikse deneme maliyetini ve içerik çeşitliliğini incele. Sonuç paylaşmayanlara pilot sonunda “Bir fikri denedin mi? Denemeyi veya paylaşmayı ne zorlaştırdı?” diye sor. Yanıtları sayısal hedeflere ekleme.

## 6. How each constraint in the intent is met

| Kısıt veya ek karar | Tasarım | Kabul testi |
|---|---|---|
| Görselli, kısa ve uygulanabilir kart | R5, §2.2 | Görselsiz ve yalnızca boşluk içeren zorunlu alanlarla gönderim engellenir. Örnek karttan gerekli malzeme ve ilk adım anlaşılır. |
| Food ve Life Hacks, yönlendirici form | R2, R5 | Başka kategori reddedilir. İki kategoride de doğru sonuç etiketleri görünür. Yaratıcılık puanı istenmez. |
| Davetli erişim ve güvenli yayın | R4, R7 | Kullanılmış davet yeniden çalışmaz. Bekleyen kartı başka bir sıradan katılımcı açamaz. Onay sonrası kart yayın zamanına göre sıralanır. |
| Başkasının kartını keşfetme | R6 | Kullanıcı Food filtresinde Life Hacks görmez. Kaydettiği kartı yeni oturumda bulur. Başkası özel listeyi göremez. |
| Kaynağa bağlı sonuç paylaşma ve görüntüleme | R1, R2 | Fotoğrafsız olumsuz sonuç kabul edilir. Notsuz sonuç reddedilir. Yenileme sonrası sonuç yalnızca ilgili kartta görünür. |
| Tekrar deneme ve yazar katılımı | R1, R8 | Aynı isteğin iki gönderimi tek kayıt üretir. Yeni deneme ikinci kaydı üretir. Yazarın sonucu etiketlenir ve bağımsız sayımı artırmaz. |
| Arşivde geçmişi koruma | R3 | Arşiv sonrası yeni deneme reddedilir. Önceki sonuçlar saklanır. Kart akıştan ve kaydedilenlerden çıkar. |
| Kapsam sınırı | §1 | Deneme yeni kart oluşturmaz. Temel akış Remix, öneri motoru, takip veya mesajlaşmaya bağlı değildir. |
| Pilot hedefleri | §5 | 30 aktif, 10 deneyen ve 5 kart eşikleri karşılar. 10 kişinin tek kartı denemesi yetmez. Bitiş anındaki kayıtlar hariç tutulur. |
