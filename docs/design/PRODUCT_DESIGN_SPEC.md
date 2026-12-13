# ElseForm · Ürün tasarım spesifikasyonu

**v0.1 · 13 Aralık 2026 · Onay bekleyen tasarım önerisi**

**Öneri — Deneme Defteri.** Bir katılımcı akışta bir fikir görür, uygulamak için gerekenleri öğrenir ve daha sonra aynı kartta ne olduğunu anlatır. Fotoğraf fikri tanıtır. Kartın asıl değeri, tarifin hemen altında biriken farklı deneyimlerden gelir.

[Ürün niyeti](../INTENT.md) hedefi, [SPEC v0.3](../SPEC.md) R1–R8 ürün davranışını, [istemci v0.7](../client/client_architecture_spec.md) gezinti ve istek sınırlarını, [veri v0.6](../data/architecture_spec.md) kayıtların anlamını, [TECH_STACK v1.0](../TECH_STACK.md) araçları belirler. Bu belgede yerleşim, görsel değerler, arayüz metinleri ve ek kalite bütçeleri öneridir. Rotalar örnek adlardır. Onay, yeni bir API veya veri alanı tanımlamaz.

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

Detayda fotoğraftan sonra **Fikir** ile **Denemeler** başlıkları aynı kenar çizgisine oturur. Çizgi 2 px, içerikle arası 12 px. Kaynakta yeşil çizgi, denemelerde kiremit rengi kısa çentikler her notun başlangıcını işaretler. Çizgi dekoratiftir. Yazar, sonuç ve not her satırda metin olarak okunur. Bir not diğerinin yanıtı gibi içeri girmez. Hiyerarşi başlıklar ve sıralı listeyle de anlaşılır.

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

Tema sistemin `prefers-color-scheme` tercihine uyar. Tercih yoksa açık tema gelir. İlk boyamada da aynı CSS değişkenleri kullanılır. Ek ayar ekranı veya kalıcı tercih kaydı gerekmez.

| Anlam belirteci | Açık | Koyu | Kullanım |
|---|---|---|---|
| `canvas` | #F7F4EA | #102422 | Sayfa zemini |
| `surface` | #FFFDF6 | #192F2C | Kart, diyalog ve giriş alanı |
| `tint` | #E5EFE8 | #223F38 | Seçili satır ve bilgi alanı |
| `ink` | #19332F | #F7F4EA | Başlık ve gövde |
| `muted` | #49605A | #B8CDC4 | Yazar, ipucu ve ikincil metin |
| `outline` | #6B8077 | #87A499 | Kontrol sınırı ve ayraç |
| `action` | #005C50 | #84DEC4 | Birincil dolgu, bağlantı ve seçim işareti |
| `action-hover` | #004D43 | #9CEAD3 | İşaretçi üstte |
| `action-pressed` | #003C35 | #6BCAB0 | Basılı |
| `on-action` | #FFFFFF | #0C2B25 | Üç eylem dolgusu üzerindeki yazı ve ikon |
| `accent` | #99401F | #FFB18F | Not çentiği ve inceleme bekliyor etiketi |
| `error` | #9C273B | #FF9DA7 | Hata metni, geçersiz alan ve riskli eylem |
| `success` | #206032 | #9ADDA1 | Doğrulanmış işlem ve onay işareti |
| `focus` | #2857B0 | #A9C8FF | Klavye odağı |

Metin ve çizgiler üç opak zemin üzerinde, dolu düğme yazısı ise yalnızca eylem dolguları üzerinde kullanılır. İki temadaki en düşük kontrastlar aşağı yuvarlanmıştır. İkincil metin 5,74∶1, kontrol sınırı 3,58∶1, odak 5,79∶1, dolu düğme yazısı 7,70∶1. Renk veya eşleşme değiştiğinde tekrar hesapla. Devre dışı durumda tüm öğeyi saydamlaştırma.

