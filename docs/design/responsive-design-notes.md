# Responsive Design notları

web.dev’in [Learn Responsive Design](https://web.dev/learn/design) eğitiminden ElseForm’da uygulanabilecek CSS ve HTML kuralları.

## Mobile-first tasarım

- Dar görünümde tek sütunlu ve doğal akışta çalışan bir temel oluştur. Temel içerik, navigasyon ve işlemler bu görünümde erişilebilir olsun. Alan açıldığında `min-width` sorgularıyla yerleşimi genişlet.
- `<meta name="viewport" content="width=device-width, initial-scale=1">` kullan ve kullanıcı yakınlaştırmasını açık bırak.
- Kırılma noktalarını uzun metin, taşan navigasyon veya sıkışan kart gibi içeriğin ihtiyaçlarına göre belirle. Kırılma noktasının iki yanını, yatay ekranı, uzun çevirileri ve yakınlaştırmayı kontrol et.

[Giriş](https://web.dev/learn/design/intro) · [Media queries](https://web.dev/learn/design/media-queries)

## Akışkan tipografi

- Alt ve üst sınırları `rem` ile tanımla. Ara değerde `rem` ile bir viewport birimini birlikte kullan. Örneğin bir başlık için `font-size: clamp(1.75rem, 1.25rem + 2vw, 3.5rem)`.
- Gövde metninde birimsiz satır yüksekliği kullan ve uzun satırları `max-inline-size` ile sınırla. Örneğin `line-height: 1.5` ve `max-inline-size: 65ch` ile başla.
- Metni %200 yakınlaştırmada ve kullanıcının varsayılan yazı boyutu artırıldığında dene. Sabit yükseklikler veya kırpma nedeniyle içerik ve kontrollerin kaybolmadığını doğrula.

[Typography](https://web.dev/learn/design/typography) · [CSS min(), max(), and clamp()](https://web.dev/articles/min-max-clamp)

## Media queries

- Sayfa iskeleti gibi viewport’a bağlı değişiklikleri `@media` ile uygula. Örneğin ana içerik ve yan paneli, içeriklerin rahatça sığdığı noktada `@media (min-width: 48em)` ile yan yana getir.
- Hover’a bağlı süslemeleri `(hover: hover) and (pointer: fine)` ile sınırla. Temel işlemler dokunma ve klavyeyle de çalışsın. `(prefers-reduced-motion: reduce)` altında büyük kaydırma ve hareket efektlerini azalt.

[Media queries](https://web.dev/learn/design/media-queries)

## Container queries

- Aynı kart ana sütunda ve yan panelde kullanılabiliyorsa dış sarmalayıcıyı `container: card / inline-size` ile sorgu kapsayıcısı yap. Kapsayıcı yeterince genişlediğinde `@container card (min-width: 28rem)` içindeki kurallarla iç düzeni değiştir.
- Dar görünüm stilini bileşenin temel CSS’inde tut. Sorgu içinden kapsayıcının alt öğelerini biçimlendir ve bileşeni farklı genişlikteki yuvalarında dene.

[Micro layouts](https://web.dev/learn/design/micro-layouts) · [Container queries](https://web.dev/learn/css/container-queries)

## Esnek yerleşimler

- Satır ve sütun hizası gereken koleksiyonlarda Grid kullan. Örneğin `repeat(auto-fit, minmax(min(100%, 16rem), 1fr))` ile kart sayısını kullanılabilir genişliğe bırak. İçteki `min()` çok dar kapsayıcılarda sabit alt sınırın taşmasını önler.
- Araç çubuğu ve etiket grubu gibi tek eksende akan öğelerde Flexbox, `flex-wrap: wrap` ve `gap` kullan. Uzun metinlerin daralması gereken Grid veya Flexbox çocuklarına gerektiğinde `min-inline-size: 0` ve `overflow-wrap: anywhere` uygula.
- Görsel yerleşim değişse de belge ve klavye odağı sırası içeriğin okuma sırasını izlesin.

[Macro layouts](https://web.dev/learn/design/macro-layouts) · [Micro layouts](https://web.dev/learn/design/micro-layouts)

## Responsive images

- Aynı kadrajın farklı çözünürlüklerini `srcset` ile sun. `w` tanımlayıcıları dosyanın gerçek piksel genişliğini, `sizes` ise kırılma noktalarında görselin CSS’te kapladığı alanı yansıtsın. `src` temel kaynak olarak kalsın.
- Ekrana göre kadraj veya dosya biçimi değişecekse `<picture>` ve `<source>` kullan. İçerideki `<img>` öğesinde `src` ve uygun `alt` metni bulunsun.
- Alanı önceden ayırmak için `width` ve `height` belirt. CSS’te `max-inline-size: 100%` ve `block-size: auto` ile görseli kapsayıcıya sığdır. Farklı en-boy oranları kullanan kadrajlar için doğru oranı da tanımla.
- Ekranın altındaki görsellerde `loading="lazy"` kullan. İlk ekrandaki ana görseli normal yükle ve LCP öğesi olduğu doğrulanırsa `fetchpriority="high"` değerini değerlendir.

[Responsive images](https://web.dev/learn/design/responsive-images) · [The picture element](https://web.dev/learn/design/picture-element)
