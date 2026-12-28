# ElseForm · Ürün tasarım spesifikasyonu

**v0.1 · 13 Aralık 2026 · Onaylandı**

**Deneme Defteri.** Bir katılımcı akışta bir fikir görür, uygulamak için gerekenleri öğrenir ve daha sonra aynı kartta ne olduğunu anlatır. Fotoğraf fikri tanıtır. Kartın asıl değeri, tarifin hemen altında biriken farklı deneyimlerden gelir.

[Ürün niyeti](../INTENT.md) hedefi, [SPEC v0.3](../SPEC.md) R1–R8 ürün davranışını, [istemci v0.7](../client/client_architecture_spec.md) gezinti ve istek sınırlarını, [veri v0.6](../data/architecture_spec.md) kayıtların anlamını, [TECH_STACK v1.0](../TECH_STACK.md) araçları belirler. [DESIGN.md](../../DESIGN.md) onaylı görsel değerleri ve bileşen kurallarını tanımlar. K9–K10 hedefleri uygulamada doğrulanacak. Onay, yeni bir API veya veri alanı tanımlamaz.

## A · Ürün tasarımı

### A1 · Kimin hangi sorununu çözüyoruz?

Gündelik bir buluş çoğu zaman sahibinde kalır. Paylaşılsa bile başka birinin ne denediğini, neyin işe yaramadığını bulmak zordur. ElseForm aynı kaynakta **fikir → uygulama → deneyim** ilişkisini korur. Bir kişinin ikinci denemesi ilkini silmez. Bu sayede yeni gelen biri, kendi koşullarına benzeyen notu bulabilir.

| Kullanıcı ve ihtiyaç | En değerli eylem | Tasarım karşılığı ve dayanak |
|---|---|---|
| Fikri keşfeden kişi “Bunu elimdekilerle yapabilir miyim?” diye sorar. | Detayı açar, gerekirse kaydeder. | Başlık, gerçek fotoğraf, kategori ve yazar akışta. Farklılık, varsa malzeme ve süre, ardından adımlar detayda. Kayıt özel ve sıralamadan bağımsızdır. R5–R6 |
| Deneyen kişi kendi koşullarını ve sonucu aktarmak ister. | Kaynakta **Denedim** ile bir sonuç ve kısa not bırakır. | En kısa yol fotoğrafsız da tamamlanır. Üç seçeneğin ağırlığı eşittir. Sonuç aynı karttaki deneme listesinin başına eklenir. R1–R2 |
| Fikri uyarlayan kişi ikinci seferde neyi değiştirdiğini anlatmak ister. | **Tekrar denedim** ile ayrı kayıt açar. | Önceki not korunur. Farkı yeni notta anlatır. Yeni kart ya da sürüm oluşmaz. R1 |
| Fikrin sahibi anlaşılır biçimde paylaşmak ve süreci izlemek ister. | Kartı incelemeye gönderir, gerekirse düzeltir. | “Neyi farklı yaptın?” sorusu, durum ve ret gerekçesi bir sonraki adımı açıklar. Kendi denemesi etiketlidir. R3–R5, R8 |
| Yetkili inceleyen riskli içeriği yayımdan önce ayırır. | İçeriği inceler, onaylar veya gerekçeyle reddeder. | Ayrı yetkili kuyruk, tam görsel ve adımlar, belirsizlikte bekletme. R4 |

Öncelik, davetle gelen kişinin başkasının kartına ilk geçerli sonucunu bırakabilmesidir. Kart yazmak katılım şartı değildir. Kaydetme daha sonra dönmeye yarar. Deneme veya beğeni anlamına gelmez. İlk iki içerik kategorisi Food ve Life Hacks. Pilot kitlesinin kesin dağılımı henüz belirlenmedi.

### A2 · Aynı görev için üç yön

Her yönde ilk ekran aynı kronolojik veriyi ve filtreleri taşır. Karşılaştırma, telefonda bir fikri seçip daha sonra not ekleme görevine dayanan tasarım değerlendirmesidir. Henüz kullanıcı veya hız ölçümü yoktur.