Akışta ortak zemin ve boşluk yeterlidir. Form alanlarında 1 px sınır, diyalogda opak yüzey ve arkasında %48 siyah perde kullan. [Atmospheric Glass](atmospheric-glass.md) örneğinden yalnızca katman ayrımını al. Değişken fotoğraf renkleri üzerinde kontrastı ve kaydırma maliyetini denetlemek için bulanıklık, parlama, doku resmi ve hareketli gradyan kullanma.

### B3 · Yazı, ölçü ve yerleşim

**Literata 600** kişisel fikir başlıklarına basılı tarif hissi verir. **Source Sans 3 400/600** adımlar, form metinleri ve uzun sonuç etiketlerinde tek bir ritim sağlar. Yerel WOFF2 dosyaları için lisans, Türkçe glifler ve aktarım boyutu uygulama öncesi doğrulanır. Yükleme sırasında sırasıyla `Georgia, serif` ve `system-ui, sans-serif` ile metin hemen görünür. Harici font isteği yoktur.

| Rol | Aile ve ağırlık | Boyut / birimsiz satır yüksekliği |
|---|---|---|
| `title` · ekran ve detay başlığı | Literata 600 | `clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem)` / 1,2 |
| `card-title` · akış | Literata 600 | 1,375rem / 1,3 |
| `section` · Fikir, Denemeler | Source Sans 3 600 | 1,25rem / 1,35 |
| `body` ve `control` | Source Sans 3 400 ve 600 | 1rem / 1,5 |
| `meta` · künye ve yardım | Source Sans 3 400 | 0,875rem / 1,5 |

Gövde en fazla 65ch. Başlık, not ve hata metinlerini üç noktayla kısaltma. Uzun kesintisiz sözcükleri sar. Türkçe cümle düzeni kullan. “İşe yaradı”, “Işık”, “öğütülmüş” ve “çığ” ile yazı değiştirme, taşma ve aksanları sınayarak dil desteğini doğrula.

- **Aralık** — `space-1/2/3/4/6/8/12` sırasıyla 4/8/12/16/24/32/48 px karşılığı rem. Etiket ile alan 8, notlar arası 16, bölüm arası 32. Kontrol köşesi 8, fotoğraf 12, diyalog 16 px. Hap biçimi ve iç içe kutu yok.
- **Izgara** — [Responsive notları](responsive-design-notes.md) doğrultusunda dar ekranda tek sütun ve 16 px kenar. 42em’den itibaren iki sütun, 24 px kenar ve aralık. 68em’den itibaren üç sütun, 32 px kenar ve 24 px aralık. İç genişlik en fazla 76rem. Sıra soldan sağa ve yukarıdan aşağıya. Değişken görsel boyları kronolojiyi bozamaz.
- **Görsel** — Önizleme 4∶3, ortadan kırpılır. Detayda ve incelemede özgün kadraj tümüyle görünür. Boyutları baştan ayır. Erişim denetiminden geçen küçük görseli ve varsa gerçek genişliklerle `srcset` ve `sizes` kullan. İlk ana görsel normal, aşağıdakiler görünür alana yaklaşınca yüklenir. Özel dosyayı herkese açık bir optimizasyon adresine taşıma.
- **İkon** — 20 px kutu, 2 px yuvarlak uçlu çizgi. Ayraç biçimli kayıt ikonu boş/dolu, yanındaki etiket Kaydet/Kaydedildi. Kapatma için çarpı ve erişilebilir ad. Dekoratif SVG’ler okuma sırasının dışında kalır. Yeni ikon paketi gerekmez.

### B4 · Bileşen ve hareket kuralları

