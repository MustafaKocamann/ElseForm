# ElseForm güvenlik politikası

Bu politika davetli PoC’nin Next.js istemcisini, FastAPI hizmetini, PostgreSQL verilerini, fotoğrafları ve bunları işleyen test ve işletim araçlarını kapsar. [Tehdit modeli](docs/security/threat-model.md) mevcut kontrolleri ve doğrulanmamış varsayımları açıklar. Aşağıdaki kurallar değişiklikleri değerlendirmek içindir. [Faz 4 ve pilot koşulları](docs/PLAN.md) ilgili akış açılmadan önce doğrulanmalıdır.

## Güvenlik bulgusu bildirme

Depoda henüz doğrulanmış bir özel bildirim adresi yok. Depoda **Report a vulnerability** seçeneği görünüyorsa onu kullanın. Aksi halde proje sahibinden veya pilot sorumlusundan özel kanal isteyin. Yalnızca herkese açık iletişim mümkünse sadece kanal talebini paylaşın. Açık issue, PR veya commit içine bulgu ayrıntısı, gerçek davet, oturum bilgisi veya katılımcı verisi koymayın.

Etkilenen sürümü veya commit’i, ortamı, gereken rolü, beklenen ve gözlenen davranışı, olası etkiyi ve varsa sentetik verilerle elde edilmiş asgari kanıtı iletin. Şüpheyi doğrulanmış etkiden ayırın. Başkasının verisi görünürse durun, veriyi kopyalamadan bildirin. Doğrulamayı kendi izole test ortamınız ve sentetik hesaplarınızla sınırlayın.

**Raporlanabilir bulgular** arasında aşağıdaki güvenlik kurallarının ihlali, yetkisiz işlem, gizli bilgi sızıntısı, güvenilmeyen içeriğin kod olarak çalışması, ölçüm bütünlüğünün bozulması ve hizmeti etkileyen kaynak tüketimi bulunur. Bağımlılık bildiriminde etkilenen bileşeni ve ElseForm’daki kullanımını belirtin. Zarar oluşmasını beklemeyin.

Yayımlanmış deneme notunun diğer üyelere görünmesi ve aynı hesaba yeni davetle dönülmesi beklenen davranışlardır. Tehlikeli içerik için pilot sorumlusuna kart kimliğini özel olarak iletin. Yayın veya erişim kuralı da ihlal edilmişse ayrıca güvenlik bulgusu bildirin.

## Güvenlik değişmezleri ve doğrulama

[Yetki sınırı](docs/TECH_STACK.md) FastAPI’dir. Next.js veritabanına doğrudan bağlanmaz. Sunucu her istekte kimliği oturumdan alır, istemcinin bildirdiği rol veya sahipliğe güvenmez. Yetki doğrulanamazsa özel veri dönmez ve işlem uygulanmaz.

[Davet ve oturum belirteçleri](backend/app/models.py) veritabanında yalnız özet olarak tutulur.

Aşağıdaki sekiz satır [tehdit modelindeki](docs/security/threat-model.md) mevcut senaryoları izler. Orta sütun Faz 3A–3B kodunu, son sütun beklenen sonucu gösterir. Test bağlantıları mevcut örneklere gider. Bir testin varlığı bütün satırın geçtiğini kanıtlamaz.

