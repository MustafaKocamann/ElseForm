# ElseForm | 02 · İstemci mimarisi

**v0.7 · İstemci sözleşmesi**

**Uyumluluk** — SPEC v0.3 · TECH_STACK v1.0 · 01 Veri v0.6 · 02 İstemci v0.7 · 03 Agent ve hafıza v0.6

İstemci, kullanıcının gördüğü durumu ve bekleyen işlemleri yönetir. Erişim, yayın, topluluk hesapları ve hafıza kararları sunucuda uygulanır. Rotalar ve API adları öneridir.

**Onaylanan kararlar · PoC sonrası** — İzinli davranış sinyalleri için 30 günlük pencere, açık değişikliklerde doğrudan güncelleme ve belirsizlikte soru, Hot Path + Background Processing ve kullanıcı isteğiyle öneri açıklaması.

**Onaylanan istemci kararları**

| Konu | PoC | Sonraki aşama |
|---|---|---|
| D · Keşif | Sınırlı otomatik yükleme, ardından “Daha fazla göster” | Sınırı kullanım verisiyle değerlendir |
| D · Kart detayı | Akıştan açıldığında karta özgü URL ile overlay, doğrudan bağlantıda tam sayfa | Aynı gezinme modeli |
| B → D · Kart taslağı | Oturum içinde koruma | Sunucuda otomatik taslak |
| C → D · Yeni yayınlar | Manuel yenileme | “Yeni keşifler” bildirimi, dokununca yenileme |