| Parça | Normal ve etkileşim | Bekleme, sonuç ve düzeltme |
|---|---|---|
| Birincil düğme | `action` üzerine `on-action`. İnce işaretçide hover, basarken pressed. | Gönderim sürerken “Gönderiliyor…” ve yinelenen işlem kilidi. Başarısızlıkta aynı yerde yeniden dene. |
| Filtre / sonuç seçimi | Tek seçim grubu, görünür başlık. Seçili öğede `tint`, 2 px iç çizgi ve işaret. | Filtrede varsayılan Tümü. Denemede başlangıçta seçim yok. Klavyede oklarla değişir. |
| Kayıt | Ayrı düğme, değişen erişilebilir ad eylemi anlatır. | Anlık güncelle, hata kesinleşirse geri al ve duyur. Ardışık dokunuşta son niyeti koru. |
| Metin ve fotoğraf alanı | Kalıcı etiket, gerekirse örnek ve “isteğe bağlı”. | Hatalı alanın altında neden ve düzeltme, sınırda `error`. Seçili dosyada önizleme, değiştir ve kaldır. |
| Deneme satırı | Önce sonuç ve yazar, sonra eksiksiz not ve varsa fotoğraf. | Yeni satırı yalnızca yanıt gelince ekle. Başarıyı bir kez duyur. |
| Tüm kontroller | `focus-visible` için 3 px dış halka ve 2 px opak zemin boşluğu. Metin bağlantıları altı çizili. | Kullanılamayan işlemde `muted` yazı, görünür neden ve etkisiz kontrol. Yetkisiz eylemi sunma. |

Renk geçişi 120 ms, diyalog açılışı 180 ms ve en fazla 8 px dikey hareket, kapanış 120 ms. Eğri `ease-out`. Odak ve geçmiş animasyonu beklemez. Azaltılmış harekette geçişler anında, kaydırma doğrudan. İskelet sabit. Akışa giriş animasyonu, konfeti ve olumlu sonuca özel ödül yok.

## C · Deneyim mimarisi

### C1 · İlk ziyaret ve gezinme

1. **Davet · `/invite`** — “Bir fikir bul, dene ve nasıl gittiğini paylaş.” İlk katılımda görünen ad ve “Daveti kabul et”. Davet belirtecini adres geçmişinden temizle. Yalnızca açık kabul daveti tüketir. Geçersiz, kullanılmış veya süresi dolmuş bağlantıda pilot sorumlusundan yeni bağlantı istemeyi anlat. Yeniden erişim aynı hesaba döner.
2. **Keşfet · `/`** — İlk katılım akışa açılır. Başlık ve Yenile, Tümü / Food / Life Hacks, ardından ilk kart. Kaydetmeyi öğrenmek için ayrıca tur gerekmez. Yeni oturumda özel liste ana gezinmeden ulaşılabilir.
3. **Ana gezinme** — Mobilde altta Keşfet, Paylaş (`/cards/new`) ve Kaydedilenler (`/saved`). Üstte ElseForm, Kartlarım (`/mine`) ve yalnızca yetkiliye İnceleme (`/review`). 68em’den itibaren aynı bağlantılar üstte tek gezinme alanında. Aktif sayfayı metin, alt çizgi ve `aria-current` ile belirt. Dar alanda etiketler sarılır. Alt alan güvenli ekran boşluğunu hesaba katar, son öğeyi ve odağı örtmez.
4. **Özel liste** — “Kaydedilenler” başlığının altında “Yalnızca sen görebilirsin.” Aynı önizlemeden kartı aç. Kayıttan çıkarma yalnızca ilişkiyi kaldırır. Liste boşalınca “Henüz kart kaydetmedin” ve “Keşfet” göster.

### C2 · Keşif, kaydetme ve geri dönüş