| Ölçüt | Deneme Defteri | Fotoğraf Albümü | Atölye Dizini |
|---|---|---|---|
| Marka ve ilk görünüm | Krem sayfa, mürekkep yeşili, fotoğrafın altında dizilmiş serif başlık. Detayda kaynak ile notlar aynı sol çizgiye bağlanır. | Koyu zemin, büyük kare fotoğraf ve altında kısa künye. Detayda görsel tüm genişliği alır. | Açık zemin, sıkı dizilmiş satırlar, solda küçük kare görsel, sağda başlık ve yazar. Detayda metin önce gelir. |
| Kullanılabilirlik | Fikri ve nasıl yapıldığını birlikte okumak kolay. Dizine göre ekranda daha az fikir var. | Görerek seçmek hızlı. Uzun görsel, adımları ve sonuçları aşağı iter. | Bilinen bir başlığı tekrar bulmak hızlı. Küçük fotoğrafta alışılmadık kullanım anlaşılmayabilir. |
| Özgünlük | Kaynağın altındaki imzalı notlar, aynı fikrin farklı sonuçlarını görünür kılar. | Fotoğraf kalitesi kimliği belirler. Sıradan bir galeriye benzeme riski yüksek. | Arşiv düzeni belirgin. Kişisel katkı kolayca liste kaydı gibi görünebilir. |
| Erişilebilirlik | Opak metin yüzeyi ve tek okuma sırası. Çizgiye eşlik eden gerçek başlıklar gerekir. | Fotoğraftan ayrı metin alanı gerekir. Büyütmede içerik daha çok kayar. | Satırlar yakınlaştırmada büyümeli. Kayıt hedefi ve uzun Türkçe başlıklar yatay alanda yarışır. |
| Performans | Sabit oranlı önizleme ve iki yazı ailesinin maliyeti var. Efekt katmanı yok. | İlk büyük görsel en yüksek aktarım riskini taşır. | Küçük görseller ve tek aile en düşük aktarım potansiyeline sahip. |
| Uygulanabilirlik | Ortak önizleme, detay ve deneme satırı mevcut yanıtlara uyar. | Görsel kalitesi ve kırpma için daha fazla cihaz testi gerekir. | Basit liste yeterli. Dar ekranda satırların yeniden düzenlenmesi gerekir. |

**Seçim gerekçesi.** Albüm keşfin ilk anını, dizin tekrar bulmayı güçlendirir. Deneme Defteri her iki işi desteklerken asıl pilot sorusuna yer açar. Kullanıcı, nasıl yapıldığını okuduğu yerde başkalarının çekincelerini de görür ve kendi sonucunu bırakır. Karşılığında daha seyrek bir akışı ve sınırlı bir yazı tipi bütçesini kabul ediyoruz.

### A3 · İlkeler ve kaçınılacak kalıplar

- **Fikri önce anlaşılır kıl.** İlk karttan önce tanıtım alanı, tur veya yeni kart yazma zorunluluğu yok. Varsa süreyi aynen göster. Eksik süreden “hızlı” çıkarımı yapma.
- **Deneyimi sahibine bağla.** Sonuçlar kişisel gözlemdir. Yıldız, başarı yüzdesi, popülerlik rozeti, toplu kayıt sayısı ve kategoriler arası puan gösterme. Olumsuz sonucu hata rengine boyama.
- **Bir eylemin bedelini açıkla.** “Kaydet” kişisel listeyi, “İncelemeye gönder” yayın sürecini, “Sonucu paylaş” kaynak karttaki denemeyi değiştirir. Başarı mesajını sunucu yanıtına bağla.
- **Kaldığı yeri koru.** Listeyi habersiz yenileme, bağlantı kesildiğinde notu silme, arayüze gizli kaydırma hareketiyle erişilen işlem ekleme.
- **Kapsamı görünürlükle de koru.** Remix, takip, mesaj, kişiselleştirme, sohbet, hafıza, otomatik moderasyon ve Google girişi için pasif yer tutucu veya yüklenen modül yok. [Agent sınırı](../agent/memory_architecture_spec.md) PoC sonrasına aittir.

## B · Görsel tasarım sistemi

### B1 · Sayfanın ayırt edici düzeni

Akışta her fikrin fotoğrafı ile künyesi tek bir bütün oluşturur. Kategori ve yazar aynı satırda, başlık hemen altında yer alır. Kaydetme düğmesi sağdadır. Daralınca düğme alt satıra iner. Başlık ve fotoğraf aynı bağlantı içinde tek odak durağıdır. Fotoğraf üzerinde metin, rozet veya işlem yoktur.