[Metin sınırları ve sayfalama](../SPEC.md#21-kullanıcı-akışı) onaylandı. Diğer sayısal sınırlar ve tarayıcı depolama yöntemi pilot için uygulama önerileridir.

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
| PoC | /mine ve /review | Yazar kendi yayın durumunu, inceleyen yetkili kuyruğu görür. Yazar kendini onaylayamaz. |
| PoC sonrası | /ask · DiscoveryChat | Soruyu al, kaynak kartları ve doğrulanmış özetleri göster. Karttan geri dönünce konuşma konumunu koru. |
| PoC sonrası | /settings/memory · MemorySettings | Hafızayı gör, düzenle, unut, izinleri değiştir. Sohbetle aynı servisi kullan. |

Ana uygulama kabuğu oturumu ve yönlendirmeyi yönetir. Feed, SavedList ve DiscoveryChat aynı CardPreview bileşenini kullanır. CardPreview içinde kişisel kaydetme durumu ile toplu kaydetme sayısı farklı alanlardır.

### 1.1 Kullanıcının kaldığı yeri koru

- Mobilde Keşfet, Paylaş ve Kaydedilenler ana eylemlerdir. İnceleme kuyruğu yalnızca ilgili rolde görünür. PoC sırasında agent ekranları ve kodları yüklenmez.
- Kartın başlığı detaya giden bağlantı, kaydetme düğmesi ayrı kontrol olur. Kaydetmek kartı açmaz. İlk ekran görseline öncelik ver. Diğerlerinde uygun boyutlu küçük görsel, sabit en-boy oranı ve görünür alana yaklaşınca yükleme kullan.
- Akıştan açılan kart, adresi `/cards/{id}` olarak değiştirir ve akışın üzerinde bir diyalog olarak görünür. Alttaki liste kaymaz, odak diyaloğun içinde kalır. Geri, Escape ve kapat aynı geçmiş adımını geri alır. Filtre, yüklenmiş sayfalar, otomatik yükleme sayacı, kart konumu ve odak korunur. Kart kaldırıldıysa sıradaki karta dön.
- Doğrudan bağlantı, yeni sekme ve sayfa yenileme aynı kartı tam sayfa açar. Geçmişte akış yoksa “Keşfe dön” sunulur. İki görünüm de aynı detay bileşenini, erişim kontrolünü ve görüntüleme kuralını kullanır.
- Deneme formu detayın içinde açılır. İlk denemede “Denedim”, kayıt sonrasında “Tekrar denedim” gösterilir. Kapatınca odak açan düğmeye döner. Kaydedilmemiş metin varsa çıkmadan önce uyar.
- İlk açılışta veri henüz yoksa yer tutucu kullan. Yenileme sırasında mevcut listeyi koru. Boş sonuç ile ağ hatasını ayır. Görsel bozulduğunda başlık ve eylemler erişilebilir kalır.

### 1.2 Kart taslağı ve yeni yayınlar

**Kart oluşturma** — Aynı hesap, sekme ve oturum için tek taslak önerilir. Metin, kategori ve süre alanlarını oturum anahtarıyla ayrılmış sessionStorage içinde tut. Başarıyla gönderme, açıkça vazgeçme, hesap değişimi veya oturum bitişinde temizle. Depolama kullanılamazsa bellekte tut ve kullanıcıyı bilgilendir. Taslağı yalnızca geçerli oturum doğrulandıktan sonra geri getir. Fotoğraf uygulama belleğinde kalır. Sayfa yenilenirse metin geri gelir ve kullanıcıdan görseli tekrar seçmesi istenir. Sekme kapatıldıktan sonra kurtarma garantisi verilmez. Taslak için PoC’de API çağrısı yapılmaz.

**Yeni yayınlar** — Açık listede “Yenile” düğmesi ilk sayfayı bir kez ister. Yanıt gelene kadar liste ve konum korunur. Başarıda filtreyi koruyarak en üste dön, sonraki sayfaları ve sayacı sıfırla. Hata olursa konum ve mevcut kartlar değişmez. Sekmeye dönmek veya detayı kapatmak yeni yayın sorgusu başlatmaz.

**Sonraki aşama** — Sunucuda kullanıcıya özel, sürümlü otomatik taslaklar ve “Yeni keşifler” bildirimi planlanır. Bildirim listeyi kendiliğinden değiştirmez. Bu aşamanın taşıma yöntemi henüz seçilmedi. PoC’de taslak uç noktası, polling veya canlı bağlantı gerekmez.

**Taslak gizliliği** — Taslak içeriği sahibinin kart formuyla sınırlıdır. Sunucu tarafı otomatik kayıt eklendiğinde de taslak verisi agent’a, davranış olaylarına veya analitiğe gönderilmez. Kartın incelemeye gönderilmesi içeriği önerilere açmaz. Yayın uygunluğu sunucuda doğrulanır (01 §3, 03 §4).

## 2. Ekran ve API sözleşmesi

Tarayıcı rotaları §1’de, JSON istekleri aşağıda `/api` öneki atlanarak gösterilmiştir. İlk doğrudan açılışta erişim denetimi ve o rotanın ilk sorgusu sunucuda çalışır. Aynı anahtar ve zaman damgasıyla istemci önbelleği başlatılır. Ekran açılır açılmaz aynı sorgu tekrarlanmaz. Kişisel HTML ve JSON ortak önbelleğe girmez. Tarayıcı /api yoluyla FastAPI’ye erişir. İlk SSR sorgusu sunucu tarafında doğrudan FastAPI’ye gider.

| İşlem | Önerilen istek | Başarı ve hata davranışı |
|---|---|---|
| Daveti kabul et | POST /invites/accept | Yalnızca kullanıcının kabulüyle çalışır. Bağlantı önizlemesi daveti tüketmez. |
| Akış ve filtre | GET /cards?category=food&cursor=… | Özetler, küçük görsel, yazar, is_saved ve next_cursor birlikte gelir. Görünmeyen kategoriler veya kart başına kayıt durumu ayrıca çekilmez. |
| Kartı aç | GET /cards/{id} | Detay, izinli eylemler, is_saved ve ilk deneme sayfası birlikte gelir. Kart önizlemesi tam detay sayılmaz. |
| Devamını göster | GET /cards/{id}/trials?cursor=… | Sonraki denemeler yalnızca kullanıcı isterse gelir. Kimliğe göre tekilleştir. |
| Pilot görüntülemesi | PUT /me/pilot/views/{id} | Yalnızca etkin pilotta uygun kart detayı gerçekten görünür olduğunda. Sunucu üyelik, sahiplik ve yayın durumunu denetler. Aynı pilot-kullanıcı-kart ilk zamanı korunur. |
| Kaydedilenler, kartlarım, inceleme | GET /me/bookmarks, /me/cards veya /reviews/pending | Yalnızca açılan listenin ilk sayfası. Kuyruk için sunucu rol kontrolü gerekir. |
| İnceleme | POST /cards/{id}/reviews | Onay veya gerekçe ile ret. Eski durumla çakışmada yalnız ilgili kartı doğrula. |
| Kart gönder | POST /cards veya reddedilen kart için POST /cards/{id}/resubmit | Form ve görsel birlikte gider. Onaylı yanıt gelince pending göster. Başarıdan önce akışa ekleme. |
| Fotoğrafsız sonuç | POST /cards/{id}/trials | JSON gövdesinde yalnız `outcome`, `note` ve `request_id` gönder. 200 yanıtı doğrudan `TrialView` döndürür. Kimliğine göre ekle veya güncelle. |
| Fotoğraflı sonuç | POST /cards/{id}/trials/with-photo | Aynı üç alanı, tek `photo` dosyasını ve `photo_equivalent` beyanını multipart olarak gönder. `false` için kırpılmış `photo_alt` zorunlu, `true` için isteğe bağlıdır. Sınır 350 karakterdir. Yanıt yine 200 ve `TrialView` olur. |
| Deneme görseli | GET /cards/{id}/trials/{trial_id}/photo | Sunucunun verdiği URL’yi oturumla kullan. Yayın kalkarsa 404 döner. WebP yanıtını kalıcı olarak saklama. |
| Kaydet / kaldır | PUT veya DELETE /me/bookmarks/{id} | Düğmeyi anında güncelle. Sunucunun döndürdüğü is_saved ile akış, detay ve açık kayıt listesini eşitle. |
| Arşiv | POST /cards/{id}/archive | Akış, kayıtlar, detay ve açık öneri kartlarını geçersiz kıl. |
| Soru | POST /threads/{id}/questions | Her öneri için recommendation_id, kaynak kart ve izin verilen topluluk sayıları döner. Kimlik oturumdan gelir. |
| Açıklama | GET /me/recommendations/{recommendation_id}/reasons | Yalnız talep üzerine. Kullanıcı, oturum, izin ve kaynaklar tekrar denetlenir. |
| Hafıza | GET /me/memories, PATCH veya DELETE /me/memories/{id} | Sürüm çakışmasında yeniden getir. Silme tüm kopyalarda bitene kadar durumu “Siliniyor” göster. |
| Davranış · PoC sonrası | POST /me/signals | Yalnız izinli olaylar. detail_open veya visible_duration, event_id, card_id, occurred_at ve consent_id gönderilir. visible_ms sadece süre için geçerlidir. 01 §3 uygulanır. |

İki gönderim de `elseform` oturumu, Origin ve X-CSRF-Token gerektirir. Yanıt, detay ve geçmiş aynı `TrialView` alanlarını taşır. Fotoğraf yoksa `photo`, `photo_alt` ve `photo_equivalent` null gelir. Eski bir fotoğrafta yalnız URL dolu olabilir. `is_owner` denemeyi kart yazarının yaptığını belirtir. Sonucu belirsiz isteği aynı UUID ve özgün dosyayla yinele. Dosya adı değişebilir. Aynı hesapta aynı UUID ile rota, kart, içerik veya beyan değişirse erişilebilir hedefte 409 döner. Kapasite doluysa 503 yanıtındaki `Retry-After` değerini izle. [4B.3](../PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) boyunca tarayıcı JSON gönderir. Fotoğraf seçimi ve gösterimi 4B.4 kapsamındadır.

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
- **Görüntüleme** — GET, ön yükleme ve liste kartı CardView yazmaz. Görünür detay ve etkin sekme koşulunda pilot PUT isteği ekranı bekletmeden gider. Yanıt kaybında aynı işlem güvenle yinelenebilir. Kalıcı hata metriklerde izlenir. Deneme paylaşımı engellenmez.
- **Hızlı kaydet/kaldır** — Kart başına tek yazma uçuşta olsun. Yeni dokunuşlarda ekranda son seçimi göster. Önceki yanıt gelince hâlâ fark varsa son seçimi gönder. Daha önce başlamış liste okuması bu işlemi geri alamaz.
- **Yeniden deneme** — Okuma hatasında geçici ağ sorunu için en fazla bir otomatik tekrar önerilir. Yetki veya doğrulama hatasında tekrar yok. Kart ve deneme gönderiminde aynı mantıksal işlem aynı request_id ile tekrarlanır. Kart oluşturma için de sunucuda tekilleştirme gerekir. Sonucu belirsiz gönderimi yeni kimlikle otomatik tekrarlama.
- **Hata ayrımı** — 401 oturumu yenileme yoluna götürür. Kart veya geçmiş okumasında 403/404, kaydetme ve deneme yazmasında 404 ilgili veriyi kaldırır. Yazma 403 yanıtı Origin veya CSRF reddi de olabilir. Yazmayı tekrarlamadan yalnız kartı doğrula. Deneme 409 yanıtında güncel detayı kontrol et ve içerik değişene kadar gönderimi kapat. Deneme 422 yanıtındaki `detail` listesinden yalnız izinli `field` ve `code` değerlerini yerel hata metnine çevir. 429 sunucunun bekleme süresine uyar. Ağ kesilince form korunur. Kesin kaydetme hatasında geri al, belirsiz sonuçta yalnız ilgili kartı doğrula.

### 2.3 Başarılı akışta tarayıcı istek bütçesi

İlk açılış oturumlu, filtre önbellekte yok, detay pilot için uygun ve kullanıcı ilk sayfadan çıkmadan detayı açıp mevcut akışa döner. HTML, statik dosya ve medya istekleri JSON ve form çağrılarından ayrı ölçülür. Bunlar test hedefidir.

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

`GET /api/me/cards` yalnız yazarın pending ve published kartlarını oluşturma zamanı ve kimliğe göre azalan sırada 12’şer verir. Bekleyen kartın fotoğrafı yalnız yazara açıktır. Genel detay yayın bekler. 413 boyut, 422 alan hatasıdır. 503 ile Retry-After geldiyse belirtilen süreyi bekle.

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
