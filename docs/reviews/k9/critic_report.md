# K9 · Küçük fotoğraf boyu · 7. aşama, eleştirel inceleme

**Hedef** · [design_draft.md](../../../design_draft.md), tasarım bölümü (1–254), `8964931` ile aynı metin. Birinci tur.

**İnceleyiciler** · `egm-design`, `egm-structural` ve `egm-style`. Üçü de bu konuşmayı görmeden, salt okunur çalıştı. Test veya ölçüm çalıştırmadılar, önceki aşamaların raporlarını açmadılar. Çalışmayan inceleyici yok.

**Sonuç** · Blocker yok, 6 Major, 17 Nit. Ham sayı 9 Major ve 19 Nit idi, aynı kökten gelenler birleştirildi. Yapı incelemesi bölüm düzenini, tabloları ve bağlantıları uygun buldu.

“Denetim” satırları ana ajanın kaynaklarda yaptığı kontroldür, inceleyicinin görüşü değildir. Kimlikler `<inceleyici>-<tur>-<sıra>` biçimindedir.

## Özet

| Bulgu | Kimlik | Önceki aşama | Sahip kararı gerekir mi |
|---|---|---|---|
| M1 · Bellek payının 0–2 olduğu tasarımda yazmıyor | design-1-2, design-1-7, style-1-1 | 5: M3, 6: 1 | Evet, durma ölçütü |
| M2 · Pilotta ağır fotoğraf payını sayacak yol yok | design-1-1, style-1-4, style-1-10 | 6: 5 | Evet, sayım yolu |
| M3 · Eşzamanlı yüklemedeki %35 artış karara bağlanmamış | design-1-3, style-1-6 | – | Evet, eşik |
| M4 · Boy kuralı iki yerde farklı | style-1-3 | 5: M1, 6: 6 | Evet, kuralın kendisi |
| M5 · Deneme notunun korunması kesin yazılmış | style-1-2 | 5: M2 | Hayır |
| M6 · Ayrıntı yargısının sahibi yanlış okunuyor | style-1-5 | – | Hayır |

## Major

### M1 · Bellek payının 0–2 olduğu tasarımda yazmıyor

- **Kaynak** · design-1-2, design-1-7, style-1-1.
- **Yer** · “Goals” 7. madde, “Dayanak ölçüm”, “1. Küçük dosyayı üretmek” durma koşulu, “9. Riskler ve sınırlar”.
- **Alıntı** · “Tepe bellek 209 ve 210 MB, yani değişmedi.”
- **Kusur** · Okuyan 260 sınırına yaklaşık 50 MB pay olduğunu sanır. Bugünkü kod yük altında 258–260 ölçüldü. Yeni kod hiç bellek eklemese de olağan oynama işi durdurabilir. Bu yalnız uygulama planında (1.5) yazıyor.
- **Aynı yerdeki iki eksik** · Hedef 7 “%20’yi aşmaz” diyor, durma koşulu ise ortancaya bakıyor. Tablodaki en yüksek koşular %21. Dayanaktaki %9 da tek örneğin sonucu, sonraki tablo %8–17 gösteriyor.
- **Öneri** · 258–260 başlangıç değerini Hedef 7’ye ve risk tablosuna yaz. 209–210’un yalnız görsel işleme ölçümü olduğunu belirt. Birimi MiB yap. Hedefe “ortanca” ekle.
- **Karar** · Ölçümden önce seçilmeli: mutlak 260 sınırı mı, eski sürüme göre en fazla belirli bir artış mı?
- **Denetim** · Doğru. Kaynak [pilot kaydının](../../PILOT_READINESS.md) yük tablosu.

### M2 · Pilotta ağır fotoğraf payını sayacak yol yok

- **Kaynak** · design-1-1, style-1-4, style-1-10.
- **Yer** · “9. Riskler ve sınırlar” ilk satır, “4. Eski fotoğraflar”, “Open Questions”.
- **Alıntı** · “Pilotun ilk haftasında pay %5’i geçerse boy kuralı yeniden ele alınır.” Karşısında: “web durdurulmuşken çalışır” ve “Komut üç durumda çalışır”.
- **Kusur** · Sayıyı veren tek araç web kapalıyken çalışıyor ve üç durumun hiçbiri pilot haftası değil. İlk geçişteki sayı pilotta yüklenen fotoğrafları içermez. Kimin, hangi gün bakacağı da yazmıyor.
- **Seçenekler** · Web açıkken çalışan, yalnız sayan bir kip. Ya da pilot haftası için kısa bir kesinti ve dördüncü çalıştırma durumu.
- **Üçüncü seçenek (ana ajan)** · Kod eklemeden, API konteynerinde `v1/*.small.webp` dosyalarını boyuta göre sayan tek satırlık bir komutu README’ye yazmak. Sahipsiz dosyaları da sayabilir. Denenmedi.
- **Yazım** · “%5 bu taslağın önerisidir” cümlesi eşiği açık bırakıyor, oysa plan onaylandı.
- **Denetim** · Doğru.