| Tehdit ve önem | Mevcut kontrol ve sınırı | Kabul ölçütü ve kanıt |
| --- | --- | --- |
| Yanlış alıcı veya tekrar kullanılan davet · Yüksek | [İstemci](frontend/components/auth/InviteGate.tsx) belirteci URL parçasından alıp adresi temizler. [API](backend/app/routers/invites.py) açık kabulde Origin, süre ve tek kullanımı denetler. Hesap bağlama ve tüketim aynı işlemdedir. Görünen ad alıcıyı doğrulamaz. | [Davet testi](backend/tests/test_auth.py) ve tarayıcı kontrolünde önizleme daveti tüketmemeli, belirteç sorgu dizesinde veya temizlenen adreste kalmamalı. Süresi dolmuş veya kullanılmış davet 410, yanlış Origin 403 vermeli. Bağlı yeni davet aynı hesabı açmalı. |
| Hesap adına işlem · Yüksek | [Oturum](backend/app/auth.py) yerelde 24 saat geçerli. Çerez HttpOnly ve SameSite=Strict kullanır. Secure, HTTPS ile yapılandırılmış `WEB_ORIGIN` değerine bağlıdır. Yeni kabul yalnız sunulan eski oturumu siler. | Geçersiz veya süresi dolmuş oturum 401 vermeli. Geçerli oturumla [yazmada](backend/tests/test_bookmarks.py) yanlış Origin veya eksik CSRF 403, uyuşmayan CSRF 401 vermeli. Hiçbirinde kayıt değişmemeli. |
| Yetkisiz okuma · Yüksek | [Genel sorgular](backend/app/services/cards.py) yalnız yayındaki kartları döndürür. [Kartlarım](frontend/components/cards/MyCards.tsx) yalnız yazarın bekleyen ve yayımlanmış kartlarını içerir. Kaydedilenler ve kişisel işaretler hesaba özeldir. İmleç yetki vermez. [Fotoğraf yolu](backend/app/routers/cards.py) çözümlendiğinde izinli dizinde bir WebP dosyasını göstermelidir. Uzantı içerik doğrulamaz. | [Kart testlerinde](backend/tests/test_cards.py) oturumsuz erişim 401 vermeli. [Bekleyen kart](frontend/e2e/card-creation.spec.ts) Keşfet’te görünmemeli, genel detay iki hesaba da 404 vermeli. Fotoğrafı yalnız yazarı okuyabilmeli. İkinci hesap ilk hesabın özel listesini okuyamamalı veya değiştirememeli. [Erişim kaybında](frontend/e2e/card-access.spec.ts) yalnız aynı oturumdaki gönderilmemiş not korunmalı. |
| Hesap değişiminde veri kalması · Yüksek | [API](backend/app/main.py) `private, no-store` kullanır. [İlk yükleme](frontend/lib/session.ts) kişisel veriyi ve CSRF değerini tarayıcıya taşır. [İstemci](frontend/app/providers.tsx) oturum değişikliği bildiriminde ve geçmiş önbelleğinden dönüşte istekleri iptal edip sorguları temizler. | [İki hesap ve iki sekmeyle](frontend/e2e/session.spec.ts) geç yanıt, geri dönüş ve yeniden yükleme sonrası önceki hesabın özel içeriği görünmemeli. Pilot ara katmanları dahil ortak önbellekten kişisel yanıt sunulmamalı. |
| Güvenilmeyen üye içeriği · Yüksek | [Şema](backend/app/schemas.py) sonuç değerini, UUID’yi ve kırpılmış notu doğrular. [Liste](frontend/components/trials/TrialList.tsx) ad ve notu metin olarak gösterir. Kişisel bilgi ayıklanmaz. | Kırpma sonrası 1 ve 500 karakter kabul edilmeli, 0 ve 501 reddedilmeli. Geçersiz sonuç, UUID, kategori veya biçimi geçersiz imleç 422 vermeli. Ad ve nottaki işaretleme düz metin kalmalı. Yayındaki kartın denemesi, sonucu ve yazarı oturumlu üyelere görünür. |
| Deneme fotoğrafına yetkisiz erişim · Yüksek | [Okuma rotası](backend/app/routers/trials.py) oturumu, kart ve deneme kimliklerini ve yayın durumunu birlikte denetler. Sunucu yükleme sonrasında aynı kullanıcıyı tekrar doğrular. Anahtar ve özet özeldir. | [İki hesapla](backend/tests/test_trials.py) aynı UUID bağımsız kalmalı. [Başka bir üye](backend/tests/test_cards.py) yayındaki kartın görselini okuyabilmeli. Yanlış eşleşme ve yayın kaybı kart yazarı için de 404 vermeli. Erişilebilir hedefte farklı kartın UUID’si önceki içeriği göstermeden 409 vermeli. |
| Çift kayıt ve eşzamanlı yazma · Orta | [Kaydetme](backend/app/services/bookmarks.py) ve [deneme](backend/app/services/trials.py) kartı işlem içinde kilitler ve yayını yeniden denetler. | [Eşzamanlı tekrarlarda](backend/tests/test_trials.py) aynı kullanıcı ve istek UUID’si tek deneme üretmeli. Erişim sürüyorsa değişen içerik 409 vermeli. Yeni UUID ayrı deneme oluşturmalı. Kaydetme kullanıcı ve kart başına tekil kalmalı. |
| Kaynak tüketimi · Orta | Davet kabulü ve [sağlık denetimi](backend/app/main.py) oturumsuz veritabanı erişimi yapar. Uygulamada hız sınırı, davet şemasında ad ve belirteç için üst uzunluk sınırı görülmedi. | Pilot öncesi beklenen yükü, istek boyutu ve hız sınırı ihtiyacını, seçilen önlemi veya kalan riski kaydet. Sınır seçilirse iki yanında beklenen kabul ve ret davranışını izole ortamda doğrula. |
| Hata çıktısında sızıntı · Yüksek | [SQL parametreleri](backend/app/database.py) gizlenir. [Sağlık testi](backend/tests/test_health.py) bağlantı hatasında genel 503 gövdesini denetler. [Deneme ve davet doğrulama testleri](backend/tests/test_validation_responses.py) 422 yanıtında yalnız tanımlı alan ve hata kodlarını, yeni davette eksik ad için sabit mesajı denetler. Diğer hata yolları ve günlükler ayrıca doğrulanmalı. | PoC’de sentetik doğrulama ve servis hatalarında yanıt gövdesini, günlükleri ve CI çıktılarını ayrı incele. Sır, davet belirteci, çerez, CSRF değeri, deneyim metni ve görsel içeriği hiçbirinde bulunmamalı. Kanıta yalnız sonucu ekle. |