- **Filtre** — Seçimi URL’ye yaz, imleci sıfırla ve yeni kategoriyi ilk sayfadan aç. Odak filtrede kalır. Geç yanıt son seçimi değiştiremez. Sıra yayın zamanı ve kimliğe göre azalan. Eşleşme yoksa “Bu kategoride henüz kart yok” ve “Tümünü göster”. Tümü boşsa “Henüz yayımlanmış kart yok” ve “Yenile”.
- **Kaydırma** — İstemci önerisi ilk 12 kart ve en fazla iki başarılı otomatik ek sayfa. Son yaklaştığında devam imleci varsa tek sayfa iste. Gizli sekme veya açık detayda dur. Sonra yalnız “Daha fazla göster” ile birer sayfa getir. Hata otomatik yüklemeyi durdurur. “Tekrar dene” aynı imleci kullanır. Veri bittiğinde düğmeyi kaldır. Elle yüklemede ilk yeni başlığa odaklan, otomatik yükleme odağı taşımaz.
- **Yenile** — Bir istek boyunca liste ve konum sabit. Başarıda aynı filtreyle başa dön, ek sayfaları ve sayacı sıfırla. Hatada “Yenilenemedi. Önceki kartları görüyorsun.” Sekmeye dönüş veya detayın kapanması yenileme tetiklemez.
- **Kaydet** — Kartı açmadan ve sırasını değiştirmeden sonucu göster. “Kaydedildi” düğmesinin erişilebilir adı örneğin “Kaydedildi, kayıttan çıkar — Kaset kutusundan telefon standı”. Kart başına aynı anda tek yazma. Son seçim farklıysa yanıt ardından uygula. Sunucunun `is_saved` değerini akış, detay ve açık listeyle eşitle. Belirsiz yanıtta yalnız o kartı doğrula.
- **Detay · `/cards/{id}`** — Akıştan ve öneri olarak Kaydedilenler’den açıldığında adres değişir. Dar ekranda görünümü kaplayan, 48em ve üstünde ortalanmış en fazla 44rem genişliğinde diyalog. İçerik tek alanda kayar, arka plan hareketsiz ve etkileşime kapalıdır. Başlık odak alır, Tab ve Shift+Tab içeride dolaşır. Kapat, Escape ve tarayıcı geri aynı geçmiş adımını geri alır. Önceki filtre, sayfalar, sayaç, konum ve tetikleyici odak geri gelir. Kart kaybolduysa sıradaki başlığı, o da yoksa liste başlığını hedefle.
- **Doğrudan giriş** — Yeni sekme, yenileme ve doğrudan bağlantı aynı detayı tam sayfa açar. Geçmişte liste yoksa “Keşfe dön” göster. Mobilde tek sütun, 68em ve üstünde tam sayfada solda 5/12 görsel, sağda 7/12 içerik. Diyalog tek sütunda kalır. İki sunum aynı izinleri, içerik sırasını ve görüntüleme koşullarını kullanır.

### C3 · Sonuç bildirme

**Detay sırası** — Başlık, kategori ve yazar, Kaydet, tam fotoğraf, Fikir başlığı, farklılık, varsa malzeme ve süre, adımlar, Denedim, Denemeler. Eksik isteğe bağlı bölüm için boş kutu çizme. İlk beş deneme önerilen sayfa boyutudur. Devamı yalnız “Daha fazla deneme göster” ile gelir. Sıfır sonuçta “Henüz deneme paylaşılmadı” yeterlidir.

**Denedim** aynı detayda, ikinci diyalog açmadan formu gösterir. Odak “Nasıl sonuçlandı?” grubuna geçer. Sonuç seçimi ve kısa not zorunlu. “Ne oldu, ikinci seferde neyi değiştirdin?” ipucunu alanla ilişkilendir. Tek fotoğraf isteğe bağlı. “Sonucu paylaş” ve “Vazgeç” ayrı eylemlerdir.

| Kategori | `positive` | `mixed` | `negative` |
|---|---|---|---|
| Food | Beğendim | Kararsızım | Beğenmedim |
| Life Hacks | İşe yaradı | Kısmen işe yaradı | İşe yaramadı |

- Başarıda form kapanır. Dönen deneme kimliğiyle sonucun tek kopyası listenin en üstünde görünür. “Denemen paylaşıldı” duyurulur. Odak “Tekrar denedim” olan tetikleyiciye döner. Yeni açılış boş formdur. Yazarın notunda “Kart sahibi” bulunur.
- Formu kapatırken odağı açan düğmeye döndür. Kaydedilmemiş notla vazgeçme, detayı kapatma veya geri gitme girişiminde “Notun paylaşılmadı. Çıkarsan silinecek.” uyarısını göster. Önce “Yazmaya devam et”, ardından “Notu bırak ve çık”. İptal odağı ve metni korur. Onay yalnız istenen çıkışı tamamlar.
- Arşivleme önce tamamlandıysa “Kart arşivlendi. Notun paylaşılmadı.” Kendi notunu aynı oturumda seçilebilir tut, yeniden göndermeyi kapat. Erişim kaybında kaynak içerik ve başkalarının notlarını kaldır.