### M3 · Eşzamanlı yüklemedeki %35 artış karara bağlanmamış

- **Kaynak** · design-1-3, style-1-6.
- **Yer** · “1. Küçük dosyayı üretmek”, ölçüm tablosunun altındaki paragraf. “9. Riskler ve sınırlar”. “Süre sınırı” tablosu.
- **Alıntı** · “İki eşzamanlı yüklemede toplam süre dört örnekte %−2 ile %19, birinde %35 arttı. Bu değerler gürültülüdür.”
- **Kusur** · %20 sınırı yalnız tek yükleme için. Eşzamanlı ölçümün sonucu hiçbir kararı etkilemiyor. Oysa sınırı gevşetme seçeneği “yoğun yüklemede 503 artar” diye reddedildi. Aynı etki seçilen tasarımda görüldü ama risk tablosunda yok.
- **Öneri** · Risk tablosuna “yoğun yüklemede 503 artışı” satırı. Eşzamanlı ölçüm için bir eşik ya da eşik koymama gerekçesi. “%−2 arttı” yerine “%2 azaldı”.
- **Denetim** · Doğru. İki yer doluyken [card_form.py](../../../backend/app/routers/card_form.py) beklemeden 503 veriyor. Bugün 4 gönderende 15, 8 gönderende 29 adet 503 kayıtlı.

### M4 · Boy kuralı iki yerde farklı

- **Kaynak** · style-1-3.
- **Yer** · “Goals” 2. madde, “1. Küçük dosyayı üretmek” adımları ve “Boşa denemeyi atlamak”, “Süre sınırı” tablosunun altındaki cümle.
- **Alıntı** · “Dosya 65.000 baytı aşarsa uzun kenar 640 px olur, yine aşarsa kalite bir kez 55’e iner.”
- **Kusur** · 101.500 baytı aşan dosyada kalite 75 denenmiyor. Hedef ve numaralı adımlar bunu söylemiyor. Son cümledeki “yalnız sığması beklenmeyen denemeyi geçer” ifadesi de %56’lık örnekle çelişiyor.
- **Öneri** · İstisnayı Hedef 2’ye yaz. Ya da 5. aşama M1’deki sade kuralı seç: 800 px kalite 75, aşarsa doğrudan 640 px kalite 55. O zaman istisna kalkar.
- **Denetim** · Doğru. Üç aşamada da bulundu.

### M5 · Deneme notunun korunması kesin yazılmış

- **Kaynak** · style-1-2.
- **Yer** · “6. İstemci”, “Büyük aç”.
- **Alıntı** · “Kart sekmesi açık kaldığı için deneme notu yerinde durur.”
- **Kusur** · Risk tablosu “Deneme notu kaybolabilir” diyor, kavram özeti telefondaki davranışın ölçülmediğini yazıyor.
- **Öneri** · “Kart sekmesi açık kalır, sayfa yeniden yüklenmedikçe deneme notu korunur. Telefonun arka plandaki sekmeyi yeniden yükleyip yüklemediği denenmedi (9. bölüm).” Hedef 4 hedef olarak kalabilir.
- **Denetim** · Doğru.

### M6 · Ayrıntı yargısının sahibi yanlış okunuyor

- **Kaynak** · style-1-5.
- **Yer** · “Sahibin reddettiği seçenekler”, sabit 640 px ve 480 px satırları.
- **Alıntı** · “Sahibin görsellerinde dikey fotoğraflar yumuşak kaldı, 800 px daha net” ve “bağlantı noktası zor seçilir”.
- **Kusur** · Karşılaştırmayı ajan yaptı, sahibin telefonda onayı bekleniyor. Kayıt, bağlantı noktasının 640 px’te de seçildiğini söylüyor, tablo söylemiyor. 480 px için okunabilirlik denemesi yok.
- **Öneri** · Karşılaştırmayı ajanın yaptığını ve onayın beklendiğini yaz. 480 px satırında “zor seçilir” yerine “seçilemeyebilir, denenmedi”.
- **Denetim** · Doğru. Kaynak pilot kaydındaki “Ayrıntı” maddesi. 480 px için yalnız hız sonucu var.

## Nit