## Kart taslağı ve oturum sınırı

[İlk yükleme](frontend/lib/session.ts) başarılı olunca sunucu, `elseform.card-draft.v1:` ön ekiyle o girişe ait CSRF değerinin UTF-8 baytlarından SHA-256 özeti üretir. [Tek taslak](frontend/lib/card-draft.ts) bu etiketi küçük harfli onaltılık biçimde taşır. Etiket yalnız oturumları ayırır. Yetkiyi her istekte FastAPI denetler. Aynı hesaba yeni girişte eski etiket geçersizdir.

Metin sekmenin `sessionStorage` alanında açık tutulur. Aynı origin’de çalışan betikler bu alana erişebilir. Tarayıcı sekmeyi çoğaltırken ilk kaydı kopyalayabilir. Sonraki değişiklikler sekmeler arasında eşitlenmez. Taslağa çerez, CSRF değeri, dosya, önizleme adresi, fotoğraf beyanı, açıklama veya istek kimliği yazılmaz. Taslak ve dosya ajan belleğine ya da analitiğe gönderilmez.

Başarıda, onaylı vazgeçmede ve doğrulanmış oturum kaybında istemci eski taslağı silmeyi dener. Başka bir oturuma ait yeni kayıt eski formdan silinemez. Yazma hatasında önceki kopya temizlenemezse aynı girişte geri dönebilir. Tarayıcı engelleri fiziksel temizliği geciktirebilir. Kullanıcıya uyarı gösterilir. [Davet ekranı](frontend/components/auth/InviteGate.tsx) tek başına süre bitimi kanıtı sayılmaz. Mevcut kaydı yalnız doğrulama 401 dönerse veya davet kabul edilirse, arada değişmediğini kontrol ederek siler.

[İstemci](frontend/app/providers.tsx) hesap değişimi bildirimi veya 401 aldığında istekleri durdurur, özel sorguları ve formu kapatır. Geçmiş önbelleğine girerken de özel içerik gizlenir. Geri dönüşte oturum, mevcut CSRF başlığıyla `GET /api/me/cards` üzerinden yeniden doğrulanır. Başarıda sayfa sunucudan yeniden yüklenir. Kesinleşmeyen yanıtta yalnız yeniden deneme sunulur ve taslak korunur.

