---
version: alpha
name: ElseForm · Deneme Defteri
description: Davetli mobil web deneyiminde fikri, uygulama adımlarını ve kişisel denemeleri aynı kartta birleştiren tasarım sistemi.
colors:
  light:
    canvas: "#F7F4EA"
    surface: "#FFFDF6"
    tint: "#E5EFE8"
    ink: "#19332F"
    muted: "#49605A"
    outline: "#6B8077"
    action: "#005C50"
    action-hover: "#004D43"
    action-pressed: "#003C35"
    on-action: "#FFFFFF"
    accent: "#99401F"
    error: "#9C273B"
    success: "#206032"
    focus: "#2857B0"
  dark:
    canvas: "#102422"
    surface: "#192F2C"
    tint: "#223F38"
    ink: "#F7F4EA"
    muted: "#B8CDC4"
    outline: "#87A499"
    action: "#84DEC4"
    action-hover: "#9CEAD3"
    action-pressed: "#6BCAB0"
    on-action: "#0C2B25"
    accent: "#FFB18F"
    error: "#FF9DA7"
    success: "#9ADDA1"
    focus: "#A9C8FF"
  scrim: "rgba(0, 0, 0, 0.48)"
typography:
  title:
    fontFamily: "Literata, Georgia, serif"
    fontSize: 1.75rem
    fontWeight: 600
    lineHeight: 1.2
  card-title:
    fontFamily: "Literata, Georgia, serif"
    fontSize: 1.375rem
    fontWeight: 600
    lineHeight: 1.3
  section:
    fontFamily: '"Source Sans 3", Arial, system-ui, sans-serif'
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: '"Source Sans 3", Arial, system-ui, sans-serif'
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: '"Source Sans 3", Arial, system-ui, sans-serif'
    fontSize: 1rem
    fontWeight: 600
    lineHeight: 1.5
  meta:
    fontFamily: '"Source Sans 3", Arial, system-ui, sans-serif'
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: 8px
  photo: 12px
  dialog: 16px
spacing:
  space-1: 0.25rem
  space-2: 0.5rem
  space-3: 0.75rem
  space-4: 1rem
  space-6: 1.5rem
  space-8: 2rem
  space-12: 3rem
  type:
    title-offset: 1.4rem
    title-vw: 1.6
    title-max: 2.5rem
    measure-ch: 65
  breakpoint:
    pair: 42em
    dialog: 48em
    wide: 68em
  grid:
    base-columns: 1
    pair-columns: 2
    wide-columns: 3
    detail-columns: 12
    photo-span: 5
    content-span: 7
    preview-x: 4
    preview-y: 3
  layout:
    page-max: 76rem
    form-max: 40rem
    dialog-max: 44rem
  detail:
    rail: 2px
    inset: 12px
  control:
    target-min: 44px
    border: 1px
    selected-inset: 2px
    focus-ring: 3px
    focus-gap: 2px
    icon: 20px
    stroke: 2px
  dialog-travel-max: 8px
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  surface-exit:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  reduced:
    duration: 0ms
    delay: 0ms
    timingFunction: ease-out
components:
  page:
    backgroundColor: "{colors.light.canvas}"
    textColor: "{colors.light.ink}"
    typography: "{typography.body}"
  page-title:
    typography: "{typography.title}"
  navigation:
    typography: "{typography.control}"
    textColor: "{colors.light.ink}"
  navigation-current:
    textColor: "{colors.light.action}"
  button-primary:
    backgroundColor: "{colors.light.action}"
    textColor: "{colors.light.on-action}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
  button-primary-hover:
    backgroundColor: "{colors.light.action-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.light.action-pressed}"
  button-risk:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.error}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
  control-disabled:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.muted}"
  link:
    textColor: "{colors.light.action}"
  link-hover:
    textColor: "{colors.light.action-hover}"
  link-pressed:
    textColor: "{colors.light.action-pressed}"
  choice:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
  choice-checked:
    backgroundColor: "{colors.light.tint}"
  save:
    textColor: "{colors.light.action}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
  save-saved:
    backgroundColor: "{colors.light.tint}"
  field:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
  field-label:
    typography: "{typography.control}"
    textColor: "{colors.light.ink}"
  field-hint:
    typography: "{typography.meta}"
    textColor: "{colors.light.muted}"
  field-error:
    typography: "{typography.meta}"
    textColor: "{colors.light.error}"
  icon:
    size: "{spacing.control.icon}"
  card-preview:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    typography: "{typography.card-title}"
  card-meta:
    textColor: "{colors.light.muted}"
    typography: "{typography.meta}"
  photo:
    rounded: "{rounded.photo}"
  dialog:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.dialog}"
  dialog-overlay:
    backgroundColor: "{colors.scrim}"
  detail-section:
    typography: "{typography.section}"
    textColor: "{colors.light.ink}"
  idea-rail:
    backgroundColor: "{colors.light.action}"
    width: "{spacing.detail.rail}"
  trial-mark:
    backgroundColor: "{colors.light.accent}"
    width: "{spacing.detail.rail}"
  trial-result:
    typography: "{typography.control}"
    textColor: "{colors.light.ink}"
  trial-note:
    typography: "{typography.body}"
    textColor: "{colors.light.ink}"
  status-pending:
    textColor: "{colors.light.accent}"
    typography: "{typography.meta}"
  status-confirmed:
    textColor: "{colors.light.success}"
    typography: "{typography.meta}"
  status-error:
    textColor: "{colors.light.error}"
    typography: "{typography.meta}"