| No | Kimlik | Yer | Bulgu ve öneri | Denetim |
|---|---|---|---|---|
| 1 | design-1-4 | “Open Questions” | K9 detayında deneme fotoğrafı yok, etkisi bilinmiyor. Detay ilk sayfada en çok 5 deneme getiriyor. Açık sorulara ekle veya test kartına fotoğraflı deneme koy | Doğru. Fotoğraflar `lazy`, risk düşük görünüyor |
| 2 | design-1-5 | “8. Devreye alma”, “Yedek · Komutlar değişmez” | README geri yüklemeyi web’i de açan `up -d --wait` ile bitiriyor ve yedeği alan sürümün kodunu istiyor. Küçük dosyasız yedekte sıra yazılmalı | Doğru |
| 3 | design-1-6 | “3. Okumak”, “4. Eski fotoğraflar” | Bozuk küçük dosya hiçbir uyarı üretmez, açılış denetimi yalnız ada bakar. Anahtarsız bir günlük satırı ekle veya sınırı 9. bölümde kabul et | Doğru. Kavram özeti eksik sayısının bildirilmesini istiyor |
| 4 | design-1-8 | “9. Riskler”, ayrıntı satırı | Detay penceresi 656 px’e kadar genişliyor. Dikey fotoğraf 600 veya 480 px, bilgisayarda büyütülerek gösterilir. Onaya bir masaüstü bakışı ekle | Doğru (hesap) |
| 5 | design-1-9 | “CUJ 1”, “metin kaymaz” | Akıştan açılan pencerede kayma olmaması tek denemeye dayanıyor. K9 testi pencereyi ölçmüyor. Kontrol ekle veya ifadeyi doğrudan detayla sınırla | Doğru |
| 6 | design-1-10 | “Alternatives Considered” | Ağır fotoğrafta 800 px’i koruyup kaliteyi düşürmek yazılmamış. Kısa ret gerekçesi yaz veya onay örneklerine ekle | Doğru, ölçülmedi |
| 7 | design-1-11 | “9. Riskler”, ayrıntı satırı | Onay ölçütü yalnız uygulama planında. Onay geç gelirse sonraki aşamaların eşik ve örnekleri yeniden yapılır | Ölçüt eksik. Zaman için sahip birleştirmeden önceyi seçti, 5. aşama M2 aynı konu |
| 8 | style-1-7 | “The Problem” | K9 tek engel gibi yazılmış, pilot kaydında dört engel var. “Kalıyor” da “sürüyor” diye okunabilir | Doğru |
| 9 | style-1-8 | “1. Küçük dosyayı üretmek”, “93–101,5 KB” | “Hâlâ üç kez kodlanır” yerine “kodlanabilir”. Alt sınır %70 oranını varsayıyor | Doğru |
| 10 | style-1-9 | “8. Devreye alma”, “Yedek” | “Çoğu fotoğrafta” için kanıt yok. En ağır ölçülen 92 KB, 540 KB’ın %17’si | Doğru |
| 11 | style-1-11 | “7. K9 testi” | “Beklenen aralıkta” yerine 55.000–65.000 bayt yaz | Doğru, değer uygulama planında |
| 12 | style-1-12 | “4. Eski fotoğraflar”, “Süre” | 2–4 dakika yalnız görüntü işleme. Kilit ve disk yazma eklenir | Doğru |
| 13 | style-1-13 | “6. İstemci”, “Hata” | “Bu bilinçli bir sınırdır.” bir şey söylemiyor, sil | Uygun |
| 14 | style-1-14 | “Status” satırı | “Bağımsız inceleme yapılmadı” artık eski | Doğru |
| 15 | style-1-15 | “Goals” 8. madde | Küçük dosyasız yedekte önce `small` gerektiğini ekle | Doğru, Nit 2 ile birlikte |
| 16 | structural-1-1 | “Süre sınırı” tablosunun altı | “1. bölümdeki atlama…” numaralı listeye dönüşüyor. Cümleyi rakamla başlatma | Doğru |
| 17 | structural-1-2 | Mimari şeması | “Bir kez çalışan komut” etiketi “Tekrar çalıştırılabilir” ile çelişiyor. “`small` komutu” yaz | Doğru |

## Kaynağı yalnız taslakta olan sayılar

İki inceleyici de süre tablosunun, 842/918 ms, 73–109 KB ve 105–245 ms değerlerinin ham kaydını bulamadı. Denetimde de pilot kaydında, kavram özetinde ve STATUS’ta bulunmadı. Süreleri uygulamanın ilk adımı yeniden ölçecek. Sonuçlar o zaman pilot kaydına girmeli.

## Sağlam bulunanlar

- Pilot kaydından alınan LCP ve boyut değerleri taslakla aynı.
- Küçük dosya adı ana fotoğraf kalıbına uymuyor, eski temizlik de ona dokunmuyor.
- İki rota da dosyayı açmadan önce oturumu ve kart durumunu sorguluyor.
- Yazma, silme ve belirsiz commit davranışı bugünkü kodla uyumlu.
- `Photo` bileşenini kullanan bütün ekranlar Hedef 3’te var. Yerel dosya önizlemesi etkilenmiyor.
- Zorunlu bölümler tam, başlık sırası ve bağlantılar geçerli. Mermaid şeması çizdirilmedi.