Detayda fotoğraftan sonra **Fikir** ile **Denemeler** başlıkları aynı kenar çizgisine oturur. Çizgi ve metin aralığı [aynı ölçülere](../../DESIGN.md#shapes) bağlıdır. Kaynakta yeşil çizgi, denemelerde kiremit rengi kısa çentikler her notun başlangıcını işaretler. Çizgi dekoratiftir. Yazar, sonuç ve not her satırda metin olarak okunur. Bir not diğerinin yanıtı gibi içeri girmez. Hiyerarşi başlıklar ve sıralı listeyle de anlaşılır.

**Örnek detay · temsili içerik**

> Life Hacks · Ece
>
> **Kaset kutusundan telefon standı**
>
> **Fikir** — Kutunun kapağını ters açıp telefonu oluğa oturttum.
>
> **Gerekenler** — Boş kaset kutusu
>
> **Nasıl yaptım?** Kutuyu düz bir zemine koydum. Kapağı arkaya çevirdim ve telefonu yatay yerleştirdim.
>
> **Denedim**
>
> **Denemeler**
>
> **Kısmen işe yaradı** · Can
>
> Kalın kılıfla sığmadı. Kılıfı çıkarınca yatay durdu.
>
> **İşe yaradı** · Ece · Kart sahibi
>
> Bu kez daha küçük bir telefonla denedim.

Bu örnekte ikinci not ilkinden daha olumlu olsa da aynı ağırlıkta görünür. Okuyucu kendi telefonuna dair kararı notlardan çıkarabilir.

### B2 · Renkler ve yüzeyler

[Açık ve koyu tema](../../DESIGN.md#colors) sistem tercihine uyar. Metin opak yüzeydedir. [Atmospheric Glass](atmospheric-glass.md) örneğinden yalnızca [katman ayrımı](../../DESIGN.md#elevation--depth) alınır. Renkleri değiştirirken tüm izinli zeminlerde metin, sınır, odak ve eylem çiftlerini yeniden ölç.

### B3 · Yazı, ölçü ve yerleşim

[Tipografi](../../DESIGN.md#typography) fikir başlığını adımlardan ve sonuçlardan ayırır. [Yerleşim](../../DESIGN.md#layout) ile [çizgi, köşe ve ikon kuralları](../../DESIGN.md#shapes) liste ve detay için ortaktır. [Responsive notları](responsive-design-notes.md) uygulama örnekleri sunar.

### B4 · Bileşen ve hareket kuralları

[Bileşenler](../../DESIGN.md#components) etkileşim, odak, bekleme, hata ve başarı durumlarını tanımlar. [Hareket](../../DESIGN.md#motion--micro-interaction) işlem sonucunu veya gezinmeyi geciktirmez. Sonuç seçeneklerinin görsel ağırlığı eşittir.

## C · Deneyim mimarisi

### C1 · İlk ziyaret ve gezinme

1. **Davet · `/invite`** — “Bir fikir bul, dene ve nasıl gittiğini paylaş.” İlk katılımda görünen ad, “Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek için kaydedilir.” cümlesi ve “Daveti kabul et”. Davet belirtecini adres geçmişinden temizle. Yalnızca açık kabul daveti tüketir. Geçersiz, kullanılmış veya süresi dolmuş bağlantıda pilot sorumlusundan yeni bağlantı istemeyi anlat. Yeniden erişim aynı hesaba döner.
2. **Keşfet · `/`** — İlk katılım akışa açılır. Başlık ve Yenile, Tümü / Food / Life Hacks, ardından ilk kart. Kaydetmeyi öğrenmek için ayrıca tur gerekmez. Yeni oturumda özel liste ana gezinmeden ulaşılabilir.
3. **Ana gezinme** — Mobilde altta Keşfet, Paylaş (`/cards/new`) ve Kaydedilenler (`/saved`). Üstte ElseForm, Kartlarım (`/mine`) ve yalnızca yetkiliye İnceleme (`/review`). [Geniş görünümde](../../DESIGN.md#layout) aynı bağlantılar üstte tek gezinme alanında. Aktif sayfayı metin, alt çizgi ve `aria-current` ile belirt. Dar alanda etiketler sarılır. Alt alan güvenli ekran boşluğunu hesaba katar, son öğeyi ve odağı örtmez.
4. **Özel liste** — “Kaydedilenler” başlığının altında “Yalnızca sen görebilirsin.” Aynı önizlemeden kartı aç. Kayıttan çıkarma yalnızca ilişkiyi kaldırır. Liste boşalınca “Henüz kart kaydetmedin” ve “Keşfet” göster.

### C2 · Keşif, kaydetme ve geri dönüş

- **Filtre** — Seçimi URL’ye yaz, imleci sıfırla ve yeni kategoriyi ilk sayfadan aç. Odak filtrede kalır. Geç yanıt son seçimi değiştiremez. Sıra yayın zamanı ve kimliğe göre azalan. Eşleşme yoksa “Bu kategoride henüz kart yok” ve “Tümünü göster”. Tümü boşsa “Henüz yayımlanmış kart yok” ve “Yenile”.
- **Kaydırma** — Sayfa başına 12 kart göster. İlk sayfadan sonra en fazla iki başarılı otomatik ek sayfa yükle. Son yaklaştığında devam imleci varsa tek sayfa iste. Gizli sekme veya açık detayda dur. Sonra yalnız “Daha fazla göster” ile birer sayfa getir. Hata otomatik yüklemeyi durdurur. “Tekrar dene” aynı imleci kullanır. Veri bittiğinde düğmeyi kaldır. Elle yüklemede ilk yeni başlığa odaklan, otomatik yükleme odağı taşımaz.
- **Yenile** — Bir istek boyunca liste ve konum sabit. Başarıda aynı filtreyle başa dön, ek sayfaları ve sayacı sıfırla. Hatada “Yenilenemedi. Önceki kartları görüyorsun.” Sekmeye dönüş veya detayın kapanması yenileme tetiklemez.
- **Kaydet** — Kartı açmadan ve sırasını değiştirmeden sonucu göster. “Kaydedildi” düğmesinin erişilebilir adı örneğin “Kaydedildi, kayıttan çıkar — Kaset kutusundan telefon standı”. Kart başına aynı anda tek yazma. Son seçim farklıysa yanıt ardından uygula. Sunucunun `is_saved` değerini akış, detay ve açık listeyle eşitle. Belirsiz yanıtta yalnız o kartı doğrula.
- **Detay · `/cards/{id}`** — Akıştan ve Kaydedilenler’den açıldığında adres değişir. Diyalog dar ekranda görünümü kaplar, [diyalog eşiğinden](../../DESIGN.md#layout) itibaren ortalanır. İçerik tek alanda kayar, arka plan hareketsiz ve etkileşime kapalıdır. Başlık odak alır, Tab ve Shift+Tab içeride dolaşır. Kapat, Escape ve tarayıcı geri aynı geçmiş adımını geri alır. Önceki filtre, sayfalar, sayaç, konum ve tetikleyici odak geri gelir. Kart kaybolduysa sıradaki başlığı, o da yoksa liste başlığını hedefle.
- **Doğrudan giriş** — Yeni sekme, yenileme ve doğrudan bağlantı aynı detayı tam sayfa açar. Geçmişte liste yoksa “Keşfe dön” göster. Mobilde tek sütun, [geniş tam sayfada](../../DESIGN.md#layout) solda görsel, sağda içerik. Diyalog tek sütunda kalır. İki sunum aynı izinleri, içerik sırasını ve görüntüleme koşullarını kullanır.

### C3 · Sonuç bildirme

**Detay sırası** — Başlık, kategori ve yazar, Kaydet, tam fotoğraf, Fikir başlığı, farklılık, varsa malzeme ve süre, adımlar, Denedim, Denemeler. Eksik isteğe bağlı bölüm için boş kutu çizme. İlk açılışta en fazla beş deneme göster. Devamı yalnız “Daha fazla deneme göster” ile gelir. Sıfır sonuçta “Henüz deneme paylaşılmadı” yeterlidir.

**Denedim** aynı detayda, ikinci diyalog açmadan formu gösterir. Odak “Nasıl sonuçlandı?” grubuna geçer. Sonuç seçimi ve kısa not zorunlu. “Ne oldu, ikinci seferde neyi değiştirdin?” ipucunu alanla ilişkilendir. Tek fotoğraf isteğe bağlı. “Sonucu paylaş” ve “Vazgeç” ayrı eylemlerdir.

| Kategori | `positive` | `mixed` | `negative` |
|---|---|---|---|
| Food | Beğendim | Kararsızım | Beğenmedim |
| Life Hacks | İşe yaradı | Kısmen işe yaradı | İşe yaramadı |

- Başarıda form kapanır. Dönen deneme kimliğiyle sonucun tek kopyası listenin en üstünde görünür. “Denemen paylaşıldı” duyurulur. Odak “Tekrar denedim” olan tetikleyiciye döner. Yeni açılış boş formdur. Yazarın notunda “Kart sahibi” bulunur.
- Formu kapatırken odağı açan düğmeye döndür. Kaydedilmemiş notla vazgeçme, detayı kapatma veya geri gitme girişiminde “Notun paylaşılmadı. Çıkarsan silinecek.” uyarısını göster. Önce “Yazmaya devam et”, ardından “Notu bırak ve çık”. İptal odağı ve metni korur. Onay yalnız istenen çıkışı tamamlar.
- Arşivleme önce tamamlandıysa “Kart arşivlendi. Notun paylaşılmadı.” Kendi notunu aynı oturumda seçilebilir tut, yeniden göndermeyi kapat. Erişim kaybında kaynak içerik ve başkalarının notlarını kaldır.

### C4 · Fikir paylaşma ve yayın yaşam döngüsü

**Paylaş** [tek sütunlu form](../../DESIGN.md#layout) kullanır. Kategori → başlık → tek fotoğraf → “Neyi farklı yaptın?” → “Neye ihtiyacın var?” (isteğe bağlı) → “Nasıl yaptın?” → tahmini dakika (isteğe bağlı) → “İncelemeye gönder”. Örnek “Kaset kutusunu telefon standına çevirdim.” Malzeme boşsa gerekenleri adımlarda belirtmeyi hatırlat.

[SPEC §2](../SPEC.md) uyarınca başlık 1–80, farklılık 1–240, malzeme en çok 300, adımlar 1–800, deneme notu 1–500 karakter olmalı. Bu sınırları API ile eşleştir. Süre pozitif tam sayıdır. Fotoğraf, [4B kararındaki](../PLAN.md#fotoğraf-politikası-ve-alternatif-metin) sınırlara uyan tek bir JPEG, PNG veya WebP dosyasıdır. Zorunlu metni kırpıp denetle. Gönderimle hataları göster, ilk hatalı alana git. Dosya hatasında metinler korunur. Kartta yeni fotoğraf gerekir, denemede kaldırıp devam edilebilir.

**Taslak** aynı hesap, sekme ve oturumda tek kart içindir. `sessionStorage` yalnız doğrulanmış oturumda metin, kategori ve süreyi geri verir. Fotoğraf bellektedir. Yenilemede “Metnin geri geldi. Fotoğrafı yeniden seç.” Depolama yoksa yalnız bellekte tut ve yenileme riskini bildir. Başarı, açık vazgeçme, hesap değişimi ve oturum sonunda temizle. Deneme notu için kalıcı taslak veya kurtarma sözü verme.

| Durum | Yazarın gördüğü | Diğer roller ve geçiş |
|---|---|---|
| İncelemede · `pending` | “Kartın incelemede. Onaylanınca Keşfet’te görünecek.” Kartlarım’a bağlantı. | Yalnız yetkili kuyruğunda incelenir. Belirsizlikte bekler. Yazar kendini onaylayamaz. |
| Reddedildi · `rejected` | Gerekçe ve “Düzeltip yeniden gönder”. Form yerinde, kayıtlı fotoğrafla dolu açılır. | Yeniden gönderim incelemeye döner. Akışta görünmez. |
| Yayında · `published` | Yerinde düzenleme yok. “Arşivle” öncesi listelerden kalkacağını, yeni sonuç alamayacağını ve geçmişin korunacağını açıkla. İptal önceliklidir. | İnsan onayıyla yayın zamanına göre akışa girer. |
| Arşivlendi · `archived` | Akış ve özel listeden çıkar, Kartlarım’da kalır. Yeni kayıt ve deneme yok. | Yazar, önceki deneyenler ve inceleyenler salt okunur açar. Diğerleri erişemez. |
| Kapatıldı · `closed` | Kart Kartlarım’dan da kalkar. | Kart, denemeleri ve fotoğrafları herkese kapanır. İnceleyen “Güvenlik nedeniyle kapat” ile gerekçe yazar ve geri alınamayacağını görür. |

**İnceleme** kuyruğunda tam içerik ve yazar görünür. İnceleyen riskli gıda uygulamalarını, tehlikeli ev işlemlerini ve yanıltıcı sağlık iddialarını kontrol eder. “Onayla”, gerekçe isteyen “Reddet” ve belirsiz kartı incelemede bırakan “Sonraki kart” sunulur. Fotoğraf yüklenene kadar “Onayla” kapalıdır ve nedeni yazılır. Karar sırasında yinelenen işlemi kilitle. Başarıda sıradaki karta geç. Boşsa “İncelenecek kart yok”. Çakışmada yalnız ilgili kartı doğrula. Deneme notları ve fotoğrafları için ön inceleme güvencesi verme.

### C5 · Ortak durumlar ve veri sınırları

| Koşul | Ekran ve kurtarma |
|---|---|
| İlk yükleme / görsel hatası | Veri yokken gerçek oranlarda sabit yer tutucu ve tek yükleniyor duyurusu. Bozuk görselde “Fotoğraf yüklenemedi”. Başlık ve işlemler erişilebilir kalır. |
| Ağ hatası / sonuç belirsiz | Boş liste gösterme. Formu ve içeriği koru. Aynı kart veya deneme gönderimini aynı `request_id` ile tekrar et. Belirsiz sonucu yeni kimlikle otomatik gönderme. Düzeltilmiş içerik veya yeni deneme yeni işlem olur. |
| 401 / 403 / 404 | Oturum bitince özel görünümü temizle ve yeniden erişime yönlendir. Erişim yoksa “İçerik artık erişilebilir değil”. Kartın varlığı veya sahibi açıklanmaz. |
| 409 / 422 / 429 | Sırayla güncel durumu doğrula, alan hatalarını ilişkilendir, sunucunun bekleme süresini açıkla. Beklerken gönderimi kapat. |
| Başarı / kullanılamayan eylem | Kalıcı durum değişimi ve kısa canlı duyuru. Geçici bildirime tek başına güvenme. Eksik alanlarda kullanıcıya düzeltme yolunu göster. |

Tarayıcı aynı origin üzerindeki `/api` yolunu kullanır. Kimlik, yetki ve doğrulama FastAPI’dedir. Hesap değişiminde istekleri iptal et, eski yanıtları yok say. Özel HTML ve JSON ortak önbelleğe girmez. Davet, fotoğraf, not ve taslaklar tanılama kayıtlarına taşınmaz.

## D · Tasarımın uygulanması ve doğrulanması

### D1 · Sahiplik ve bakım

Next.js App Router ilk HTML’yi ve aynı sonuçla TanStack Query önbelleğini hazırlar. React etkileşimini gerekli kontrollerle sınırla. Filtre URL’de, form React Hook Form ve Zod ile yerelde, sunucu verisi oturuma ayrılmış sorgularda kalır. İş kurallarını istemcide ikinci kez tanımlama. Alan sınırlarını ve izinleri FastAPI sözleşmesiyle doğrula.

Tema değerlerini tek bir anlamsal CSS değişkeni kümesinden Tailwind’e bağla. Paylaşılan CardPreview, CardDetail ve TrialForm için ekran veya tema başına kopya üretme. Gereken kontrol ve diyalog davranışlarını Radix UI’dan, gerekirse shadcn/ui’dan al. Basit geçişlerde CSS yeterli. Motion for React yalnız gerekli olduğunda kullanılabilir. Yeni global durum katmanı, tasarım sistemi paketi veya sürekli izleme servisi gerekmez.

Kural değiştiğinde ilgili belirteci, kullanan bileşenin iki temasını ve aşağıdaki kabul satırını birlikte gözden geçir. R1–R8 değişikliği ürün kararına, ağ ve yaşam döngüsü değişikliği ilgili mimari belgeye geri gider. Sistem değerlerini yalnız [DESIGN.md](../../DESIGN.md) içinde güncelle.

### D2 · Erişilebilirlik hedefi

[WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) hedefi bütün ekranları, durumları ve tamamlanmış süreçleri kapsar. Aşağıdaki kontroller önceliklidir. Uygunluk kararı için tüm uygulanabilir A ve AA kriterlerini ayrıca değerlendir.

- **Algılama** — Normal metin en az 4,5∶1, büyük metin ve gerekli grafikler, odak ve kontrol sınırları en az 3∶1. Durumları metin veya işaretle de göster. Sistem yüksek kontrastında seçimi ve odağı koru.
- **Fotoğraf eşdeğeri** — Yanındaki metin aynı bilgiyi eksiksiz veriyorsa tekrar eden görselde boş `alt` kullan. Bağlantının adı görünür başlıktan gelir. Yalnız fotoğrafta bulunan bilgiyi mevcut farklılık, adımlar veya not içinde tarif etmeye yönlendir. Dosya adı ve genel “kart fotoğrafı” eşdeğer sayılmaz. Eşdeğeri bulunmayan anlamlı içerik D4’teki açık karara girer.
- **Etkileşim** — Proje hedefi bağımsız dokunma kontrollerinde en az 44 × 44 CSS px. Klavye, tek dokunuş ve ekran okuyucu ile aynı işlemleri sun. Sürükleme, hover veya zamanlamaya bağımlılık yok. Sabit gezinme ve sanal klavye odaklanan alanı örtmez.
- **Anlam ve geri bildirim** — Sayfa dili Türkçe, geçiş bağlantısı, adlandırılmış gezinme ve ana içerik, sıralı başlıklar, yerel bağlantı/düğme semantiği. Diyaloğun erişilebilir adı başlıktan gelir. Görünür etiket erişilebilir adın içinde kalır. Hataları `aria-invalid` ve `aria-describedby` ile alana bağla. Sonuç değişikliklerini tek `role=status` bölgesinde, kesintiye yol açan hatayı gerektiğinde `role=alert` ile duyur.

### D3 · Kabul matrisi

Bu satırlar uygulama için test hedefidir. [Test politikası](../TESTING.md) ve [istemci §5–6](../client/client_architecture_spec.md) geçerlidir. Sentetik içerik kullan. Her başarısızlıkta görünüm, koşul, beklenen ve gözlenen sonucu kaydet.

| Kimlik | Yöntem ve senaryo | Geçiş koşulu |
|---|---|---|
| K1 · R7, R6 | Playwright ile davet önizlemesi → kabul → Food → kaydet → yeni oturum. İkinci hesapla kontrol et. | Önizleme daveti tüketmez. Tekrar kullanım başarısız. Filtre doğru, kaydetme kartı açmaz, sıra sabit. Kayıt yalnız sahibine görünür. |
| K2 · R6 | 37 kartla liste sonuna ilerle, detayı aç, geri dön, elle yenile. Geç yanıt ve ağ kesintisini taklit et. | 36 karttan sonra dokunmadan dördüncü istek yok. Dönüşte aynı kart, odak ve sayaç. Yenileme hatasında konum sabit. Doğrudan bağlantı tam sayfa. |
| K3 · R1, R2, R8 | İki kategori, altı etiket, boş not, fotoğrafsız olumsuz sonuç, yanıt kaybı, ikinci deneme ve yazar kaydı. Vitest/RTL ve Playwright. | Etiketler doğru. Boş not reddedilir. Aynı isteğin tek sonucu, yeni denemenin ayrı satırı var. Yenilemeden sonra yalnız kaynakta görünür. Yazar etiketli. |
| K4 · R3–R5 | Kart gönderimini görselsiz, bozuk dosyayla ve geçerli dosyayla dene. Ret → düzeltme → onay → arşiv. İki rol ve eşzamanlı deneme ile doğrula. | Metin korunur. Onaysız yayın ve kendi kartını onaylama yok. Yayın sonrası düzenleme yok. Arşiv önce biterse not korunur, gönderilmez. İki listeden de kart kalkar. |
| K5 · Oturum | Vitest/RTL ile hızlı filtre ve kaydet/kaldır, depolama hatası, yenileme, hesap değişimi ve eski yanıt. | Son seçim kazanır. Aynı oturumda yenilemede metin geri gelir, fotoğraf istenir. Depolama kapalıyken uyarı var. Hesaplar arasında sıfır özel içerik sızıntısı. |
| K6 · Erişilebilirlik | Her iki temada axe-core, yalnız klavye, mobil VoiceOver/Safari ve masaüstü NVDA/Firefox ile davet, liste, diyalog, form hatası, başarı ve inceleme. | Otomatik ihlal ve incelenmemiş bulgu sayısı sıfır. Ad, rol, durum ve hata okunur. Odak kaybolmaz, kilitlenmez. Tüm uygulanabilir A/AA kriterleri için kanıt var. |
| K7 · Yerleşim | 320, 390, 768, 1024, 1440 CSS px ve her kırılma noktasının iki yanında, yatay/dikey, iki temada ve azaltılmış hareketle kontrol et. | %200 metin büyütme ve 1280 px görünümde %400 yakınlaştırmada içerik kaybı veya yatay sayfa kayması yok. Satır 1,5, paragraf 2em, harf 0,12em ve sözcük 0,16em aralığı birlikte uygulandığında tüm kontroller kullanılabilir. |
| K8 · Ağ | [İstemci §2.3](../client/client_architecture_spec.md) senaryosunu Playwright ağ günlüğünde ölç. | İlk akış 0 + yeni filtre 1 + uygun detay 2 + kaydet 1 + form 0 + fotoğrafsız gönderim 1 + geri 0 = **5** tarayıcı veri isteği. İki ek sayfayla 7. HTML, medya, statik dosya ve sunucular arası istekler ayrı. İlk HTML’de kartlar var. |
| K9 · Algılanan hız | Üretim derlemesinde Chromium, 390 × 844, soğuk önbellek, 4× CPU yavaşlatma, 1,6 Mbit/sn indirme ve 150 ms gecikme. Sabit 12 kartlı akış ve doğrudan detay için ayrı ayrı beş iz kaydı al. | Önerilen laboratuvar bütçesi her ekranda en büyük içerik öğesinin çizimi (LCP) için medyan ≤ 2,5 sn, toplam yerleşim kayması (CLS) için medyan ≤ 0,1. Kaydetme dokunuşundan ilk görsel yanıta medyan ≤ 200 ms. Yazı dosyalarının toplam aktarımı ≤ 160 KiB. |
| K10 · Görevin anlaşılması | Önerilen kısa gözlemde beş katılımcıya “Başkasının fikrini bul, sakla, geri dön ve işe yaramadığını fotoğrafsız paylaş” görevini ver. | En az dördü yönlendirmesiz tamamlar ve notunu doğru kartta bulur. Duraksadıkları adımı kaydet. Bu çalışma pilot sayımına dahil edilmez. |

**Pilot ölçümünü koru.** [SPEC §5](../SPEC.md) uyarınca uygun başka katılımcı kartı etkin sekmede gerçekten görünür olunca ilk görüntüleme kaydedilir. Liste, ön yükleme ve salt GET sayılmaz. Ölçüm yanıtını bekleyerek denemeyi engelleme. Kayıt başarısız olursa ekranda hata gösterme. Sayılar uygulamada görünmez, [işletmen raporu](../../README.md#pilot-ölçümü) sunucudan okur. 14 günde en az 30 aktif katılımcı, 10 farklı bağımsız deneyen ve 5 farklı kaynak kart birlikte aranır. Aynı kişinin tekrarları kullanıcı sayısını, yazarın sonucu bağımsız sayımı artırmaz. Sonradan arşiv geçmişi değiştirmez. Dönüşüm yalnız raporlanır. Bu hedefler kullanıcı davranışına aittir. K1–K10 sonuçları pilotun yerini tutmaz.

### D4 · Varsayımlar, belge farkları ve kararlar

| Konu | İzlenen yol | Karar veya doğrulama |
|---|---|---|
| Deneme fotoğrafı | INTENT’teki önceki açık soru SPEC R2 ve veri §2 ile çözüldü. Denemede isteğe bağlı, kartta zorunlu. | INTENT eşitlendi. Metin sınırları ve sayfalama adetleri onaylandı. Fotoğraf sınırları [4B’de kesinleşti](../PLAN.md#fotoğraf-politikası-ve-alternatif-metin). |
| Görsel referanslar | [Format belgesi](design-spec.md) dosya yapısını, [DESIGN.md](../../DESIGN.md) onaylı Deneme Defteri kimliğini tanımlar. | Font dosyaları Faz 2’de doğrulandı. Cihaz performansı doğrulanmadı. |
| Dil ve gezinti | Türkçe arayüz, mevcut Food ve Life Hacks etiketleri. SPEC’teki “Kaydettiklerim” ve istemcideki “Kaydedilenler” aynı özel listedir. | Arayüzde “Kaydedilenler” kullanılır. Bu listeden açılan kart da diyalogda gösterilir. |
| Fotoğrafa özgü bilgi | Kart açıklaması veya deneme notu her görseli kendiliğinden karşılamaz. Kart ve denemede ayrı alternatif metin alanı var. | [4B kararı](../PLAN.md#fotoğraf-politikası-ve-alternatif-metin) uyarınca yazar eşdeğerin eksik olduğunu bildirirse boş olmayan, en fazla 350 karakterlik alternatif metin zorunludur. Form ve API bunu uygular. Eşdeğer sağlanmadan ilgili içerik için AA beyanı yapılamaz. |
| Arşiv ve güvenlik | Geçmişi kimin okuyacağını istemci belirlemez. Okuma, saklama ve kapatma yolu [4C’de kararlaştırıldı](../PLAN.md#4c-author-decisions) ve uygulandı. | Pilot öncesi inceleme sorumlusu ve yedeği, denemeleri bildirme kanalı ve kalıcı silme yöntemi netleşmeli. |
| Pilot ve kalite | Hedef segment dağılımı, deneme motivasyonu ve gerçek cihaz sonuçları bilinmiyor. | K9–K10 bütçelerini ilk uygulamada sınayıp gözden geçir. Yeni analitik, izleme SDK’sı veya Lighthouse CI kurma. |