---

# ElseForm · Deneme Defteri

## Overview

Bir fikri seçen kişi, nasıl uygulandığını ve başkalarının hangi koşullarda ne sonuç aldığını aynı kartta okuyabilmeli. Akışta fotoğraf, künye ve serif başlık fikri tanıtır. Detayda **Fikir** ve **Denemeler** aynı sol çizgiyi paylaşır. Her denemenin ilk satırında sonuç ve yazar birlikte görünür. İlk denemenin de, sonradan eklenen çekincenin de yeri bellidir.

Bu dosyanın YAML bölümü görsel değerlerin tek kaynağıdır. Aşağıdaki kurallar bu değerlerin hangi durumda birleştiğini tanımlar. [Ürün tasarımı §C–D](docs/design/PRODUCT_DESIGN_SPEC.md) akışları ve K1–K10 kabul senaryolarını, [SPEC R1–R8](docs/SPEC.md) ürün davranışını, [istemci sözleşmesi](docs/client/client_architecture_spec.md) veri ve gezinti sınırlarını belirler. [Yerel DESIGN.md alpha biçiminde](docs/design/design-spec.md) grup adları kendiliğinden tema veya medya sorgusu oluşturmaz.

## Colors

Krem sayfadaki yeşil mürekkep kaynak fikri, kiremit çentikler kişisel notları ayırır. Koyu temada Fikir çizgisi açık yeşil (`action`), deneme çentikleri açık kiremit rengindedir (`accent`). Fotoğrafın üstüne metin, işlem veya rozet bindirme.

**Tema çözümleme.** İlk boyamada `:root` için `colors.light` kullan. `(prefers-color-scheme: dark)` altında aynı adları `colors.dark` ile değiştir. Yerel tarayıcı kontrollerinin `color-scheme` değerini de eşleştir. Tercih yoksa açık tema geçerlidir. Kullanıcı ayarı, tarayıcı kaydı veya JavaScript ile tema tespiti gerekmez.

Bileşenlerdeki her `{colors.light.X}` başvurusunu önce `var(--ef-X)` olarak bağla. Seçili temanın `colors.<tema>.X` değeri bu değişkeni besler. Örneğin `button-primary-hover.backgroundColor` her iki temada da `--ef-action-hover` kullanır. Sabit renk dışa aktarırken koyu tema için başvurunun yalnız `light` bölümünü `dark` ile değiştir, sonra çöz. `colors.scrim` ortaktır.

| Rol | Uygulama |
|---|---|
| `canvas`, `surface`, `tint` | Sırasıyla sayfa, opak kart/alan/diyalog ve seçili satır/bilgi zemini. |
| `ink`, `muted` | Başlık ve gövde için ilki, yazar, açıklama ve kullanılamayan kontrol için ikincisi. |
| `outline`, `focus` | Kontrol sınırı ve ayraç için ilki, dış odak halkası için ikincisi. İkisini de küçük yazıda kullanma. |
| `action`, `action-hover`, `action-pressed` | Birincil dolgu veya opak zemin üzerinde bağlantı. Seçim işareti ve Fikir çizgisi `action`. |
| `on-action` | Yalnız üç eylem dolgusu üstündeki metin ve ikon. |
| `accent`, `error`, `success` | Sırasıyla not çentiği ve inceleme bekleme etiketi, hata ve riskli işlem, sunucunun doğruladığı işlem. Sonucun olumlu veya olumsuz olması bu renkleri değiştirmez. |