**Fotoğraf yükleme** — Sunucu tek kare JPEG, PNG veya WebP kabul eder. Dosya sınırı 5.000.000 bayt, istek sınırı 5.100.000 bayt, uzun kenar sınırı 10.000 piksel ve alan sınırı 25 milyon pikseldir. Üst veriler temizlenir. Belirsiz yazmalar [bakım](README.md#özel-fotoğraf-deposu) sırasında iki tabloya göre denetlenir.

## Planlanan kontroller ve açık kararlar

Bunlar [uygulama planındaki](docs/PLAN.md) ilgili aşamada doğrulanır. Henüz uygulanmayan özelliğin yokluğu tek başına güvenlik ihlali sayılmaz.

- **Faz 4A ve pilot · Hesap erişimi.** Yetkili sorumlu hesap ve alıcı eşleşmesini doğrulayıp daveti özel kanaldan teslim etmeli. Süreci sentetik hesapla sına. Pilot oturum süresi ve kayıp cihazda iptal yöntemi onay bekliyor. Yeni davet diğer cihazları kapatmış sayılmaz. Pilotta HTTPS, doğru Origin ve Secure çerez doğrulanmalı.
- **Faz 4B · Doğrulama.** [İki hesapla](frontend/e2e/card-creation.spec.ts) bekleyen kartı, yükleme sırasındaki hesap değişimini ve geç yanıtları sına. [Depolama engellerinde](frontend/tests/card-draft.test.ts) eski oturumun metni yeni girişte gösterilmemeli.
- **Faz 4C · İnceleme ve arşiv.** [Yayın kurallarına](docs/SPEC.md) göre katılımcı inceleme yetkisi kullanamamalı, inceleyen kendi kartını onaylayamamalı. Karar ve durum birlikte yazılmalı. Yayımlanan içerik yerinde değiştirilmemeli. Önce arşivleme tamamlanırsa yeni kayıt ve deneme reddedilmeli, formdaki not korunmalı. Arşivleme silme değildir. Güvenlik nedeniyle kapatma, normal arşiv erişiminden önceliklidir ve bağlı içerik dahil tüm katılımcı erişimini kesmelidir. Arşiv okuma, saklama, kalıcı silme ve kapatma yetkisi ile yöntemi açık kararlardır.
- **Faz 4D · Ölçüm.** [Pilot sayımında](docs/data/architecture_spec.md) sabit katılımcılar için sunucu saatine göre başlangıç dahil, başlangıçtan tam 14 gün sonrası hariçtir. Başka bir pilot üyesinin yayındaki kartının ilk gerçek açılışı kullanıcı ve kart başına bir kez sayılmalı. Ön yükleme, kendi kartı ve test hesapları sayılmamalı. [Ajan belleği](docs/agent/memory_architecture_spec.md) PoC dışındadır.
- **Pilot öncesi · İşletim.** [API](backend/app/config.py) ve [Compose](compose.yaml) aynı PostgreSQL başlangıç rolünü kullanıyor. Etkin yetkiler doğrulanmadı. Veritabanı, migration, fotoğraf yazma, yedek ve geri yükleme yetkilerini görevlerle karşılaştır. Fazla yetkileri karara sun. İzole geri yüklemede hesap ayrımını ve veri bütünlüğünü doğrula. Denemeler ön incelemeden geçmediği için içerik bildirim kanalını, sorumluyu ve yedeğini belirle.

## Önem derecesi ve bulgunun kapatılması

[Tehdit modelindeki](docs/security/threat-model.md) iki derece olası etkiyi gösterir. Birden fazla etki varsa en yüksek olanı kullanın. Gerekli erişimi, etkilenen hesapları, kanıt düzeyini ve biliniyorsa gerçekleşme olasılığını kaydedin. Bilinmeyen olasılığı tahmin etmek gerekmez.

| Derece | Ölçüt | ElseForm örneği |
| --- | --- | --- |
| Yüksek | Hesap, özel veri veya katılımcı güvenliği tehlikede | Başka hesabın kayıtlarını okuma, geçerli davetin günlükte görünmesi, güvenlik nedeniyle kapatılmış içeriğe erişim |
| Orta | Yüksek etki yok ve zarar sınırlı içerik değişikliği, sayım hatası veya hizmet kesintisiyle sınırlı | Aynı denemenin iki kez yazılması, ön yüklemenin pilot sayımına girmesi |

Proje sorumlusu bildirimi özel olarak değerlendirir, etkiyi ve düzeltme sahibini kaydeder. Aktif sızıntıda önce erişimi sınırlar ve etkilenen sırları geçersiz kılar. Düzeltme, [ilgili regresyon testi](docs/TESTING.md) ve gerekiyorsa iki ayrı hesapla erişim kontrolü doğrulandıktan sonra kapatılır. Mevcut test veya inceleme kaydına commit, ortam, beklenen ve gözlenen sonuç ile doğrulayan kişiyi ekleyin. Çalıştırılmayan kontrolü doğrulanmadı olarak işaretleyin. Ayrı raporlama altyapısı gerekmez. [Planda](docs/PLAN.md) belirtilen kritik bulgu veya eksik zorunlu kabul kanıtı varsa pilot açılmaz.

## İstisnalar

- Yerel HTTP yalnız izole geliştirme ve test içindir. [E2E davet aracı](backend/tests/seed.py) belirteci yalnız [izole test ortamında](compose.e2e.yaml) sentetik hesap için üretebilir ve test sürecine aktarabilir. Değer kalıcı günlüklere veya CI artefaktlarına giremez. Bu izinler pilota taşınmaz.
- Diğer sapmalar için uygulamadan önce proje sahibinin açık onayı gerekir. Kapsam, gerekçe, kalan risk, telafi kontrolü, sorumlu, bitiş tarihi ve yeniden doğrulama yöntemi kaydedilir. Sorumlu, bitiş tarihinde kontrolü yeniden doğrular ve sonucu aynı kayda ekler. Süresi dolan onay geçersizdir. İstisna mimari değişiklik onayı veya zorunlu testleri atlama izni vermez.