### C4 · Fikir paylaşma ve yayın yaşam döngüsü

**Paylaş** tek sütunlu, en fazla 40rem genişlikte formdur. Kategori → başlık → tek fotoğraf → “Neyi farklı yaptın?” → “Neye ihtiyacın var?” (isteğe bağlı) → “Nasıl yaptın?” → tahmini dakika (isteğe bağlı) → “İncelemeye gönder”. Örnek “Kaset kutusunu telefon standına çevirdim.” Malzeme boşsa gerekenleri adımlarda belirtmeyi hatırlat.

[SPEC §2 ve §4](../SPEC.md) önerileri başlık 1–80, farklılık 1–240, malzeme en çok 300, adımlar 1–800, deneme notu 1–500 karakter, süre pozitif tam sayı, tek JPEG/PNG/WebP en fazla 5 MB. Kesin sınırları API ile eşleştir. Zorunlu metni kırpıp denetle. Gönderimle hataları göster, ilk hatalı alana git. Dosya hatasında metinler korunur. Kartta yeni fotoğraf gerekir, denemede kaldırıp devam edilebilir.

**Taslak** aynı hesap, sekme ve oturumda tek kart içindir. Önerilen `sessionStorage` yalnız doğrulanmış oturumda metin, kategori ve süreyi geri verir. Fotoğraf bellektedir. Yenilemede “Metnin geri geldi. Fotoğrafı yeniden seç.” Depolama yoksa yalnız bellekte tut ve yenileme riskini bildir. Başarı, açık vazgeçme, hesap değişimi ve oturum sonunda temizle. Deneme notu için kalıcı taslak veya kurtarma sözü verme.

| Durum | Yazarın gördüğü | Diğer roller ve geçiş |
|---|---|---|
| İncelemede · `pending` | “Kartın incelemede. Onaylanınca Keşfet’te görünecek.” Kartlarım’a bağlantı. | Yalnız yetkili kuyruğunda incelenir. Belirsizlikte bekler. Yazar kendini onaylayamaz. |
| Reddedildi · `rejected` | Gerekçe ve “Düzeltip yeniden gönder”. | Yeniden gönderim incelemeye döner. Akışta görünmez. |
| Yayında · `published` | Yerinde düzenleme yok. “Arşivle” öncesi listelerden kalkacağını, yeni sonuç alamayacağını ve geçmişin korunacağını açıkla. İptal önceliklidir. | İnsan onayıyla yayın zamanına göre akışa girer. |
| Arşivlendi | Akış ve özel listeden çıkar. Yeni kayıt ve deneme yok. | Yalnız sunucu izin verirse salt okunur geçmiş. Güvenlik nedeniyle kapatma tüm katılımcı erişimini keser. |

**İnceleme** kuyruğunda tam içerik ve yazar görünür. İnceleyen riskli gıda uygulamalarını, tehlikeli ev işlemlerini ve yanıltıcı sağlık iddialarını kontrol eder. “Onayla” veya gerekçe isteyen “Reddet” sunulur. Karar sırasında yinelenen işlemi kilitle. Başarıda sıradaki karta geç. Boşsa “İncelenecek kart yok”. Çakışmada yalnız ilgili kartı doğrula. Deneme notları ve fotoğrafları için ön inceleme güvencesi verme.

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

