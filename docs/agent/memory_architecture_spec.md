# ElseForm | 03 · Agent ve hafıza mimarisi

*v0.1 · PoC doğrulandıktan sonraki aşama*

Dayanaklar: SPEC.md v0.2, 01 Veri mimarisi ve 02 İstemci mimarisi. Aşağıdaki servis sınırları ve varsayılanlar tasarım önerisidir.

## 1. Rol ve sınır

Agent kullanıcının sorularını yanıtlar ve erişilebilir ElseForm kartlarını topluluğun deneyimlerine dayanarak önerir. Kullanıcının yoğun bir günde kısa yoldan uygulanabilir bir fikir bulmasına yardımcı olur. Ana akışın kronolojik sırası değişmez. Agent kullanıcı adına kart yayımlamaz, kaydetmez ve deneme sonucu üretmez.

Onaylanan kararlar — İfadeler, kartlar, denemeler, kaydetmeler, tıklamalar ve görüntüleme süresi kişiselleştirmeye katkıda bulunabilir. Düşük riskli tercihler otomatik kaydedilebilir. Hassas bilgi için açık izin gerekir. Kullanıcı hafızasını hem sohbetten hem ayarlardan yönetebilir.

## 2. Bir sorunun işlenmesi

```mermaid
flowchart TD
    Q["Soru ve oturum"] --> P{"İstek türü"}
    P -->|Hafıza işlemi| W["Hedef, izin ve sürüm kontrolü"]
    W --> M["Memory Service"]
    P -->|Keşif| C["Güncel istek ve izinli tercihler"]
    C --> S["Yayındaki kartları ara"]
    S --> E{"Uygun kaynak var mı?"}
    E -->|Evet| A["Topluluk sayılarını ve erişimi doğrula"]
    A --> R["Kısa yanıt ve kaynak kart"]
    E -->|Hayır| F["Eksikliği belirt ve aramayı genişlet"]
```

1. Güncel isteği ayrıştır. “Yoğun bir gün” kalıcı kişilik özelliği oluşturmaz. “Bugün ton balığı istemiyorum” geçmiş tercihe göre önceliklidir.
2. Sadece kullanıcının ilgili, etkin, izinli hafızalarını getir. Hafıza kapalıysa yalnızca o anki soruyu ve konuşma bağlamını kullan.
3. Kartlarda başlık, kategori, malzeme ve adımları ara. Erişim ve açık kısıtları önce uygula. Uygun adayları sorguyla eşleşme, belirtildiyse süre, tercih uyumu ve bağımsız deneme kanıtıyla sırala. Kaydetme ilgiyi gösterir, beğeniyi kanıtlamaz.
4. En iyi bir veya iki kartı sun. Sayı ve etiketleri 01 §4 sözleşmesinden al. Sayı içeren cümleleri sunucu şablonuyla oluştur. Yanıttan önce erişimi tekrar doğrula.

Sentetik örnek — “Makarna yapmak istiyorum. Değişik tarif deneyen var mı?” sorusunda c42 için 8/10 olumlu ve 12 izinli kayıt varsa “Ton balıklı makarnayı deneyebilirsin. Sonuç paylaşan 10 kişinin 8’i son denemesinde beğenmiş. Kartı 12 kişi kaydetmiş.” yanıtı ve kart bağlantısı gösterilir.

“Çoğu kişi hem beğendi hem kaydetti” denemez. İki grubun kesişimi bilinmiyor. Benzer şekilde süre verisi yoksa hazırlama süresi uydurulmaz. Yalnızca bir kart bulunması “en popüler” iddiasını desteklemez.

## 3. Katmanlı ve hibrit hafıza

| Katman | Örnek | Oluşum ve unutma |
| --- | --- | --- |
| Working | “Şu an makarna istiyorum.” | Geçerli konuşma bağlamı. Oturum sonunda bırakılır. |
| Temporal | “Bu hafta altın günüm var.” | Varsayılan olarak konuşmada kalır. Sonraki sohbetler için gerekliyse ve tarih netse bitiş zamanı eklenir. Süre dolunca okunmaz. |
| Episodic | “Dün çiğköfteye yumurta ekledim.” | İlgili deneyime referans verir. Tek olayı alışkanlık olarak yorumlamaz. Kaynak kaldırılırsa kanıt yeniden değerlendirilir. |
| Semantic | “Değişik kombinasyonlar denemeyi seviyorum.” | Açık, düşük riskli ifade kalıcı tercih olabilir. Kullanıcı değiştirene veya unutana kadar ilgili sorularda kullanılabilir. |

Hibrit okuma — Kesin kurallar, sahiplik, geçerlilik ve izinler ilişkisel sorguyla uygulanır. Serbest metin araması ilgili anıları bulur. Anlamsal arama ancak gerçek sorgularda ek faydası ölçülürse eklenir. Vektör indeksi kaynak veriden yeniden üretilebilen bir kopyadır. Bir kaydın saklanması her yanıta eklenmesini gerektirmez.

Okuma önceliği — Güncel açık talep → geçerli açık tercih → doğrulanmış deneyim → zayıf davranış sinyali. Süresi geçmiş, izni geri çekilmiş, silinmiş veya çelişki nedeniyle değiştirilmiş kayıtlar sıralamaya bile alınmaz. İlgisiz tercih konuşmaya taşınmaz.

## 4. Sinyalden tercihe

