# ElseForm | 02 · İstemci mimarisi

**v0.7 · İstemci sözleşmesi**

**Uyumluluk** — SPEC v0.3 · TECH_STACK v1.0 · 01 Veri v0.6 · 02 İstemci v0.7 · 03 Agent ve hafıza v0.6

İstemci, kullanıcının gördüğü durumu ve bekleyen işlemleri yönetir. Erişim, yayın, topluluk hesapları ve hafıza kararları sunucuda uygulanır. PoC rotaları, API adları ve pilot görüntülemesi uygulandı. PoC sonrası adlar öneridir.

**Onaylanan kararlar · PoC sonrası** — İzinli davranış sinyalleri için 30 günlük pencere, açık değişikliklerde doğrudan güncelleme ve belirsizlikte soru, Hot Path + Background Processing ve kullanıcı isteğiyle öneri açıklaması.

**Onaylanan istemci kararları**

| Konu | PoC | Sonraki aşama |
|---|---|---|
| D · Keşif | Sınırlı otomatik yükleme, ardından “Daha fazla göster” | Sınırı kullanım verisiyle değerlendir |
| D · Kart detayı | Akıştan açıldığında karta özgü URL ile overlay, doğrudan bağlantıda tam sayfa | Aynı gezinme modeli |
| B → D · Kart taslağı | Oturum içinde koruma | Sunucuda otomatik taslak |
| C → D · Yeni yayınlar | Manuel yenileme | “Yeni keşifler” bildirimi, dokununca yenileme |