Tema değerlerini tek bir anlamsal CSS değişkeni kümesinden Tailwind’e bağla. Paylaşılan CardPreview, CardDetail ve TrialForm için ekran veya tema başına kopya üretme. shadcn/ui ve Radix UI içinden gereken kontrol ve diyalog davranışlarını al. Basit geçişlerde CSS yeterli. Motion for React yalnız gerekli olduğunda kullanılabilir. Yeni global durum katmanı, tasarım sistemi paketi veya sürekli izleme servisi gerekmez.

Kural değiştiğinde ilgili belirteci, kullanan bileşenin iki temasını ve aşağıdaki kabul satırını birlikte gözden geçir. R1–R8 değişikliği ürün kararına, ağ ve yaşam döngüsü değişikliği ilgili mimari belgeye geri gider. Tasarım onayından sonra sistem değerleri ayrı bir tasarım sistemi belgesine aktarılırsa tek bir kaynak bırak.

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
| K2 · R6 | 37 kartla liste sonuna ilerle, detayı aç, geri dön, elle yenile. Geç yanıt ve ağ kesintisini taklit et. | Önerilen sınırda 36 karttan sonra dokunmadan dördüncü istek yok. Dönüşte aynı kart, odak ve sayaç. Yenileme hatasında konum sabit. Doğrudan bağlantı tam sayfa. |
| K3 · R1, R2, R8 | İki kategori, altı etiket, boş not, fotoğrafsız olumsuz sonuç, yanıt kaybı, ikinci deneme ve yazar kaydı. Vitest/RTL ve Playwright. | Etiketler doğru. Boş not reddedilir. Aynı isteğin tek sonucu, yeni denemenin ayrı satırı var. Yenilemeden sonra yalnız kaynakta görünür. Yazar etiketli. |
| K4 · R3–R5 | Kart gönderimini görselsiz, bozuk dosyayla ve geçerli dosyayla dene. Ret → düzeltme → onay → arşiv. İki rol ve eşzamanlı deneme ile doğrula. | Metin korunur. Onaysız yayın ve kendi kartını onaylama yok. Yayın sonrası düzenleme yok. Arşiv önce biterse not korunur, gönderilmez. İki listeden de kart kalkar. |
| K5 · Oturum | Vitest/RTL ile hızlı filtre ve kaydet/kaldır, depolama hatası, yenileme, hesap değişimi ve eski yanıt. | Son seçim kazanır. Aynı oturumda yenilemede metin geri gelir, fotoğraf istenir. Depolama kapalıyken uyarı var. Hesaplar arasında sıfır özel içerik sızıntısı. |
| K6 · Erişilebilirlik | Her iki temada axe-core, yalnız klavye, mobil VoiceOver/Safari ve masaüstü NVDA/Firefox ile davet, liste, diyalog, form hatası, başarı ve inceleme. | Otomatik ihlal ve incelenmemiş bulgu sayısı sıfır. Ad, rol, durum ve hata okunur. Odak kaybolmaz, kilitlenmez. Tüm uygulanabilir A/AA kriterleri için kanıt var. |
| K7 · Yerleşim | 320, 390, 768, 1024, 1440 CSS px ve her kırılma noktasının iki yanında, yatay/dikey, iki temada ve azaltılmış hareketle kontrol et. | %200 metin büyütme ve 1280 px görünümde %400 yakınlaştırmada içerik kaybı veya yatay sayfa kayması yok. Satır 1,5, paragraf 2em, harf 0,12em ve sözcük 0,16em aralığı birlikte uygulandığında tüm kontroller kullanılabilir. |
| K8 · Ağ | [İstemci §2.3](../client/client_architecture_spec.md) senaryosunu Playwright ağ günlüğünde ölç. | İlk akış 0 + yeni filtre 1 + uygun detay 2 + kaydet 1 + form 0 + fotoğrafsız gönderim 1 + geri 0 = **5** tarayıcı veri isteği. İki ek sayfayla 7. HTML, medya, statik dosya ve sunucular arası istekler ayrı. İlk HTML’de kartlar var. |
| K9 · Algılanan hız | Üretim derlemesinde Chromium, 390 × 844, soğuk önbellek, 4× CPU yavaşlatma, 1,6 Mbit/sn indirme ve 150 ms gecikme. Sabit 12 kartlı akış ve doğrudan detay için ayrı ayrı beş iz kaydı al. | Önerilen laboratuvar bütçesi her ekranda en büyük içerik öğesinin çizimi (LCP) için medyan ≤ 2,5 sn, toplam yerleşim kayması (CLS) için medyan ≤ 0,1. Kaydetme dokunuşundan ilk görsel yanıta medyan ≤ 200 ms. Yazı dosyalarının toplam aktarımı ≤ 160 KiB. |
| K10 · Görevin anlaşılması | Önerilen kısa gözlemde beş katılımcıya “Başkasının fikrini bul, sakla, geri dön ve işe yaramadığını fotoğrafsız paylaş” görevini ver. | En az dördü yönlendirmesiz tamamlar ve notunu doğru kartta bulur. Duraksadıkları adımı kaydet. Bu çalışma pilot sayımına dahil edilmez. |