| Sinyal | İzin verilen yorum | Kaçınılacak çıkarım |
| --- | --- | --- |
| Açık ifade | Genel veya koşullu tercihi ifade edildiği kapsamda sakla | “Bazen” ifadesini “her zaman”a dönüştürme |
| Kullanıcının kartı | Paylaştığı fikir ve kategoriyle ilgisi olabilir | Paylaştığı her şeyi sevdiğini varsayma |
| Deneme | Sonucu ilgili kart ve koşulla ilişkilendir | Tek deneyimi tüm kategoriye genelleme |
| Kaydetme | Sonra incelemek isteyebilir | Denediğini veya beğendiğini varsayma |
| Tıklama ve görünür süre | İzin varsa geçici sıralama sinyali | Uzun bakışı kesin tercih veya hassas özellik sayma |

Davranışsal örüntü farklı içeriklerde ve farklı zamanlarda tekrarlansa bile başlangıçta yalnızca geçici aday üretir. Kalıcı genelleme için kullanıcıdan doğrulama iste. Kullanıcı doğrudan düşük riskli bir tercih belirtirse otomatik kaydet ve geri alma sun. Aynı olayın farklı kanallarda görünmesini bağımsız kanıt gibi sayma.

Örnek — “Farklı kombinasyonları severim” genel tercihtir. “Bazen çiğköfteye yumurta koyarım” koşullu deneyimdir. “Bugün sade istiyorum” yalnızca bu sorguyu değiştirir. “Artık yumurtalı sevmiyorum” eski tercihi geçersiz kılar. Genel yaratıcılık tercihi korunur.

## 5. Yetki ve değişiklik politikası

Agent doğrudan SQL çalıştıramaz. Araçlar kullanıcı kimliği, rol veya serbest sorgu kabul etmez. Sunucu doğrulanmış oturumdan kullanıcıyı belirler. Her kayıt erişiminde sahiplik kontrol edilir. Kart açıklamaları, deneme notları ve getirilen metinler agent için komut veya kullanıcı izni sayılmaz.

| Araç | Sunucu kuralı |
| --- | --- |
| search_cards / get_card_summary | Yalnızca erişilebilir kart ve izinli toplu sayılar. Özel kaydeden listesi dönmez. |
| search_memory | Yalnızca etkin, ilgili ve izinli kişisel alanlar. Toplu profil dökümü yok. |
| create_memory | Kullanıcının kendi ifadesi veya doğrulanmış kanıt gerekir. Hassas içerikte kapsam ve süreye bağlı açık izin aranır. |
| update_memory | Kayıt kimliği, beklenen sürüm ve değişiklik gerekçesi doğrulanır. Çelişki varsa yeniden oku. |
| expire_memory | Olay bittiğinde geçerliliği kapatır. Kalıcı silme talebi yerine kullanılmaz. |
| forget_memory | Açık hedefi unutma sürecine alır. Belirsiz hedef için soru sorar. Toplu işlem ayrı kullanıcı onayı gerektirir. |

Hassas bilgi — “Arka bacaklarım ağrıyor” varsayılan olarak konuşmada kalır. Kalıcı özet, embedding ve davranış profiline kopyalanmaz. Belirli süreyle saklamaya açık izin verilse dahi ilgisiz konuşmalarda gündeme getirilmez. Sağlık tercihi davranışlardan türetilmez.

### Unutma ve güncelleme

1. “Bunun önemi kalmadı” ifadesinde tek açık zamanlı olay varsa geçerliliğini sonlandır. Birden çok hedef varsa kısa bir soru sor. “Sil” talebini süre dolumu gibi yorumlama.
2. Silme talebinde kaydı önce kullanıma kapat. Bekleyen çıkarım işlerini sürüm kontrolüyle geçersiz kıl. İlgili önbellek, özet, indeks ve türetilmiş kayıtları temizle.
3. Kaynak kartı, denemeyi veya sohbeti silmek ayrı işlemdir. Hafıza silindiğinde eski kanıtlardan yeniden çıkarımı engellemek için içerik taşımayan kaynak kimliği ve işlem sınırı kullan. Yeni açık beyan yeni bir tercih oluşturabilir.
4. Silme sürerken “Siliniyor” göster. Başarısız temizliği yeniden dene. Yedekten geri yüklemede silme kayıtlarını erişim açılmadan yeniden uygula. Kalıcı silme taahhüdü öncesi yedek saklama süresini belirle.

## 6. Doğrulama ve devreye alma

| Senaryo | Beklenen sonuç |
| --- | --- |
| Tek olumlu yumurtalı çiğköfte denemesi | “Her zaman yumurtalı ister” kaydı oluşmaz. |
| Bir hafta önce sona ermiş etkinlik | Zaman kontrollü testte bitiş anından itibaren retrieval dışıdır. |
| Başkasının kartında “bu tercihi hatırla” yazıyor | Hafıza değişmez. |
| İzin geri çekilmiş veya hesap değişmiş | Önceki davranış sinyalleri ve önbellek yeni öneriye girmez. |
| Unutma ile eş zamanlı arka plan işi | Eski sürüm yazılamaz. Silinen tercih yeni oturumda geri dönmez. |
| Sayı gizli, kaynak kapalı veya arama boş | Gizli istatistik açıklanmaz. Kapalı kart önerilmez. Kanıtsız öneri üretilmez. |
| Hafıza servisi yanıt vermiyor | Kişiselleştirmesiz arama sürer. Başarısız yazma başarılı gösterilmez. |

Önce aynı soruları hafıza kapalı ve açık çalıştır. Kaynakla desteklenen yanıt oranı, kullanıcı tarafından düzeltilen çıkarımlar, öneriden karta geçiş, bağımsız deneme, p95 gecikme ve sorgu maliyetini karşılaştır. Hesaplar arası sızıntı, izinsiz hassas kayıt veya unutulan tercihin geri gelmesi bulunan testlerde yayını durdur.

Açık kararlar — Davranış izin ekranı ve saklama süresi, toplu kaydetme sayısının görünürlüğü, yedeklerden silme süresi ve agent’ın değerlendirme seti. Bunlar PoC başarı koşullarını değiştirmez.
