# ElseForm | 02 · İstemci mimarisi

**v0.2 · Tasarım önerisi · Dayanak: SPEC.md v0.2 ve 01 Veri mimarisi**  
İstemci, kullanıcının gördüğü durumu ve bekleyen işlemleri yönetir. Erişim, yayın, topluluk hesapları ve hafıza kararları sunucuda uygulanır. Rotalar ve API adları öneridir.

**Onaylanan kararlar · PoC sonrası** — İzinli davranış sinyalleri için 30 günlük pencere, açık değişikliklerde doğrudan güncelleme ve belirsizlikte soru, Hot Path + Background Processing ve kullanıcı isteğiyle öneri açıklaması.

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

## 2. İstemci ve sunucu sözleşmesi

| İşlem | Önerilen istek | Başarı ve hata davranışı |
|---|---|---|
| Akış | GET /cards?category=food&cursor=… | Sabit yayın sırası. Filtre değişince eski isteğin yanıtını yok say. |
| Yayın | POST /cards | pending göster. Reddedilirse gerekçe ve düzeltme yolu sun. |
| Sonuç | POST /cards/{id}/trials | Aynı gönderimin tekrarında aynı request_id. Yeni denemede yeni kimlik. Başarıda detay ve özet yenilenir. |
| Kaydetme | PUT veya DELETE /me/bookmarks/{id} | Anında görsel geri bildirim ver. Hata olursa önceki duruma dön ve listeyi doğrula. |
| Arşiv | POST /cards/{id}/archive | Akış, kayıtlar, detay ve açık öneri kartlarını geçersiz kıl. |
| Soru | POST /threads/{id}/questions | Yanıt metni, kaynak kartlar ve izin verilen istatistikler. Kullanıcı kimliği oturumdan gelir. |
| Açıklama | GET /me/recommendations/{id}/reasons | Yalnızca kullanıcı talep ettiğinde çağır. Yetkisiz veya süresi geçmiş gerekçeyi gösterme. |
| Hafıza | GET /me/memories, PATCH veya DELETE /me/memories/{id} | Sürüm çakışmasında yeniden getir. Silme tüm kopyalarda bitene kadar durumu “Siliniyor” göster. |

Food seçenekleri **Beğendim / Kararsızım / Beğenmedim**, Life Hacks seçenekleri **İşe yaradı / Kısmen işe yaradı / İşe yaramadı**. Her iki grupta sırasıyla positive, mixed, negative gönderilir. Sunucu geçersiz değerleri reddeder.

### Durum yönetimi

- **Yerel** — Açık form, seçilen görsel, yükleme ilerlemesi ve bekleyen istek kimliği. Bağlantı kesilince formu ekranda tut. Yeniden denemede aynı gönderimi kullan.
- **Sunucu** — Akış, denemeler, kayıtlar ve hafıza. Önbelleği hesap ve sorgu bazında ayır. Çıkışta bekleyen istekleri iptal et, özel veriyi temizle. Eski oturumun geç gelen yanıtını gösterme.
- **Gizlilik** — Hafıza, sohbet ve davet bilgilerini kalıcı tarayıcı deposuna veya analitik loglarına yazma. Yetkisiz kartta güvenli bir “İçerik artık erişilebilir değil” mesajı göster.

## 3. Yoğun gün senaryosu · PoC sonrası

**Soru** — “Makarna yapmak istiyorum. Değişik tarif deneyen var mı?”

**Örnek yanıt** — “Ton balıklı makarnayı deneyebilirsin. Bu kartta sonuç paylaşan 10 kişinin 8’i son denemesinde beğendiğini söylemiş. Kartı 12 kişi kaydetmiş.”

Bu örnek 01’deki sentetik c42 verisini kullanır. Kartın altında **Tarifi aç** ve **Kaydet** bulunur. “Sayılar nasıl hesaplandı?” açıklaması son denemeleri ve mevcut kayıtları ayırır. İstatistikler yapılandırılmış sunucu verisinden çizilir. Kaydetme sayısı gizliyse ilgili cümle çıkarılır. Süre belirtilmemişse “hızlı” etiketi üretilmez.

**Neden bunu önerdin?** — Kartta yalnızca açıklamayı açan düğme görünür. Kullanıcı düğmeye basarsa veya sohbette sorarsa aynı açıklama açılır. “Sayılar nasıl hesaplandı?” bağlantısı ayrı kalır. Öneriyi etkileyen en fazla birkaç doğrulanmış neden gösterilir. Kullanıcının sonradan eklediği tercihler geçmiş önerinin nedeni gibi sunulmaz. Geçici referans sona erdiyse “Bu önerinin gerekçesi artık mevcut değil” gösterilir.

- Sonuç yoksa “Bu aramayla eşleşen bir kart bulamadım” ve aramayı genişletme seçeneği sun.
- Agent yanıt veremiyorsa mevcut kart araması veya kategori akışına geç. Kullanıcının sorusunu otomatik yayımlama.
- Kaynak sonradan arşivlenirse bağlantıyı kapat. Eski özeti güncel öneri olarak yeniden kullanma.

## 4. Hafıza kontrolü ve davranış olayları

**Ayarlar → Hafıza** ekranı her kayıtta tercih, kaynak türü, geçerlilik ve “Neden hatırlanıyor?” bilgisini gösterir. “Düzenle”, “Unut” ve kişiselleştirmeyi duraklat ayrı işlemlerdir. Duraklatma mevcut kayıtları silmez. Sohbette yapılan değişiklik ayarlara ve diğer açık sekmelere yansır.

Düşük riskli otomatik kayıtta kısa bir bildirim ve geri alma sunulur. Hassas bilgi kalıcılaştırılmadan önce kapsam ve süre gösterilir. İzin verilmezse kalıcı kayıt yapılmaz. Belirsiz unutma talebinde yalnızca kullanıcıya ait ilgili seçenekler sunulur.

Davranış izni etkinse kart tıklaması ve görünür süre olayları benzersiz olay kimliğiyle gönderilir. Sekme arka plandayken, kart görünmüyorken veya oturum kapanınca süre durur. İzin geri çekilince bekleyen olaylar atılır. PoC’deki CardView bu davranış kanalından ayrıdır.

İzin ekranında “Tıklamalarını ve kartların ekranda görünür kaldığı süreyi, önerilerini kişiselleştirmek için son 30 günle sınırlı olarak kullanırız” açıklaması bulunur. İzin geri alındığında açık kişisel gerekçeler ve önbellek temizlenir. Yeni izin eski sinyalleri canlandırmaz.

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