**Kontrast bütçesi.** Üç opak zeminde her metin rengini en az 4,5∶1, gerekli çizgi ve işaretleri en az 3∶1 ile denetle. İki temada aşağı yuvarlanmış en düşük oranlar metinde 5,74∶1, kontrol sınırında 3,58∶1, odakta 5,79∶1 ve dolu düğme yazısında 7,70∶1. Perdeyi metin zemini olarak kullanma. Renk çiftini değiştirirken durumları da yeniden ölç.

### Tailwind CSS ve shadcn/ui

[TECH_STACK](docs/TECH_STACK.md) paket sürümü sabitlemez. Aşağıdaki adlar [Tailwind tema değişkenleri](https://tailwindcss.com/docs/theme) ve [shadcn/ui renk çiftleri](https://ui.shadcn.com/docs/theming) için eşlemedir. shadcn/ui kurulu değil, bu eşleme eklenirse geçerlidir. shadcn değişkeni sağdaki `--ef-*` değişkenine başvurur. Tailwind'in CSS tabanlı tema biçiminde bu değişkenleri `@theme inline` ile `--color-*` adlarına bağla. Örneğin `bg-primary text-primary-foreground` her durumda doğru çifti alır.

| shadcn/ui | ElseForm rolü |
|---|---|
| `--background` / `--foreground` | `canvas` / `ink` |
| `--card`, `--popover` ve karşılık gelen `-foreground` | `surface` / `ink` |
| `--primary` / `--primary-foreground` | `action` / `on-action` |
| `--muted` / `--muted-foreground` | `tint` / `muted` |
| `--accent` / `--accent-foreground` | `tint` / `ink` |
| `--border`, `--input` / `--ring` | `outline` / `focus` |
| `--destructive` | `error` metni veya sınırı, zemin `surface` |

Kiremit için ayrı `--color-ef-accent` kullan. shadcn'in `--accent` değeri bir etkileşim zeminidir. Hover ve basılı dolguları açıkça `--ef-action-hover` ve `--ef-action-pressed` ile eşleştir. Varsayılan saydamlık, soluk halka ve koyu tema sınıfları bu çiftleri değiştirmesin.

## Typography

| Rol | Nerede okunur? |
|---|---|
| `title` | Ekran ve detay başlığı. Diyalogda da aynı hiyerarşi. |
| `card-title` | Akış ve Kaydedilenler bağlantısı. Literata yalnız bu iki başlık rolünde. |
| `section` | Fikir, Denemeler ve form bölümleri. |
| `body` / `control` | Adımlar, not ve girilen değerler / düğme, etiket ve sonuç seçeneği. |
| `meta` | Kategori, yazar, durum, yardım ve alan hatası. |

`title.fontSize` alt sınır ve sabit boyut yedeğidir. `spacing.type` içindeki `title-offset` ile `title-vw` katsayısını ara değerde, `title-max` değerini üst sınırda kullan. Sonuç **`clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem)`**. Gövde için `measure-ch` sayısına `ch` ekle ve `max-inline-size: 65ch` uygula. Böylece alpha boyut alanlarında yalnız izin verilen birimler kalır.

Tailwind'de `--font-serif` ve `--font-sans` sırasıyla `title` ve `body` ailelerini taşır. Her `--text-<rol>` boyutunu kendi `--line-height` ve `--font-weight` son ekleri ve doğru aile ile birlikte uygula. Satır yüksekliği birimsizdir. Yükleme sırasında Georgia veya Arial hemen görünür, ikisi de yoksa sistem yazısı kullanılır. Arial’in genişliği Source Sans 3’e yakındır. Geniş bir sistem yazısı (ör. DejaVu Sans) satırları böler ve yazı gelince akışı kaydırır. Yerel WOFF2 kullanımından önce lisansı, Türkçe glifleri ve toplam aktarımı doğrula. Harici yazı isteği gönderme.

“İşe yaradı”, “Işık”, “öğütülmüş” ve “çığ” sözcüklerini yedek ve asıl yazıda dene. Başlık, not ve hatayı tam göster. Uzun sözcüklerde `overflow-wrap: anywhere`, daralan grid ve flex öğelerinde `min-inline-size: 0` kullan. Çok satırlı içerikte sabit yükseklik ve satır sınırı yok.

## Layout

Sayfanın içini ortala ve `spacing.layout.page-max` ile sınırla. Kenar payları bu genişliğin dışındadır. `spacing.space-1` Tailwind'in `--spacing` birimine karşılık gelir. Etiket ile alan arasında `space-2`, notlar arasında `space-4`, bölümler arasında `space-8` kullan. Birimler kök yazı boyutuyla büyür.

| En küçük genişlik | Akış ve Kaydedilenler | Kenar | Sütun arası | Detay ve gezinme |
|---|---|---|---|---|
| Temel | 1 sütun | `space-4` | Yok | Tam ekran diyalog, tek sütunlu sayfa, ana eylemler altta |
| `pair` · 42em | 2 sütun | `space-6` | `space-6` | Gezinme ve detay aynı kalır |
| `dialog` · 48em | 2 sütun | `space-6` | `space-6` | Diyalog ortalanır, en çok 44rem |
| `wide` · 68em | 3 sütun | `space-8` | `space-6` | Tek üst gezinme, tam sayfada 5/12 fotoğraf ve 7/12 içerik |

`spacing.breakpoint.*` değerlerini artan sırada [Tailwind kırılma noktalarına](https://tailwindcss.com/docs/responsive-design) `--breakpoint-pair`, `--breakpoint-dialog` ve `--breakpoint-wide` olarak aktar. Üçü de `em` kullanır. Varsayılan eşiklerle karıştırma. Medya sorgusuna derleme sırasında gerçek değeri ver. `spacing.grid` sayıları birimsizdir. Eşit sütunları `minmax(0, 1fr)` ile kur. Sıra soldan sağa ve yukarıdan aşağıya ilerler. Görselin boyutu yayın sırasını değiştiremez.

- **Akış** — Künye ve başlığa yer kalmadığında Kaydet kendi kartının içinde alt satıra geçer. Kararı kartın kullanılabilir genişliğine göre ver. Etiketleri sar, dar kart için yeni ekran eşiği ekleme.
- **Detay** — Başlık, künye ve Kaydet'ten sonra geniş tam sayfada fotoğraf solda, Fikir ve devamı sağda. DOM sırası korunur. Diyalog her genişlikte tek sütun ve tek kaydırma alanıdır. Paylaş formu tek sütunda en çok `form-max` genişliğindedir.
- **Gezinme** — `wide` altında Keşfet, Paylaş ve Kaydedilenler altta. ElseForm, Kartlarım ve yalnız yetkiliye İnceleme üstte. Alt çubuğun gerçek yüksekliği ve `env(safe-area-inset-bottom)` için yer ayır. Güvenli alanı iki kez sayma. Etiketler sarıldığında ve sanal klavye açıldığında son kontrol ve odak görünür kalsın.
- **Fotoğraf** — Önizlemede `preview-x / preview-y` oranında (4∶3) alan ayır, ortadan kırp. Detay ve incelemede özgün kadrajın tümünü sığdır. Boyutları yüklemeden önce ayır. Gerçek genişlikler mevcutsa erişim denetimli kaynaklarda `srcset` ve sütun genişliğini yansıtan `sizes` kullan. İlk ana görsel normal, aşağıdakiler görünür alana yaklaşınca yüklenir. Özel görseli herkese açık bir optimizasyon adresine taşıma.

## Elevation & Depth

Akışta kartları boşluk ve opak yüzey ayırır. Detay diyaloğunda katman sırası sayfa → `scrim` (%48 siyah) → `surface`. Arka plan kaymaz ve etkileşim almaz. [Atmospheric Glass](docs/design/atmospheric-glass.md) örneğinden yalnız katman ayrımını kullan. Bulanıklık, parlama, doku görseli, hareketli gradyan veya kart gölgesi ekleme.

## Shapes

`rounded.control` düğme, seçim ve alana, `rounded.photo` fotoğrafa, `rounded.dialog` diyaloğa aittir. Tailwind karşılıkları `--radius-control`, `--radius-photo`, `--radius-dialog`. shadcn/ui boyut türevlerini bu üç role eşleştir. Hap biçimi veya iç içe kart kullanma. Kırpmayı fotoğrafla sınırla, bağlantının odak halkasını kesme.

**Defter çizgisi** — `idea-rail` Fikir boyunca kesintisizdir. Her deneme başında aynı eksene kısa bir `trial-mark` yerleşir. İki çizginin eni `spacing.detail.rail`, çizgiden metne uzaklık `spacing.detail.inset`. İkinci deneme de aynı hizada başlar. Dekoratif çizgiler erişilebilirlik ağacının dışındadır. Başlıklar ve sıralı liste çizgisiz de anlaşılır.

**İkonlar** — `spacing.control.icon` kutusunda `stroke` kalınlığı ve yuvarlak uçlar kullan. Kayıt ayracı boş/dolu görünür. Kapatma çarpısının düğme adı “Kapat”. Dekoratif SVG'leri okuyucudan gizle.

## Motion & Micro-interaction

| Token | Davranış |
|---|---|
| `state-change` | Hover ve basış renklerini 120 ms içinde değiştir. Birincil düğme `control-disabled` durumuna girerken ve bu durumdan çıkarken metin ve dolgu renklerini birlikte, anında değiştir. Odak halkası anında görünür. |
| `surface-enter` | Diyalog 180 ms içinde yerine gelir. Dikey mesafe en çok `spacing.dialog-travel-max`. |
| `surface-exit` | Kapanış 120 ms sürer. Odak ve geçmiş değişimini animasyon sonuna bağlama. |
| `reduced` | `prefers-reduced-motion: reduce` altında süre, gecikme ve yer değiştirme sıfır. Doğrudan kaydır. |

CSS yeterlidir. [Motion for React](https://motion.dev/docs/react-transitions) gerektiğinde aynı öğeye tek geçiş uygula. `tween` için süre ve gecikmeyi ms'den saniyeye çevir (120 → 0.12, 180 → 0.18). CSS `ease-out` karşılığı `[0, 0, 0.58, 1]`. [useReducedMotion](https://motion.dev/docs/react-use-reduced-motion) etkinse renk geçişi dahil tümünü anında tamamla. İskelet sabit kalır. Akışa giriş animasyonu, konfeti ve olumlu sonuca özel ödül yok.

## Voice & Content Strategy

Türkçe cümle düzenini koru. İşlemi ve değişecek şeyi adlandır. “Kaydet” özel listeyi, “İncelemeye gönder” yayın sürecini, “Sonucu paylaş” aynı karttaki denemeleri değiştirir. Süre yoksa “hızlı” yazma. Malzeme veya süre yoksa boş bölüm gösterme.

| Kart kategorisi | `positive` | `mixed` | `negative` |
|---|---|---|---|
| Food | Beğendim | Kararsızım | Beğenmedim |
| Life Hacks | İşe yaradı | Kısmen işe yaradı | İşe yaramadı |

Üç etiket de aynı `choice` ve `trial-result` stilini alır. Örneğin “Kısmen işe yaradı · Can” altında “Kalın kılıfla sığmadı. Kılıfı çıkarınca yatay durdu.” gösterilir. Yazar kendi fikrini denediyse “Kart sahibi” ekle. Sonuçları yıldız, yüzde, popülerlik veya kategoriler arası puana dönüştürme.

## Components

Varyantlar yalnız belirttikleri özellikleri değiştirir. Örneğin `button-primary-pressed` tabanın yazısını ve köşesini korur. `control-disabled` etkinlik renklerinin önüne geçer. Odak halkası, seçim işareti ve alan hatası birbirini silmez.

### Kontroller ve erişilebilirlik

| Durum | Görsel ve davranış |
|---|---|
| Normal | Birincil eylem `button-primary`. Metin bağlantısı altı çizili. Riskli eylem `button-risk`. Ayrı dokunma kontrollerinin en ve boyu en az `target-min` (44 × 44 CSS px). Metin sarılırsa kontrol büyür. |
| Üzerinde / basılı | İnce işaretçide `(hover: hover) and (pointer: fine)` için `-hover`, etkin basış için öncelikle `-pressed` varyantını kullan. İşlem hover gerektirmez. |
| Odak | `:focus-visible` için 3 px `focus` dış çizgisi ile kontrol arasında 2 px opak zemin bırak. `forced-colors` altında gerçek dış çizgi ve seçim işaretini koru. |
| Seçili | `choice-checked` üzerinde 2 px iç `action` çizgisi ve işaret. Gezinmede geçerli bağlantı altı çizili, `aria-current="page"` taşır. |
| Gönderiliyor | “Gönderiliyor…” göster ve aynı gönderimi kilitle. Sonuç doğrulanana kadar başarı duyurma. Kaydet'in hızlı dokunuş kuralı aşağıda. |
| Kullanılamaz | `control-disabled`, etkisiz kontrol ve görünür neden. Tüm öğeyi saydamlaştırma. Yetkisiz işlemi hiç sunma. |
| Geçersiz | `field` için 1 px `outline` sınırı `error` olur. Girilen metin `ink` kalır. Altında neden ve düzeltmeyi `field-error` ile göster. |

Sayfa dili `tr`. Ana içeriğe geçiş bağlantısı, adlandırılmış gezinme, `main`, sıralı başlıklar ve yerel bağlantı/düğme kullan. Görünür etiket erişilebilir adın içinde kalır. Tüm işlemleri klavye ve tek dokunuşla sun. Bir değişikliği etkin görünümde tek `role=status` bölgesinden bir kez duyur. Yalnız kesintiye yol açan hata için gerektiğinde `role=alert` kullan.

### InviteGate, Feed ve SavedList

- **Davet** — “Bir fikir bul, dene ve nasıl gittiğini paylaş.” İlk katılımda görünen ad ve “Daveti kabul et” sun. Önizleme daveti tüketmez. Belirteci geçmişten temizle. Geçersiz, kullanılmış veya süresi dolmuş bağlantıda yeni bağlantının nasıl alınacağını anlat.
- **Keşfet** — Başlık, Yenile, Tümü / Food / Life Hacks ve ilk kart. Görünür grup adıyla yerel radyo grubu veya [Radix RadioGroup](https://www.radix-ui.com/primitives/docs/components/radio-group) kullan. `data-state=checked` seçili görünümü alır. Tab gruba girer, oklar seçimi değiştirir. Açılışta URL'deki geçerli kategoriyi seç. Yalnızca kategori belirtilmemişse Tümü seçilidir. Filtre URL'yi değiştirir, odağı korur ve imleci sıfırlar. Son seçim kazanır.
- **Liste** — En yeni yayın önce gelir. Yalnız Keşfet'te sınırlı otomatik yükleme, ardından “Daha fazla göster”. Detay açıkken veya sekme gizliyken dur. Otomatik eklemede odak sabit, elle eklemede ilk yeni başlıktadır. Son sayfada düğmeyi kaldır. Hatada otomatiği durdur ve aynı imleçle “Tekrar dene” sun.
- **Yenile** — Yanıt gelene kadar liste ve konum sabit. Başarıda aynı filtreyle başa dön, ek sayfaları ve sayacı sıfırla. Hatada “Yenilenemedi. Önceki kartları görüyorsun.” Sekmeye veya listeye dönüşte kendiliğinden yenileme yok.
- **Boş durumlar** — Filtrede “Bu kategoride henüz kart yok” ve “Tümünü göster”. Tümü boşsa “Henüz yayımlanmış kart yok” ve “Yenile”. Kaydedilenler'de “Yalnızca sen görebilirsin.” Liste boşsa “Henüz kart kaydetmedin” ve “Keşfet”.

### CardPreview ve Kaydet

Fotoğraf → kategori ve yazar → başlık. Fotoğraf ve başlık tek bağlantı ve tek odak durağıdır. Bağlantının adı görünür başlıktan gelir. Sağdaki Kaydet ayrı düğmedir. Kaydetmek detayı açmaz, akışı yeniden sıralamaz. Aynı önizlemeyi iki listede de kullan.

“Kaydet” → “Kaydedildi” geçişinde ayraç dolar. Erişilebilir adı “Kaydedildi, kayıttan çıkar — Kaset kutusundan telefon standı” gibi güncelle. Son niyeti hemen göster. Kart başına tek yazma sürerken yeni seçimleri birleştir. Yanıt geldiğinde gerekiyorsa son seçimi uygula. `is_saved` ile açık görünümleri eşitle. Kesin hatada geri al ve duyur, belirsizlikte yalnız o kartı doğrula.

### CardDetail ve TrialForm

Akıştan veya Kaydedilenler'den açıldığında karta özgü adres ve [Radix Dialog](https://www.radix-ui.com/primitives/docs/components/dialog) kullan. `open` ve `closed` durumları giriş ve çıkışa bağlanır. Diyaloğu başlık adlandırır. Açılışta başlığa odaklan, Tab ve Shift+Tab içeride dolaşsın. Kapat, Escape ve tarayıcı geri aynı geçmiş adımını bir kez geri alır. Filtre, sayfalar, otomatik yükleme sayacı, konum ve tetikleyici odak geri gelir. Kart kalktıysa sıradaki başlığa, o da yoksa liste başlığına dön. Doğrudan giriş, yeni sekme ve yenilemede aynı içerik tam sayfa açılır. Liste geçmişi yoksa “Keşfe dön” sun.

1. Başlık → kategori ve yazar → Kaydet → tam fotoğraf → Fikir → farklılık → varsa malzeme ve süre → adımlar → Denedim → Denemeler.
2. **Denedim** aynı detayda formu açar. Odağı “Nasıl sonuçlandı?” grubuna taşı. Başlangıçta seçim yok. Bir sonuç ve kısa not zorunlu. “Ne oldu, ikinci seferde neyi değiştirdin?” ipucunu nota bağla. Tek fotoğraf isteğe bağlı.
3. **Sonucu paylaş** yanıtında kimliğe göre tekilleştir. Sonucu listenin başına koy, formu kapat, “Denemen paylaşıldı” duyur ve odağı “Tekrar denedim” düğmesine döndür. Yeniden açıldığında form boş gelir. Önceki denemeyi koru.
4. **Vazgeç**, detay kapatma ve geri sırasında formda not varsa çıkmadan önce uyar. Not henüz gönderilmediyse veya gönderim kesin olarak reddedildiyse “Notun paylaşılmadı. Çıkarsan silinecek.” göster. Sonuç belirsizse “Paylaşım sonucu doğrulanamadı. Çıkarsan formdaki metin silinecek.” göster. Fotoğraf seçiliyse aynı ayrımı koru ve fotoğrafın da silineceğini belirt. Önce “Yazmaya devam et”, sonra “Notu bırak ve çık”. İptalde metin ve odağı koru. Onayda yalnız istenen çıkışı tamamla. Form kapanınca odağı tetikleyiciye döndür.
5. Her satırda sonuç ve yazar, tam not, varsa fotoğraf. Sıfır sonuçta “Henüz deneme paylaşılmadı”. Devamı yalnız “Daha fazla deneme göster” ile yüklenir.

### CardForm, Kartlarım ve İnceleme

**Paylaş** sırası kategori → başlık → tek zorunlu fotoğraf → “Neyi farklı yaptın?” → “Neye ihtiyacın var?” (isteğe bağlı) → “Nasıl yaptın?” → tahmini dakika (isteğe bağlı) → “İncelemeye gönder”. Malzeme boşsa gerekenleri adımlarda anlatmayı hatırlat. Kalıcı etiket, seçili dosya önizlemesi, değiştir ve kaldır sun. Hatalı kart fotoğrafını yenilemek gerekir. Deneme fotoğrafı kaldırılabilir.

Gönderimde zorunlu metinleri kırparak denetle. İlk hatalı alana odaklan. `aria-invalid` ve `aria-describedby` ile hata ve ipucunu ilişkilendir. Dosya hatasında metni koru. Aynı hesap, sekme ve oturumda saklanan metni geri getir. Her tam sayfa geçişinde fotoğrafı ve metinle eşdeğerlik yanıtını yeniden iste. Yenileme sonrası metin geri gelmiş ancak önceden seçilen fotoğraf artık bellekte yoksa “Metnin geri geldi. Fotoğrafı yeniden seç.” göster. Depolama kapalıysa yenileme riskini açıkla. Deneme notu için kalıcı kurtarma sözü verme.

| Durum | Görünüm ve izinli işlem |
|---|---|
| İncelemede | Yanıt sonrası `status-pending` ve Kartlarım bağlantısı. Yetkili tam içeriği ve yazarı görür. “Onayla”, gerekçeli “Reddet” veya kartı bekleten “Sonraki kart”. Kendi kartı kuyruğa gelmez. |
| Reddedildi | Gerekçe ve “Düzeltip yeniden gönder”. Form satırın yerinde açılır. Kayıtlı fotoğraf “Fotoğrafı değiştir” ile gösterilir. Tekrar incelemeye döner. |
| Yayında | Yerinde düzenleme yok. Arşivlemeden önce listelerden kalkacağını, geçmişin korunacağını ve yeni sonuç alınmayacağını açıkla. Önce iptal seçeneği. |
| Arşivlendi | Akıştan ve özel listeden çıkar. Yeni kayıt ve deneme yok. Erişimi olanlara detay “Arşivlendi” etiketiyle, Kaydet ve Denedim olmadan salt okunur açılır. Arşiv önce tamamlandıysa “Kart arşivlendi. Notun paylaşılmadı.” Kendi gönderilmemiş notunu aynı oturumda seçilebilir tut. |
| Kapatıldı | İnceleyen detayda “Güvenlik nedeniyle kapat”ı seçer, zorunlu gerekçeyi yazar ve geri alınamayacağını görür. Ardından detayın yerinde “Kart kapatıldı” başlığı odak alır. |

İncelemede yinelenen kararı kilitle, başarıda sıradaki karta geç. Boş kuyrukta “İncelenecek kart yok”. Güvenlik nedeniyle kapatılan içeriği katılımcılara gösterme. Denemelerin ön incelemeden geçtiğini söyleme.

### Ortak durumlar ve veri sınırı

401, 403 ve 404 yanıtlarında veya hesap değiştiğinde oturum ve erişim kuralları önceliklidir. Erişilemeyen içeriği listede tutma, eski isteği tekrarlama. Geri alma işlemi veya geç gelen yanıt temizlenen veriyi geri getirmesin.

| Koşul | Kurtarma |
|---|---|
| İlk veri bekleniyor / bozuk görsel | Gerçek oranlarda sabit yer tutucu ve tek yükleme duyurusu. İncelemede zorunlu fotoğraf görüntülenene kadar “Onayla” düğmesini devre dışı bırak ve nedenini göster. “Fotoğraf yüklenemedi” durumunda başlık ve diğer izinli eylemler çalışır. |
| Ağ hatası / belirsiz gönderim | Listeyi veya formu koru. Aynı kart veya deneme gönderimini aynı `request_id` ile tekrar et. Düzeltilmiş içerik veya yeni deneme ayrı işlemdir. |
| 401 / 403 / 404 | Oturum bitince özel veriyi temizle ve yeniden erişime yönlendir. Erişim yoksa kaynak ve diğer notları kaldır. “İçerik artık erişilebilir değil” dışında ayrıntı verme. |
| 409 / 422 / 429 | Sırasıyla yalnız ilgili kaydı doğrula, alan hatalarını göster veya sunucunun bekleme süresini açıklayıp gönderimi kapat. |
| Başarı | Sunucu yanıtını ilgili satıra işle. Kalıcı görsel değişikliği kısa duyuru ile tamamla. |

Next.js ilk HTML ve TanStack Query için aynı sonucu kullanır. Form React Hook Form ve Zod ile yereldir. Hesap değişince istekleri iptal et, eski yanıtları yok say ve özel içeriği temizle. FastAPI izinlerini ve alan sınırlarını izle. Ekran veya tema başına bileşen kopyası, ek sorgu ya da ortak özel veri önbelleği oluşturma.

## Do's and Don'ts

- **Fikirle başla.** İlk kart önüne tur veya tanıtım koyma. Kaydı özel tut. Toplu kayıt sayısı, sohbet, hafıza, kişiselleştirme ve PoC dışı işlemler için yer ayırma.
- **Görsel anlamı koru.** Yakındaki metin aynı bilgiyi eksiksiz veriyorsa tekrarlanan fotoğrafta `alt=""` kullan. Farklılık, adım veya notta görsele özgü bilgiyi anlatmaya yönlendir. Dosya adı veya “kart fotoğrafı” eşdeğer değildir.
- **Karar sınırını koru.** [4B fotoğraf politikası](docs/PLAN.md#fotoğraf-politikası-ve-alternatif-metin) uyarınca yazar mevcut metni yetersiz bulursa en fazla 350 karakterlik boş olmayan alternatif metin gerekir. Arşiv okuma, saklama ve güvenlik kapatması [4C kararlarını](docs/PLAN.md#4c-author-decisions) izler. Denemeleri bildirme süreci [ürün tasarımı §D4](docs/design/PRODUCT_DESIGN_SPEC.md) kapsamında açıktır. Yeni alan, izin veya API varsayma. Metin sınırları ve sayfalama için [SPEC §2](docs/SPEC.md) geçerlidir.
- **İki temayı birlikte sına.** [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) hedefine göre klavye, ekran okuyucu, yüksek kontrast ve azaltılmış hareketi K6–K7 ile kontrol et. 320, 390, 768, 1024, 1440 CSS px ve her eşiğin iki yanında, %200 metin ve 1280 px'te %400 yakınlaştırma ile kayıp veya yatay sayfa taşması olmamalı. Renk hesabı tek başına uygunluk kanıtı sağlamaz.
- **Kabul ölçütünü izle.** K1–K5 akış ve oturumu, K8 istek bütçesini, K9–K10 hız ve anlaşılabilirliği sınar. Pilot görüntülemesini yalnız uygun detay etkin sekmede gerçekten görünürken kaydet. Ölçüm yanıtı paylaşımı bekletmez.