[Metin sınırları ve sayfalama](../SPEC.md#21-kullanıcı-akışı) ile [fotoğraf sınırları](../PLAN.md#fotoğraf-politikası-ve-alternatif-metin) onaylandı. Kart taslağı `sessionStorage` kullanır. Diğer sayısal sınırlar pilot için uygulama önerileridir.

## 0. Mimari karar ve sınırları

**Seçilen yaklaşım B · Next.js + FastAPI** — Next.js ilk görünümü sunucuda hazırlar. React etkileşimleri, TanStack Query sunucu verisini yönetir. Pilot akışı, keşifte bulunan bir fikre geri dönüp deneme paylaşmaktır.

| Ölçüt | A · İstemcide çalışan SPA | B · Sunucuda ilk görünüm + etkileşimli istemci |
|---|---|---|
| Soğuk giriş | Statik kabuk gelir. Başlatma kodu oturum ve ilk sayfa verisini tek JSON isteğiyle alır. | Oturum ve ilk sayfa verisi sunucuda alınır. HTML ile yalnız görünür ekranın başlangıç verisi döner. |
| Kaydırma, geri dönüş, kaydetme | Bellek içi sorgu önbelleği ve seçici güncelleme | Aynı mekanizmalar. Sıcak akışta kendiliğinden hız farkı beklenmez. |
| Sunucu ve dağıtım | Statik kabuk kolay dağıtılır. Ayrı veri API’si yeterlidir. | İlk HTML için ek işlem, kişiye özel yanıt ve istemciyle veri eşleme sorumluluğu vardır. |
| Zayıf ağ ve cihaz | İlk veriyi görmek için JS çalışması ve ek bir ağ turu gerekebilir. | Doğrudan bağlantıda içerik daha erken görünebilir. Aşırı başlangıç verisi ve yavaş sunucu kazancı silebilir. |
| Büyüme | Statik barındırma veya ayrı mobil istemci önceliğinde güçlü aday. | Ekran bazında geliştirme ve aynı iş kurallarını farklı istemcilerle paylaşma olanağı. |

**Neden B?** İlk kartın gösterimi için tarayıcıdan ikinci bir veri isteği yapmayı önler. Next.js sunucusu oturum bağlamını FastAPI’ye iletir. İş kuralları, yetkilendirme ve veri erişimi FastAPI’de kalır. Ayrı BFF, global store, WebSocket veya periyodik polling eklenmez. Sunucular arası HTTP maliyeti vardır. Hız kazanımı henüz ölçülmedi.

## 1. Ekranlar ve kapsam

| Aşama | Rota / bileşen | Kullanıcı eylemi ve durumlar |
|---|---|---|
| PoC | /invite · InviteGate | Tek kullanımlık daveti kabul et. Süresi dolmuşsa yeni bağlantı iste. Token’ı adres geçmişinden temizle. |
| PoC | / · Feed | Tümü, Food, Life Hacks. En yeni yayın önce. Boş filtrede “Tümünü göster”. Geri dönüşte filtreyi ve kaydırma konumunu koru. |
| PoC | /cards/new · CardForm | Kategori, başlık, fotoğraf, farklılık ve adımlar zorunlu. Malzeme ve süre isteğe bağlı. Gönderimden sonra inceleme durumunu göster. |
| PoC | /cards/{id} · CardDetail | Kart, malzemeler, adımlar, kaydetme, denemeler ve “Denedim”. Yazarın sonucuna “Kart sahibi” etiketi ekle. |
| PoC | TrialForm | Kısa not ve seçim zorunlu. Fotoğraf isteğe bağlı. Tekrar deneme yeni form açar. |
| PoC | /saved · SavedList | Yalnızca oturum sahibinin kayıtları. Arşivleneni çıkar. Boşsa keşfe dön. |
| PoC | /mine · MyCards | Yazar kendi kartlarını dört durumuyla ve ret gerekçesiyle görür. Reddedileni yerinde düzeltir, yayındakini arşivler. Detay bağlantısı yayımlanmış ve yayından sonra arşivlenmiş kartta bulunur. |
| PoC | /review · ReviewQueue | İnceleyen başkalarının bekleyen kartlarını tek tek görür. Onaylar, gerekçeyle reddeder veya atlar. |
| PoC sonrası | /ask · DiscoveryChat | Soruyu al, kaynak kartları ve doğrulanmış özetleri göster. Karttan geri dönünce konuşma konumunu koru. |
| PoC sonrası | /settings/memory · MemorySettings | Hafızayı gör, düzenle, unut, izinleri değiştir. Sohbetle aynı servisi kullan. |

Ana uygulama kabuğu oturumu ve yönlendirmeyi yönetir. Feed, SavedList ve DiscoveryChat aynı CardPreview bileşenini kullanır. CardPreview içinde kişisel kaydetme durumu ile toplu kaydetme sayısı farklı alanlardır.

### 1.1 Kullanıcının kaldığı yeri koru

- Mobilde Keşfet, Paylaş ve Kaydedilenler ana eylemlerdir. İnceleme kuyruğu yalnızca ilgili rolde görünür. PoC sırasında agent ekranları ve kodları yüklenmez.
- Kartın başlığı detaya giden bağlantı, kaydetme düğmesi ayrı kontrol olur. Kaydetmek kartı açmaz. İlk ekran görseline öncelik ver. Diğerlerinde uygun boyutlu küçük görsel, sabit en-boy oranı ve görünür alana yaklaşınca yükleme kullan.
- Akıştan açılan kart, adresi `/cards/{id}` olarak değiştirir ve akışın üzerinde bir diyalog olarak görünür. Alttaki liste kaymaz, odak diyaloğun içinde kalır. Geri, Escape ve kapat aynı geçmiş adımını geri alır. Filtre, yüklenmiş sayfalar, otomatik yükleme sayacı, kart konumu ve odak korunur. Kart kaldırıldıysa sıradaki karta dön.
- Doğrudan bağlantı, yeni sekme ve sayfa yenileme aynı kartı tam sayfa açar. Geçmişte akış yoksa “Keşfe dön” sunulur. İki görünüm de aynı detay bileşenini, erişim kontrolünü ve görüntüleme kuralını kullanır.
- Deneme formu detayın içinde açılır. İlk denemede “Denedim”, kayıt sonrasında “Tekrar denedim” gösterilir. Kapatınca odak açan düğmeye döner. Kaydedilmemiş not veya seçili fotoğraf varsa çıkmadan önce uyar.
- İlk açılışta veri henüz yoksa yer tutucu kullan. Yenileme sırasında mevcut listeyi koru. Boş sonuç ile ağ hatasını ayır. Görsel bozulduğunda başlık ve eylemler erişilebilir kalır.

### 1.2 Kart taslağı ve yeni yayınlar

**Kart oluşturma** — [CardForm](../../frontend/components/cards/CardForm.tsx), doğrulanmış oturumda ilk yazmadan önce [taslağı](../../frontend/lib/card-draft.ts) okur. `sessionStorage` içinde `elseform.card-draft.v1` anahtarında tek kayıt bulunur. `version` sayısal 1, `tag` oturuma özgü etikettir. Kategori, başlık, farklılık, malzemeler, adımlar ve dakika düzenleme sırasında metin olarak saklanır. Eksik girişler korunur. Bozuk kayıt ve farklı oturumun taslağı gösterilmez.

Tam sayfa geçişinde kaydedilmiş metin korunur. Dosya, önizleme adresi, fotoğraf beyanı, açıklama ve istek UUID’si saklanmaz. Geri dönüşte fotoğrafı tekrar seçmek gerekir. Form otomatik gönderilmez. Önceki gönderimin sonucu belirsizse Kartlarım’ı kontrol etme hatırlatması gösterilir. Deneme formunun bitmemiş içeriği depolanmaz.

Yazma başarısız olursa istemci eski kaydı silmeyi dener ve yeni metni açık formda tutar. Riskli bir bağlantıya tıklanınca yazar düzenlemeye dönebilir veya kaybolacak alanları görerek çıkışı onaylayabilir. Tarayıcı kendi çıkış uyarısını bastırabilir. Gönderim başarısında veya onaylı vazgeçmede taslak temizlenir. Temizlik başarısızsa aynı oturumda eski metnin dönebileceği bildirilir ve silme yeniden denenebilir. Hesap değişimi ve oturum sonu [oturum sınırına](../../SECURITY.md#kart-taslağı-ve-oturum-sınırı) tabidir.

**Yeni yayınlar** — Açık listede “Yenile” düğmesi ilk sayfayı bir kez ister. Yanıt gelene kadar liste ve konum korunur. Başarıda filtreyi koruyarak en üste dön, sonraki sayfaları ve sayacı sıfırla. Hata olursa konum ve mevcut kartlar değişmez. Sekmeye dönmek veya detayı kapatmak yeni yayın sorgusu başlatmaz.

**Sonraki aşama** — Sunucuda kullanıcıya özel, sürümlü otomatik taslaklar ve “Yeni keşifler” bildirimi planlanır. Bildirim listeyi kendiliğinden değiştirmez. Bu aşamanın taşıma yöntemi henüz seçilmedi. PoC’de taslak uç noktası, polling veya canlı bağlantı gerekmez.

**Taslak gizliliği** — Taslak içeriği sahibinin kart formuyla sınırlıdır. Sunucu tarafı otomatik kayıt eklendiğinde de taslak verisi agent’a, davranış olaylarına veya analitiğe gönderilmez. Kartın incelemeye gönderilmesi içeriği önerilere açmaz. Yayın uygunluğu sunucuda doğrulanır (01 §3, 03 §4).

## 2. Ekran ve API sözleşmesi

Tarayıcı rotaları §1’de, API istekleri aşağıda `/api` öneki atlanarak gösterilmiştir. İlk doğrudan açılışta erişim denetimi ve o rotanın ilk sorgusu sunucuda çalışır. Ekran açılır açılmaz aynı sorgu tekrarlanmaz. Kişisel HTML ve JSON ortak önbelleğe girmez. Tarayıcı `/api` yoluyla FastAPI’ye erişir. İlk SSR sorgusu sunucu tarafında doğrudan FastAPI’ye gider.

| İşlem | İstek | Başarı ve hata davranışı |
|---|---|---|
| Daveti kabul et | POST /invites/accept | Yalnızca kullanıcının kabulüyle çalışır. Bağlantı önizlemesi daveti tüketmez. |
| Akış ve filtre | GET /cards?category=food&cursor=… | Özetler, küçük görsel, yazar, is_saved ve next_cursor birlikte gelir. Görünmeyen kategoriler veya kart başına kayıt durumu ayrıca çekilmez. |
| Kartı aç | GET /cards/{id} | Detay, `status` (`published` veya `archived`), `can_close`, `count_view`, is_saved ve ilk deneme sayfası birlikte gelir. `count_view`, açılış pilotta sayılacaksa ve henüz kaydedilmediyse `true` olur. Kart önizlemesi tam detay sayılmaz. |
| Devamını göster | GET /cards/{id}/trials?cursor=… | Sonraki denemeler yalnızca kullanıcı isterse gelir. Kimliğe göre tekilleştir. |
| Pilot görüntülemesi | PUT /me/pilot/views/{id} | `count_view` `true` ise ve kart detayı gerçekten görünürse. Sunucu üyelik, sahiplik ve yayın durumunu yeniden denetler. Yeni veya kayıtlı açılış 200 ve `is_viewed: true`, sayılmayan açılış 404 döner. Aynı pilot-kullanıcı-kart ilk zamanı korunur. |
| Kaydedilenler, Kartlarım | GET /me/bookmarks veya /me/cards | İlk sayfa sunucuda okunur. Devam sayfaları imleçle istenir. |
| İnceleme kuyruğu | GET /reviews/pending?cursor=… | Yalnız inceleyen, katılımcı 403 alır. En eski önce, sayfa başına 12 kart. Kişinin kendi kartı gelmez. |
| İnceleme | POST /cards/{id}/reviews | `submission`, `decision` ve rette zorunlu `reason`. Aynı kararın tekrarı 200 döner. Eski gönderim numarası veya başka bir karar 409 alır. |
| Kart gönder | POST /cards | Form ve görsel birlikte gider. Sunucudan dönen durumu göster. İncelemedeki kartı akışa ekleme. |
| Reddedilen kartı tekrar gönder | POST /cards/{id}/resubmit | Kart formu, `request_id` yerine reddedilen `submission` ile gider. `photo` isteğe bağlıdır. Aynı düzeltmenin tekrarı kartın güncel durumunu döndürür. |
| Fotoğrafsız sonuç | POST /cards/{id}/trials | JSON gövdesinde yalnız `outcome`, `note` ve `request_id` gönder. 200 yanıtı doğrudan `TrialView` döndürür. Kimliğine göre ekle veya güncelle. |
| Fotoğraflı sonuç | POST /cards/{id}/trials/with-photo | Aynı üç alanı, tek `photo` dosyasını ve `photo_equivalent` beyanını multipart olarak gönder. `false` için kırpılmış `photo_alt` zorunlu, `true` için isteğe bağlıdır. Sınır 350 karakterdir. Yanıt yine 200 ve `TrialView` olur. |
| Deneme görseli | GET /cards/{id}/trials/{trial_id}/photo | Sunucunun verdiği URL’yi oturumla kullan. Kart arşivlenince [yalnız arşiv erişimi olanlar](../PLAN.md#who-can-read-what) okur, kapatılınca herkes 404 alır. WebP yanıtını kalıcı olarak saklama. |
| Kaydet / kaldır | PUT veya DELETE /me/bookmarks/{id} | Düğmeyi anında güncelle. Sunucunun döndürdüğü is_saved ile akış, detay ve açık kayıt listesini eşitle. |
| Arşiv | POST /cards/{id}/archive | Yalnız yazar, yayındaki kartta. Kartı Keşfet ve Kaydedilenler’den çıkar, Kartlarım’da durumunu güncelle. |
| Güvenlik kapatması | POST /cards/{id}/close | Yalnız inceleyen, zorunlu `reason` ile. Kartı üç listeden ve açık detaydan kaldır. |
| Soru | POST /threads/{id}/questions | Her öneri için recommendation_id, kaynak kart ve izin verilen topluluk sayıları döner. Kimlik oturumdan gelir. |
| Açıklama | GET /me/recommendations/{recommendation_id}/reasons | Yalnız talep üzerine. Kullanıcı, oturum, izin ve kaynaklar tekrar denetlenir. |
| Hafıza | GET /me/memories, PATCH veya DELETE /me/memories/{id} | Sürüm çakışmasında yeniden getir. Silme tüm kopyalarda bitene kadar durumu “Siliniyor” göster. |
| Davranış · PoC sonrası | POST /me/signals | Yalnız izinli olaylar. detail_open veya visible_duration, event_id, card_id, occurred_at ve consent_id gönderilir. visible_ms sadece süre için geçerlidir. 01 §3 uygulanır. |

Her iki deneme yolu da `elseform` oturumu, Origin ve X-CSRF-Token gerektirir. Yanıt, detay ve geçmiş aynı `TrialView` alanlarını taşır. Fotoğraf yoksa `photo`, `photo_alt` ve `photo_equivalent` null gelir. Eski bir fotoğrafta yalnız URL dolu olabilir. `is_owner` denemeyi kart yazarının yaptığını belirtir. [4B.3 sözleşmesinde](../PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) aynı hesapta aynı UUID ile rota, kart, içerik veya beyan değişirse erişilebilir hedefte 409 döner. Sunucu özgün baytları karşılaştırır, dosya adı değişebilir. Tarayıcı multipart metindeki satır sonlarını CRLF olarak gönderir. API bunları doğrulamadan önce LF yapar, bu yüzden her satır sonu iki tarafta da tek karakter sayılır.

Food seçenekleri **Beğendim / Kararsızım / Beğenmedim**, Life Hacks seçenekleri **İşe yaradı / Kısmen işe yaradı / İşe yaramadı**. Her iki grupta sırasıyla positive, mixed, negative gönderilir. Sunucu geçersiz değerleri reddeder.

### 2.1 Durumun tek sahibi

- **URL ve gezinti geçmişi** — Seçili kategori ve kart URL’de, dönüş konumu ve odak geçmiş kaydında tutulur. Filtre değişince cursor sıfırlanır.
- **Yerel** — Açık form, seçilen görsel, yükleme ilerlemesi ve bekleyen istek kimliği. Bağlantı kesilince formu ekranda tut. Yeniden denemede aynı gönderimi kullan.
- **Sunucu** — Akış, denemeler, kayıtlar ve hafıza. Önbelleği hesap ve sorgu bazında ayır. Çıkışta bekleyen istekleri iptal et, özel veriyi temizle. Eski oturumun geç gelen yanıtını gösterme.
- **Gizlilik** — Hafıza, sohbet ve davet bilgilerini kalıcı tarayıcı deposuna veya analitik loglarına yazma. Yetkisiz kartta güvenli bir “İçerik artık erişilebilir değil” mesajı göster.

### 2.2 Ne zaman istek yapılır?

- **Sorgu anahtarı** — Oturum nesli, kaynak, filtre veya kart kimliği ve cursor. Aynı anahtar için eş zamanlı okuma tek isteği paylaşır. Filtre değişince terk edilen isteği mümkünse iptal et. Geç sonuç etkin görünümü değiştiremez.
- **Sayfalama** — Akışta (published_at, id) azalan sırada opak cursor kullan. Sayfa başına en fazla 12 kart getir. İlk sayfadan sonra en fazla iki ek sayfayı otomatik yükle. Kullanıcı kaydırarak listenin sonuna yaklaştığında ve next_cursor varsa bir sayfa iste. Önceki yükleme bitmeden yenisini başlatma. Detay açıkken veya sekme görünmezken otomatik istek yok. İki başarılı ek sayfadan sonra yalnızca “Daha fazla göster” çalışır. Her dokunuş tek sayfa getirir. Son sayfada düğmeyi kaldır. Hata olursa otomatik döngüyü durdur ve aynı cursor için “Tekrar dene” sun. Bu kural yalnızca keşif akışındadır. Kartta ilk 5 denemeden sonrası kullanıcı isteğiyle gelir.
- **Güncellik** — Yüklenmiş akışı sırf zaman geçtiği için tekrar çekme. Yeni filtre ilk sayfadan başlar. Detaya yeni girişte erişimi doğrula. Yerel kaydetme ve arşivleme sonuçlarını anında uygula. Yetki kaybı veya içerik kaldırma öğrenildiği anda açık ekranın sorgu istemcisindeki ilgili kartı, geçmişini ve liste kopyalarını temizle. Gecikmiş yanıtların kartı geri yazmasını önle. Açık not aynı oturumda çıkış onayına kadar salt okunur kalır. Diğer kullanıcıların değişiklikleri bir sonraki ilgili sunucu yanıtında öğrenilir. Her yazma sunucuda yeniden yetkilendirilir.
- **Görüntüleme** — GET, ön yükleme ve liste kartı CardView yazmaz. Görünür detay ve etkin sekme koşulunda pilot PUT isteği ekranı bekletmeden gider. Yanıt kaybında aynı işlem güvenle yinelenebilir. Hata ekranda gösterilmez ve deneme paylaşımını engellemez. Kaybolan açılışı, ardından geçerli bir deneme geldiyse pilot raporu gösterir. Ayrıntılar [4D bölümünde](#4d--pilot-görüntülemesi).
- **Hızlı kaydet/kaldır** — Kart başına tek yazma uçuşta olsun. Yeni dokunuşlarda ekranda son seçimi göster. Önceki yanıt gelince hâlâ fark varsa son seçimi gönder. Daha önce başlamış liste okuması bu işlemi geri alamaz.
- **Yeniden deneme** — Okuma hatasında geçici ağ sorunu için en fazla bir otomatik tekrar önerilir. Yetki veya doğrulama hatasında tekrar yok. Kart ve deneme gönderiminde aynı mantıksal işlem aynı request_id ile tekrarlanır. Kart oluşturma için de sunucuda tekilleştirme gerekir. Sonucu belirsiz gönderimi yeni kimlikle otomatik tekrarlama.
- **Hata ayrımı** — 401 oturumu yenileme yoluna götürür. Kart veya geçmiş okumasında 403/404, kaydetme ve deneme yazmasında 404 ilgili veriyi kaldırır. Yazma 403 yanıtı Origin veya CSRF reddi de olabilir. Yazmayı tekrarlamadan yalnız kartı doğrula. Deneme 409 yanıtında güncel detayı kontrol et ve içerik değişene kadar gönderimi kapat. Deneme 422 yanıtındaki `detail` listesinden yalnız izinli `field` ve `code` değerlerini yerel hata metnine çevir. 429 sunucunun bekleme süresine uyar. Ağ kesilince form korunur. Kesin kaydetme hatasında geri al, belirsiz sonuçta yalnız ilgili kartı doğrula.

### 2.3 Başarılı akışta tarayıcı istek bütçesi

İlk açılış oturumlu, filtre önbellekte yok, detay pilot için uygun ve kullanıcı ilk sayfadan çıkmadan detayı açıp mevcut akışa döner. HTML, statik dosya ve medya istekleri JSON ve form çağrılarından ayrı ölçülür. [network.spec.ts](../../frontend/e2e/network.spec.ts) pilot üyesinin 5 ve 7 isteklik akışlarını Chromium’da adres ve sırayla sınar.

| Eylem | Ek veri isteği | Gereksiz çağrı kontrolü |
|---|---:|---|
| İlk akışı doğrudan aç | 0 | Bir HTML yanıtı ilk sayfayı taşır. Sunucu tarafındaki sorgu maliyeti ayrıca ölçülür. |
| Food filtresine geç | 1 | Diğer kategoriler çekilmez. |
| Detayı aç | 2 | Bir detay GET ve bir pilot PUT. Denemeler ayrıca çekilmez. |
| Kaydet | 1 | Tüm kayıt listesini tekrar okuma. |
| Deneme formunu aç | 0 | Seçenekler kart kategorisinden belirlenir. |
| Fotoğrafsız denemeyi paylaş | 1 | Sunucunun yanıtıyla güncelle. |
| Mevcut akışa geri dön | 0 | Konum ve kaydetme durumu korunur. |

Bu senaryoda B için toplam 5, ilk veriyi ek JSON isteğiyle alan A için 6 çağrı hedeflenir. İki seçenekte de kullanıcı işlemleri aynı maliyettedir. Her ek sayfa ve her manuel yenileme birer GET ekler. Kullanıcı iki otomatik yükleme sınırına ulaşırsa aynı B senaryosu 7 çağrıya çıkar. İlk HTML için Next.js sunucusunun FastAPI’ye yaptığı istek tarayıcı bütçesine dahil değildir.

### 4B.2 · Kart gönderimi

`POST /api/cards` için [örnekteki](../PLAN.md#4b2--kart-oluşturma-apisi--teknik-plan) alanları tek multipart gövdede gönder. `photo_equivalent=false` ise `photo_alt` zorunlu. Dosya adı değişebilir. İçeriği veya beyanı değiştirirken yeni UUID kullan. Yanıt kaybolursa aynı UUID ve aynı içerikle tekrarla. Oluşturma 201, aynı gönderim 200, çelişki 409 döner.

`GET /api/me/cards` yazarın kapatılanlar dışındaki kartlarını oluşturma zamanı ve kimliğe göre azalan sırada 12’şer verir. Her satırda gönderim numarası, reddedilen kartta son gerekçe bulunur. Bekleyen kartın fotoğrafı yazara ve inceleyenlere açıktır. Genel detay yayın bekler. 413 boyut, 422 alan hatasıdır. 503 ile Retry-After geldiyse belirtilen süreyi bekle.

### 4B.4 · Özel sayfalar ve tekrar davranışı

[Paylaş](../../frontend/app/cards/new/page.tsx) ve [Kartlarım](../../frontend/app/mine/page.tsx) her tam yüklemede sunucudan `GET /api/me/cards` çağırır. Ayrı bir oturum okuma rotası yoktur. Paylaş yalnız oturum bağlamını alır. Kartlarım ilk sayfayı `['mine']` altında `{ pages: [firstPage], pageParams: [null] }` biçiminde alır. Yazar satırları Keşfet ve Kaydedilenler önbelleğine karışmaz. Liste imleçle ve düğmeyle ilerler. İlk okuma hatasında yalnız yeniden deneme sunulur. Devam sayfasının hatasında önceki satırlar korunur.

[Fotoğraf seçimi](../../frontend/components/ui/PhotoInput.tsx) her dosya değişiminde önceki beyanı ve açıklamayı sıfırlar. Kaldırma veya formun kapanması önizleme adresini serbest bırakır. Metin tüm bilgiyi taşıyorsa görsel `alt=""` ile gösterilir. Aksi halde açıklama kullanılır. Eski kayıtta beyan yoksa mevcut açıklama, o da yoksa boş metin kullanılır. Görsel yüklenemezse anlamlı açıklama ekranda kalır.

Açık form, sonucu belirsiz gönderimin kırpılmış alanlarını ve özgün `File` nesnesini aynı istek kimliğiyle tutar. Kartta boş isteğe bağlı alanlar çıkarılır ve dakika sayıya çevrilir. Denemede hedef kart ve fotoğrafın varlığı gönderim yolunu belirler. Tekrar sırasında alanlar, beyan, açıklama ve dosya aynıysa aynı UUID kullanılır. Dış boşluk değişikliği 409 engelini kaldırmaz. İçerik veya dosya değişirse yeni gönderim kimliği kullanılır. Sunucu 413 döndürürse fotoğrafa, 422 döndürürse tanınan ilk hatalı alana odaklanılır. 403 ve 503 formu korur. `Retry-After` varsa beklenir. Başarılı deneme kimliğine göre tekilleştirilip en üste eklenir. Kaynak karta erişim kaybolursa yalnız o formun metin notu kurtarılabilir.

### 4C · İnceleme, düzeltme, arşiv ve kapatma

- **İnceleme** — [ReviewQueue](../../frontend/components/reviews/ReviewQueue.tsx) kartı kimliği ve gönderim numarasıyla ayırır. **Onayla**, o gönderimin fotoğrafı görünür biçimde yüklenene kadar kapalıdır ve nedenini yazar. Fotoğraf yüklenemezse kart yalnız reddedilebilir veya atlanabilir. 409 ve 404 kartı kuyruktan çıkarır, 403 kuyruğu temizler. Sonucu belirsiz kararda gerekçe kalır. Son sayfadan sonra kuyruk baştan bir kez daha okunur, çünkü yeniden gönderilen kart eski sırasını korur.
- **Fotoğraf adresi** — Sunucu her gönderimde aynı adresi verir. İstemci İnceleme’de, Kartlarım’da ve düzeltme formunda `?v=<submission>` ekleyerek değişen fotoğrafı yeniden yükler.
- **Düzeltme** — [CorrectionForm](../../frontend/components/cards/CorrectionForm.tsx) satırdan dolar ve sekme taslağına yazılmaz. Değişiklik varken çıkış onay ister. 409 ve 404 sonrası form görünür kalır ancak gönderilemez. Başarısız bir gönderimden sonra formdan çıkınca liste yeniden okunur, çünkü yanıtı kaybolan önceki gönderim kaydedilmiş olabilir.
- **Arşiv** — Deneme veya kaydetme 404 alırsa detay bir kez okunur. Kart arşivlenmişse salt okunur gösterilir ve gönderilmemiş not “Kart arşivlendi. Notun paylaşılmadı.” iletisiyle kalır. Sonucu bilinmeyen deneme aynı kimlikle yeniden gönderilebilir. Arşiv erişimi olmayan kişi yalnız “İçerik artık erişilebilir değil” görür.
- **Kapatma** — Başarıda detayın yerinde “Kart kapatıldı” başlığı odak alır. 403, 409, 503 veya yanıt kaybında diyalog ve gerekçe kalır. Geç yanıtlar kapatılan veya arşivlenen kartı listelere geri getiremez.
- **Bağlantı** — **İnceleme** yalnız `X-Reviewer: 1` başlığı alan kişiye görünür. Başlık yetki vermez, sunucu her istekte rolü veritabanından okur.

### 4D · Pilot görüntülemesi

- **Gönderim** — [usePilotView](../../frontend/lib/pilot.ts), `count_view` `true` ise açılış başına tek PUT gönderir. Diyalog ve tam sayfa aynı kodu kullanır. Detayın yeniden okunması yeni istek üretmez.
- **Gizli sekme** — Sekme görünür olana kadar bekler. Kart önce kapanırsa istek gönderilmez.
- **Hata** — Ağ hatası ve 5xx sonrasında hemen bir kez daha dener, sonra durur. 404 kartı kaldırmaz. 401 diğer isteklerdeki gibi oturumu bitirir. Eksik kalan kayıt, pilot sürerken hâlâ yayındaki kart yeniden açılınca tamamlanır.
- **Bilgilendirme** — Davet ekranı kabul düğmesinin üstünde “Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek için kaydedilir.” der.

## 3. Yoğun gün senaryosu · PoC sonrası

**Soru** — “Makarna yapmak istiyorum. Değişik tarif deneyen var mı?”

**Örnek yanıt** — “Ton balıklı makarnayı deneyebilirsin. Bu kartta sonuç paylaşan 10 kişinin 8’i son denemesinde beğendiğini söylemiş.”

Bu örnek 01’deki sentetik c42 verisini kullanır. Kartın altında **Tarifi aç** ve **Kaydet** bulunur. “Sayılar nasıl hesaplandı?” açıklaması son denemeleri ve mevcut kayıtları ayırır. İstatistikler yapılandırılmış sunucu verisinden çizilir. Mevcut politikada save_count null olduğundan kişisel kaydetme düğmesi gösterilir, toplu kayıt sayısı gösterilmez. Süre belirtilmemişse “hızlı” etiketi üretilmez.

**Neden bunu önerdin?** — Kartta yalnızca açıklamayı açan düğme görünür. Kullanıcı düğmeye basarsa veya sohbette sorarsa aynı açıklama açılır. “Sayılar nasıl hesaplandı?” bağlantısı ayrı kalır. Öneriyi etkileyen en fazla birkaç doğrulanmış neden gösterilir. Kullanıcının sonradan eklediği tercihler geçmiş önerinin nedeni gibi sunulmaz. Geçici referans sona erdiyse “Bu önerinin gerekçesi artık mevcut değil” gösterilir.

- Sonuç yoksa “Bu aramayla eşleşen bir kart bulamadım” ve aramayı genişletme seçeneği sun.
- Agent yanıt veremiyorsa mevcut kart araması veya kategori akışına geç. Kullanıcının sorusunu otomatik yayımlama.
- Kaynak sonradan arşivlenirse bağlantıyı kapat. Eski özeti güncel öneri olarak yeniden kullanma.

## 4. Hafıza kontrolü ve davranış olayları

**Ayarlar → Hafıza** ekranı her kayıtta tercih, kaynak türü, geçerlilik ve “Neden hatırlanıyor?” bilgisini gösterir. “Düzenle”, “Unut” ve kişiselleştirmeyi duraklat ayrı işlemlerdir. Duraklatma mevcut kayıtları silmez. Sohbette yapılan değişiklik ayarlara ve diğer açık sekmelere yansır.

Düşük riskli otomatik kayıtta kısa bir bildirim ve geri alma sunulur. Hassas bilgi kalıcılaştırılmadan önce kapsam ve süre gösterilir. İzin verilmezse kalıcı kayıt yapılmaz. Belirsiz unutma talebinde yalnızca kullanıcıya ait ilgili seçenekler sunulur.

PoC’de yalnızca §2’deki pilot CardView ölçümü vardır. Agent aşamasında izinli kullanıcı kartı bilinçli olarak açıp detay görünür olduğunda `detail_open` üretilir. Bir gezinme için tek olay gönderilir. Yeniden render, sekmeye dönme, ön yükleme ve otomatik sayfalama açılış sayılmaz. Görünür süre ayrı `visible_duration` olayıdır. Her kesintisiz aralık için tek kimlik kullanılır. Tekrar gönderimde aynı kimlik korunur. Bookmark ve Trial için istemci ek Signal göndermez.

Kart detay overlay’i açılır açılmaz arka plandaki kartların sayaçları durur. Overlay açıkken yalnızca öndeki, gerçekten görünür detay ölçülür. Overlay kapanınca yalnızca hâlâ görünür ve izinli kartların sayaçları yeniden çalışır. Aradaki süre eklenmez. Sekme arka plana geçtiğinde, kart görünmez olduğunda veya oturum kapandığında süre durur. İzin geri çekilince sayaçlar durur ve bekleyen olaylar atılır.

İzin ekranı, önerileri kişiselleştirmede son 30 günle sınırlı olarak hangi kart etkileşimlerinin kullanıldığını açıklar. Bunlar bilinçli detay açılışları, görünür süre, kaydetmeler ve bildirilen deneme sonuçlarıdır. İzin geri alındığında açık kişisel gerekçeler ve önbellek temizlenir. Yeni izin eski sinyalleri canlandırmaz. Kişiselleştirme duraklatıldığında davranış toplama ve kullanım durur. Açık tercihler silinmez. Duraklatma ve izni geri alma ayrı işlemlerdir.

Açık tercih değişikliğini sunucu onayladığında ayarları hemen yenile. Belirsiz ifadede mevcut değeri koru ve agent’ın sorusunu göster. Arka plan temizliği sürerken kayıt önerilerden çıkarılmışsa “Artık kullanılmıyor, silme sürüyor” göster.

## 5. Kabul testleri

1. Bağlantı koptuğunda yeniden gönderilen deneme tek kez görünür. İkinci gerçek deneme ayrı satırdır.
2. Cihazda hesap değiştirince önceki kişinin kayıtları, önerileri ve hafızası görünmez.
3. Gizli sayı için sıfır, “çok kaydedildi” veya yer tutucu üretilmez. Deneme yoksa beğeni oranı gösterilmez.
4. Sohbette unutulan tercih ayarlardan ve bir sonraki öneriden çıkar. Sunucu hatasında başarı bildirimi gösterilmez.
5. Klavye ile filtreleme, deneme ve hafıza silme tamamlanabilir. Form hataları alanla ilişkilidir. Sonuç değişimi ekran okuyucuya bildirilir.
6. Agent özelliği kapalıyken PoC ekranları ek servis çağrısı olmadan çalışır.
7. Kullanıcı istemeden kişisel açıklama isteği gönderilmez. Düğme ve sohbet aynı öneri için aynı doğrulanmış gerekçeleri döndürür.
8. İzin iptalinde açık gerekçe kapanır. Geç dönen eski yanıt ekrana taşınmaz. Belirsiz düzeltme onaylanmadan tercih değişmez.
9. Food yanıtı Life Hacks seçildikten sonra gelirse görünüm değişmez. Kaydetme, daha eski bir GET yüzünden geri alınmaz.
10. Arka plan sekmesinde önceden açılan detay görüntüleme yazmaz. Kullanıcı geçiş yaptığında uygun kart için ilk kayıt oluşur.
11. Arşivlenmiş kartta bekleyen deneme reddedilirse metin korunur. Kullanıcı kartı yeniden açmak zorunda kalmaz.
12. §2.3 senaryosunda ağ günlüğünde aynı ilk sayfanın ikinci okuması, kart başına GET ve agent uç noktası çağrısı bulunmaz.
13. İlk 12 kart ve iki tam ek sayfa sonrasında 36 kart görünür. Devam verisi olsa da düğmeye basmadan dördüncü sayfa istenmez. Son sayfa erken biterse ek istek yapılmaz.
14. Akıştan açılan kartı geri tuşuyla kapatınca konum, odak ve otomatik yükleme sayacı değişmez. Aynı bağlantı yeni sekmede tam sayfa açılır.
15. Kart formundan ayrılıp dönünce taslak geri gelir. Sayfa yenilenince metin korunur, fotoğraf tekrar istenir. Çıkıştan sonra başka hesap taslağı göremez.
16. Başka bir kullanıcı kart yayımladığında açık akış yer değiştirmez. Manuel yenileme tek GET üretir. Hata olursa liste ve konum korunur.
17. PoC sonrası davranış izni açıkken API yüklemesi ve otomatik sayfalama tek başına sinyal üretmez. Görünür önizleme yalnızca süreye katkıda bulunur. Bilinçli açılan detay görünür olduğunda ayrı bir açılış olayı oluşur.
18. PoC sonrası zaman kontrollü testte kart detay overlay’i beş dakika açıkken arka plan kartlarının sayaçları ilerlemez. Kapatınca yalnızca görünür ve izinli kartların ölçümü devam eder. Overlay açıkken izin geri alınırsa kapanışta ölçüm yeniden başlamaz.
19. Sunucuda otomatik kayıt eklendiğinde taslağı geri yükleme yalnızca sahibinin kart formunda çalışır. Taslak alanları analitik veya davranış olaylarında bulunmaz. Formdan vazgeçme agent’a veri göndermez.
20. Oturum A’nın recommendation_id değeri oturum B’de açıklama açmaz. save_count null olduğunda sayı veya popülerlik iddiası gösterilmez.
21. Kaydetme ve deneme, ilgili işlemin dışında davranış POST isteği üretmez. Aynı süre olayının ağ tekrarı ikinci kayıt oluşturmaz.

## 6. İlk sürüm doğrulaması

Playwright ile ilk HTML’de kartları, hydration sonrasında gereksiz tekrar isteği olmadığını ve geri dönüşte konumun korunduğunu doğrula. PoC’de ikinci bir SPA prototipi veya sürekli performans izleme kurulmaz. Performans sorunu ortaya çıkarsa ilk kartın kullanılabilir olma süresi, sunucular arası gecikme ve aktarılan veri boyutunu aynı cihaz ve ağ koşullarında karşılaştır.