**Pilot ölçümünü koru.** [SPEC §5](../SPEC.md) uyarınca uygun başka katılımcı kartı etkin sekmede gerçekten görünür olunca ilk görüntüleme kaydedilir. Liste, ön yükleme ve salt GET sayılmaz. Ölçüm yanıtını bekleyerek denemeyi engelleme. 14 günde en az 30 aktif katılımcı, 10 farklı bağımsız deneyen ve 5 farklı kaynak kart birlikte aranır. Aynı kişinin tekrarları kullanıcı sayısını, yazarın sonucu bağımsız sayımı artırmaz. Sonradan arşiv geçmişi değiştirmez. Dönüşüm yalnız raporlanır. Bu hedefler kullanıcı davranışına aittir. K1–K10 sonuçları pilotun yerini tutmaz.

### D4 · Varsayımlar, belge farkları ve kararlar

| Konu | Bu taslakta izlenen yol | Karar veya doğrulama |
|---|---|---|
| Deneme fotoğrafı | INTENT’teki önceki açık soru SPEC R2 ve veri §2 ile çözüldü. Denemede isteğe bağlı, kartta zorunlu. | INTENT eşitlendi. Form limitleri ve sayfalama adetleri öneri kalır. |
| Görsel referanslar | [Format belgesi](design-spec.md) gelecekteki sistemin yapısını, cam örneği bir estetik olasılığı anlatır. İkisi de onaylı ElseForm kimliği tanımlamaz. | Deneme Defteri, tema ve tipografi onay bekliyor. Font dosyaları ve cihaz performansı doğrulanmadı. |
| Dil ve gezinti | Türkçe arayüz, mevcut Food ve Life Hacks etiketleri. SPEC’teki “Kaydettiklerim” ve istemcideki “Kaydedilenler” aynı özel listedir. | Tek etiket olarak “Kaydedilenler” ve bu listeden de diyalogla açılış öneriliyor. |
| Fotoğrafa özgü bilgi | Veri sözleşmesinde ayrı alternatif metin alanı yok. Kart açıklaması veya deneme notu her görseli kendiliğinden karşılamaz. | Mevcut metinle eşdeğer sağlanamıyorsa ürün ve API kararı gerekir. Çözülmeden ilgili içerik için AA beyanı yapılamaz. |
| Arşiv ve güvenlik | Geçmişi kimin okuyacağını istemci belirlemez. İnceleyenin sonradan kapatma yetkisi SPEC’te var, istemci tablosunda bu işleme özel çağrı tanımlı değil. | Pilot öncesi okuma ve saklama politikası, kapatma yolu, inceleme sorumlusu ve denemeleri bildirme kanalı netleşmeli. Yeni uç nokta varsayılmadı. |
| Pilot ve kalite | Hedef segment dağılımı, deneme motivasyonu ve gerçek cihaz sonuçları bilinmiyor. | K9–K10 bütçelerini ilk uygulamada sınayıp gözden geçir. Yeni analitik, izleme SDK’sı veya Lighthouse CI kurma. |
