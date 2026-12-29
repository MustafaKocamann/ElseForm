# ElseForm — Proje durumu

**29 Aralık 2026 · PR #36 · CI’da kalan yerleşim kayması düzeltildi, yeni push bekleniyor**

Faz 5 kontrolleri ve K9 planı `main` için PR #36’da. İlk [CI koşusunda](https://github.com/MustafaKocamann/ElseForm/actions/runs/52521864555) yalnız akışın K9 testi kaldı: CLS 0,156, sınır 0,1.

- **Neden** · CI makinesinin sistem yazısı DejaVu Sans çok geniş. Yazı dosyası inene kadar “Life Hacks” filtresi ikinci satıra düşüyor, sonra akış 56 px yukarı kayıyordu. Aynı değer Linux’ta bu yazıyla üretildi. Windows’un yazısı dar olduğu için yerel koşular geçmişti.
- **Karar** · Yedek yazı sırasında Arial, sistem yazısının önüne geçti. Genişliği asıl yazıya yakın. Bütçe ve test değişmedi. Arial veya eşdeğeri olmayan, sistem yazısı geniş cihazda kayma sürebilir.
- **Doğrulama** · DejaVu kurulu Linux’ta CLS akışta 0,0016, detayda 0,0028. Chromium 90/90 iki işçiyle, Vitest 210/210. ESLint, Prettier, tip kontrolü ve iki imajda Trivy geçti. GitHub CI yeni commit’te henüz çalışmadı.
- **Yollar** · [tokens.css](../frontend/styles/tokens.css), [DESIGN.md](../DESIGN.md).
- **Etki** · Dokümantasyon ve test ölçütü `Impact Resolved`. Veri, API, ajan ve hafıza, güvenlik ile PoC kapsamı `No Impact`.
- **Sırada** · Kullanıcının push’u, CI ve birleştirme.

**29 Aralık 2026 · K9 · Küçük fotoğraf boyunun uygulaması onaylandı, telefonda not denemesi bekleniyor**

Hedefler, teknik plan, reddedilen seçenekler ve dosya dosya uygulama planı onaylandı. EGM incelemesinin 5–9. aşamaları bitti. Tek Blocker (fotoğraf testlerinin ortak veritabanı) ve öteki bulgular sahibin kararlarıyla plana işlendi. Sahip güncel planı uygulama için onayladı. Uygulama kodu değişmedi, K9 hâlâ başarısız.

- **Karar** · Yüklemede tek küçük dosya üretilir: 800 px, ağırsa 640 px, yine ağırsa kalite 55. 800 px dosya 101,5 KB’ı aşarsa doğrudan kalite 55 kullanılır. 1600 px saklanır, incelemede kullanılır ve detaydan yeni sekmede açılır. Şema değişmez.
- **Ön koşul** · Kod yazılmadan önce sahip, yeni sekmede açılan fotoğraftan dönünce deneme notunun kaldığını gerçek telefonda dener. Not kaybolursa uygulama başlamaz. Deneme, sahibin verisine dokunmamak için yalıtılmış test ortamında yapılır, bu yüzden plandaki 3000 yerine 3105 portu kullanılır. Adımlar masaüstünde mobil görünümle prova edildi ve not kaldı. Bu prova telefonun sekmeyi yeniden yükleyip yüklemediğini göstermez.
- **İlk adım ölçüm** · Eski sürüme göre tek yüklemenin ortanca süresi %20’den, tepe bellek 10 MiB’dan fazla artarsa ya da 4 göndericide kabul edilen yükleme %17’den fazla azalırsa iş durur. 503 sayısı tavana takıldığı ve yavaşlamayı göstermediği için ölçüt olmaktan çıktı. Eski sürümün iki bloğu arasında %5’ten fazla kayma olan seri atılır.
- **Risk** · Bugünkü kodun tepe belleği yükleme altında zaten 258–260 MiB. Bu yüzden mutlak 260 sınırı yerine artışa bakılır.
- **2. aşama koşulu** · 1. aşamadan sonra sahip 800 px, 640 px ve kalite 55 örneklerini telefonda birlikte onaylar. En az dört gerçek telefon fotoğrafı verir, çünkü eldeki altı görsel gerçek fotoğraf değil ve en fazla 1184 px. Önceki karar onayı birleştirmeden önceye koyuyordu.
- **İşletim** · `small` kayıp fotoğrafları ayrı sayar. Sahip pilotun 7. gününde, web açıkken tek satırlık komutla 65 KB’ı aşanların payına bakar, eşik %5.
- **Yollar** · [Tasarım ve plan](../design_draft.md), [kavram özeti](../concepts_brief.md), [bulguların çözümü](reviews/k9/goldfish_review_report.md), [8. aşama](reviews/k9/intermediate_zoom_out_report.md), [9. aşama](reviews/k9/implementation_readiness_report.md).
- **Doğrulama** · İnceleme bulguları kod ve kayıtlarla karşılaştırıldı. Bağlantılar ve tablolar denetlendi. Test çalıştırılmadı.
- **Etki** · Plan belgesi `Impact Resolved`. API, fotoğraf yaşam döngüsü, güvenlik belgeleri ve testler uygulamayla birlikte `Action Required`. Süre, bellek ve telefonda ayrıntı `Not Verified`. Ajan ve hafıza ile PoC kapsamı `No Impact`.
- **Engel** · Bilgisayarda `adb` kurulu değil, telefon henüz bağlanmadı.
- **Sırada** · Telefonda not denemesi. Not kalırsa 1. aşama başlar. Push kullanıcıda.

**29 Aralık 2026 · K9 · Fotoğraf boyu ölçüldü, çözüm planı bekliyor**

High EGM’in kavram aşaması tamamlandı. Kullanıcı kapsamı “önce yükleme sırası, gerekirse tek ek boy” olarak daralttı ve ölçümleri onayladı. Uygulama kodu değişmedi, K9 hâlâ kalıyor.

- **Sonuç** · Sentetik fotoğraflarla uzun kenarı 640 px, kalite 75 olan tek boy (65 KB) K9 testini iki ekranda da geçti. Medyan LCP akışta 2036 ms, detayda 2080 ms. 720 px (77 KB) sınırda, detayda 2632 ms ile kaldı.
- **Sahibin görselleri** · Altı görselde 800 px (29–58 KB) K9 testini geçti, akış 1840 ms, detay 1820 ms. Ayrıntı 640 px’ten net. Öneri 800 px, dosya yaklaşık 65 KB’ı aşarsa 640 px.
- **Yükleme sırası** · 1600 px’te akışı yarıya indiriyor ama bütçeye yetmiyor. Küçük boyla fark yaratmıyor, bu yüzden değişiklik gerekmiyor.
- **Düzeltilen varsayım** · Doğrudan detayda dikey fotoğraf metni kaydırmıyor. Boy genişliğe göre değil uzun kenara göre tanımlanmalı.
- **Yollar** · [Ölçümler](PILOT_READINESS.md#k9-ölçümü), [kavram özeti](../concepts_brief.md).
- **Etki** · Dokümantasyon `Impact Resolved`. API ve fotoğraf yaşam döngüsü `Decision Required`. K9 testinin gerçekçi fotoğraf kullanması `Action Required`, düzeltmeyle birlikte yapılacak çünkü önce eklenirse CI kalır. Telefonla çekilmiş ağır fotoğraf ve HTTP/2 `Not Verified`. Güvenlik, ajan ve hafıza ile PoC kapsamı `No Impact`.
- **Sırada** · Sahibin telefonda ayrıntı onayı, ardından teknik plan, bağımsız inceleme ve onay. Push kullanıcıda.

**28 Aralık 2026 · Faz 5 · Otomatik kontroller bitti, pilot henüz açılamaz**

Yetki, geri yükleme, kapasite, hız ve ekran kontrolleri tamamlandı. Hız ölçütü K9 gerçekçi fotoğraflarla kaldı. Gerçek cihaz kontrolleri, K10 gözlemi ve işletim kararları kullanıcıyı bekliyor. Ayrıntı [pilot hazırlık kaydında](PILOT_READINESS.md).

- **K9 kaldı** · 310 KB’lık fotoğraflarla medyan LCP akışta 8,3 sn, detayda 3,9 sn. Bütçe 2,5 sn. Neden, listede de 1600 piksellik fotoğrafın gönderilmesi. CI’daki 15–26 KB’lık örnekler bütçeye sığdığı için bu hatayı göstermez.
- **Düzeltilen hata** · Erişilemeyen kart ve inceleme ekranlarında birinci düzey başlık yoktu.
- **Yeni testler** · 20 rotanın tamamı her çağıran türüyle, yedekten dönen veritabanı, HTTPS’te Secure çerez, K9 ölçümü ve kalan ekranların yerleşimi ile erişilebilirliği.
- **Geri yükleme** · [README adımları](../README.md#yedekleme-ve-geri-yükleme) ayrı bir projede denendi. İki hesabın 94 yanıtı ve 80 fotoğrafı bayt bayt aynı kaldı.
- **Kapasite** · Saniyede 1–2 yükleme, tepe bellek 260 MB. Kuyruk veya Redis gerekmiyor. Yükleme sınırı dolunca bağlantı bazen 503 yerine kopuyor. Veri kaybı yok. Gövdeyi okumamak onaylı 4B.3 kararı olduğu için değiştirilmedi.
- **Doğrulama** · pytest 223/223 iki parçada, Vitest 210/210, Chromium 90/90. Hook testleri 7/7, CI birim testleri 5/5. Ruff, ty, uv kilidi, ESLint, Prettier, tip kontrolü, derleme, `uv audit`, `npm audit` ve Gitleaks geçti. Trivy iki imajda yüksek veya kritik bulgu vermedi. GitHub CI çalışmadı.
- **Yollar** · [test_permissions.py](../backend/tests/test_permissions.py), [test_migrations.py](../backend/tests/test_migrations.py), [performance.spec.ts](../frontend/e2e/performance.spec.ts), [responsive.spec.ts](../frontend/e2e/responsive.spec.ts), [accessibility.spec.ts](../frontend/e2e/accessibility.spec.ts), [CardDetail.tsx](../frontend/components/cards/CardDetail.tsx).
- **Etki** · Dokümantasyon, testler ve erişilebilirlik `Impact Resolved`. Fotoğraf boyutu için API ve veri yaşam döngüsü, veritabanı yetkisi, hız sınırı ve silme `Decision Required`. Gerçek cihazlar ve K10 `Not Verified`. Ajan ve hafıza ile PoC kapsamı `No Impact`.
- **Sırada** · K9 için küçük boy görsel kararı ve High EGM, elle kontroller, işletim kararları. Push kullanıcıda.

**28 Aralık 2026 · Tasarım taslağı arşivlendi**

4D `main` dalına girdi (PR #35, `d33dd3a`). 4B.3–4D tasarım taslağı kökten [docs/reviews/design_draft.md](reviews/design_draft.md) yoluna taşındı. Uygulama kodu değişmedi.

- **Karar** · Güncel metnin tek kaynağı [PLAN](PLAN.md). Taslağın gövdesi satır satır karşılaştırıldı ve PLAN’da aynen bulundu. Yalnız başlıklar ve 4B.3 durum satırı farklı.
- **Bağlantılar** · Taslağın içindeki ve ona giden bağlantılar yeni yola çevrildi. Satır numaraları aynı kaldığı için eski raporların satır bağlantıları geçerli.
- **Kökte kalanlar** · 4B.3 incelemesinin yedi `*_report.md` dosyası taşınmadı.
- **Doğrulama** · 54 Markdown dosyasında kırık bağlantı veya başlık yok. `git diff --check` temiz.
- **Etki** · Dokümantasyon `Impact Resolved`. Veri modeli, API, ajan ve hafıza, güvenlik, testler ve PoC kapsamı `No Impact`.
- **Sırada** · Faz 5.

**28 Aralık 2026 · Sınır dışı kimlikler artık 404**

Kimlik alan rotaların hepsi PostgreSQL integer sınırının dışındaki kimlikte, olmayan kimlikteki gibi 404 döndürüyor. OpenAPI belgesi bayt bayt aynı kaldı. Veri şeması, yetki ve mevcut testler de değişmedi. Uygulama böyle kimlik üretmediği için önem düşük.

- **Önceki durum** · 2³¹, −2³¹−1 ve 2⁶³ ile gerçek PostgreSQL’e gönderilen istekler. Kart ayrıntısı, deneme geçmişi, kart fotoğrafı, kaydetme ve kaydı kaldırma 500 verdi. Deneme fotoğrafı (kart ya da deneme kimliği), iki deneme rotası, düzeltme, karar, arşiv ve kapatma, `SQLAlchemyError` yakalandığı için 503 verdi. Pilot açılışı zaten 404 veriyordu.
- **Neden** · SQLAlchemy’nin psycopg sürücüsü değeri `::INTEGER` dönüşümüyle gönderiyor. PostgreSQL sığmayan sayıda `NumericValueOutOfRange` hatası veriyor.
- **Karar** · Ortak `RecordId` tipi kimliği sorgudan önce `0 < id < 2³¹` aralığında denetliyor. Doğrulama hatasını yakalayan mevcut işleyici bu hatayı 404’e çeviriyor. Pydantic `AfterValidator` şemayı değiştirmediği için OpenAPI aynı kaldı. Kimlik ve yetki bağımlılıkları önce çalıştığından 401 ve 403 sırası korundu. Pilot servisindeki ayrı denetim kaldırıldı, rota aynı tipi kullanıyor. Gövdesi geçersiz ve kimliği sınır dışı istek 422 yerine 404 alır. Olmayan ama sığan kimlikte 422 sürer.
- **İmleçler** · Beş liste rotası imleçteki sınır dışı kimliği zaten 422 ile reddediyordu. Bu artık testle korunuyor.
- **Testler** · [test_large_ids.py](../backend/tests/test_large_ids.py) 14 rotayı üç değerle, beş imleci ve yetki sırasını sınar. Düzeltmeden önce 39 durum kaldı, pilot ve imleç durumları geçti.
- **Doğrulama** · Tam pytest 215/215, tek parçada. Ruff ve ty geçti. Windows’ta `tmp_path` dizinine erişim reddedildiği için koşular `--basetemp` ile yapıldı.
- **Yollar** · [schemas.py](../backend/app/schemas.py), [main.py](../backend/app/main.py), [routers/](../backend/app/routers/), [services/pilot.py](../backend/app/services/pilot.py).
- **Etki** · API davranışı ve testler `Impact Resolved`. API sözleşmesi, veri modeli, güvenlik, ajan ve hafıza, belgeler ve PoC kapsamı `No Impact`.
- **Sırada** · Kullanıcının push’u ve PR. Ardından `design_draft.md` arşivi ve Faz 5.

**28 Aralık 2026 · 4D · Kod incelemesi ve düzeltmeler**

`reviewer` ajanı dalın tamamını inceledi ve birleştirmeye engel bulmadı. Altı düşük önemde bulgu koda karşı doğrulandı ve düzeltildi. Veri şeması, yetki ve onaylı API sözleşmesi değişmedi.

- **Dışlama** · `start --exclude 1 --exclude 7` yalnız 7’yi dışlıyordu ve test hesabı 1 üye olabiliyordu. Artık yinelenen seçenekler birleşiyor.
- **Kart kimliği** · Açılış rotası tamsayı sınırını aşan kimlikte 500 yerine planda yazan 404’ü döndürüyor. Eski kart, kaydetme, deneme ve inceleme rotaları sonradan düzeltildi, yukarıdaki kayda bak.
- **Belgeler** · Eksik açılış yalnız kart hâlâ yayındaysa tamamlanabilir. README ayrıca nihai raporun bitişten birkaç dakika sonra alınmasını istiyor, çünkü bitişten hemen önce gönderilen deneme o sırada hâlâ kaydediliyor olabilir.
- **Testler** · Kayıtlı açılışın yalnız kendi kartı için 200 verdiği ve Strict Mode’da tek istek gittiği artık sınanıyor. İki test de bilerek yerleştirilen hatayı yakaladı. Dışlama ve kimlik testleri düzeltmeden önce kaldı.
- **Doğrulama** · İlgili backend testleri 71/71, Vitest 210/210, Ruff, ty, ESLint, Prettier ve tip kontrolü geçti. Tam pytest, derleme, Chromium ve Trivy bu düzeltmelerden sonra yinelenmedi, PR’daki CI çalıştıracak.
- **Yollar** · [app/pilot.py](../backend/app/pilot.py), [services/pilot.py](../backend/app/services/pilot.py), [test_pilot.py](../backend/tests/test_pilot.py), [pilot.test.tsx](../frontend/tests/pilot.test.tsx), [README](../README.md#pilot-ölçümü).
- **Etki** · Pilot sayımı, API davranışı, testler ve dokümantasyon `Impact Resolved`. Veri modeli, güvenlik ve gizlilik, ajan ve hafıza, PoC kapsamı `No Impact`.
- **Sırada** · Kullanıcının push’u ve PR. Ardından `design_draft.md` arşivi ve Faz 5.

**28 Aralık 2026 · 4D · 5/5 · Doğrulama ve belgeler**

4D’nin beş adımı da `phase-4d/pilot-metrics` dalında tamamlandı. CI’daki tüm kontroller yerelde geçti. Dal push edilmedi, GitHub’daki CI henüz çalışmadı.

- **Doğrulama** · pytest 163/163, tek parçada, önceki zaman aşımları yinelenmedi. Vitest 209/209, Chromium 84/84, iki işçiyle ve sıfırdan kurulan ortamda. CI birim testleri 5/5, hook testleri 7/7. uv kilidi, Ruff, ty, ESLint, Prettier, tip kontrolü, üretim derlemesi, `uv audit` ve `npm audit` geçti. Trivy iki imajda yüksek veya kritik bulgu vermedi, Gitleaks dalı temiz buldu.
- **Kabul ölçütleri** · Beş hedefin kanıtı [TESTING](TESTING.md#pilot-ölçümleri--4d) içinde testlere bağlandı.
- **README** · [Pilot ölçümü](../README.md#pilot-ölçümü) başlatmayı, raporu, erken katılanlara bildirimi, erişim günlüğünü, yayına almayı ve geri dönüşü anlatıyor. Geçiş, `report`, açık pilotta reddedilen `start` ve günlük komutları izole ortamda denendi. Geri dönüş denenmedi.
- **Düzeltilen bilgi** · İstemci sözleşmesi kalıcı kayıt hatasının metriklerde izlendiğini söylüyordu. Böyle bir izleme yok. Hata sessiz kalır, kaybolan açılışı yalnız ardından deneme geldiyse rapor gösterir.
- **Günlük sınırı** · Konteyner yeniden oluşturulunca erişim günlüğü silinir. Pilot sürerken güncellemeden önce günlükleri kaydet.
- **Yollar** · [README](../README.md), [SECURITY](../SECURITY.md), [SPEC](SPEC.md), [veri](data/architecture_spec.md), [istemci](client/client_architecture_spec.md), [ürün tasarımı](design/PRODUCT_DESIGN_SPEC.md), [tehdit modeli](security/threat-model.md), [fark analizi](security/security-gap-analysis.md), [TESTING](TESTING.md), [PLAN](PLAN.md) Revizyon 15. Kod ve testler değişmedi.
- **Etki** · Dokümantasyon, veri modeli, API, güvenlik ve gizlilik, test ve kabul ölçütleri `Impact Resolved`. Ajan ve hafıza ile PoC kapsamı `No Impact`. Açılış kayıtlarının silinme yöntemi ve tarihi `Decision Required`, Faz 5’te. Davet cümlesinin ekran okuyucuyla okunması `Not Verified`.
- **Sırada** · Dal için kod incelemesi (yapıldı, yukarıdaki kayıtta), kullanıcının push’u ve PR. Ardından `design_draft.md` arşivi ve Faz 5. Gerçek pilotu bu sürüm yayına alınmadan ve Faz 5 bitmeden başlatma.

**28 Aralık 2026 · Boştaki bağlantıda aralıklı 500 hatası düzeltildi**

Yaklaşık 5 saniye bekledikten sonra gönderilen istek artık kaybolmuyor. API boştaki bağlantıyı 5 yerine 65 saniye açık tutuyor. Düzeltme, API imajı yeniden derlenince geçerli olur.

- **Neden** · Next vekilinin kullandığı Node 24 bağlantı havuzu da uvicorn da boştaki bağlantıyı 5 saniyede bırakıyordu. İstek tam o anda giderse bağlantı kapanmış oluyor ve vekil 500 döndürüyordu.
- **Karar** · Sunucu bağlantıyı vekilden belirgin biçimde uzun tutmalı. 65 saniye, yavaşlayan makinede de pay bırakır. Bedeli, boştaki bağlantıların biraz daha uzun açık kalması.
- **Ölçüm** · Web konteynerinden, Node’un varsayılan ayarlarıyla 200 bağlantıda 1600 istek. Kayıp istek önce 8, sonra 0. Vekil üzerinden hata önce 960 istekte 1, sonra 220 istekte 0. Vekil oranı tek başına kanıt için çok seyrek.
- **Regresyon testi** · [test_server.py](../backend/tests/test_server.py) Dockerfile’daki başlatma komutunu çalıştırır ve aynı bağlantıyı 7 saniye boşta tuttuktan sonra yeniden kullanır. Düzeltmeden önce bağlantı kapandığı için kaldı.
- **Doğrulama** · Yeni imajla Chromium 84/84, web günlüğünde vekil hatası yok. pytest 163/163, üç parçada. Ruff, ty ve uv kilidi geçti. Önceki kayıttaki iki pytest zaman aşımı yinelenmedi.
- **Yollar** · [backend/Dockerfile](../backend/Dockerfile), [test_server.py](../backend/tests/test_server.py). Mevcut testler değişmedi.
- **Etki** · API çalışma ayarı ve testler `Impact Resolved`. Veri modeli, API sözleşmesi, ajan ve hafıza, güvenlik, belgeler ve PoC kapsamı `No Impact`.
- **Sırada** · 4D 5. adım, tüm kontroller ve belgeler. Kalıcı veritabanı değişmedi, push yapılmadı.

**28 Aralık 2026 · 4D · 4/5 · Açılış kaydı Chromium’da doğrulandı**

Açılış kaydı artık gerçek tarayıcı, sunucu ve veritabanıyla birlikte sınanıyor. Kayıt isteği başarısız olsa da hiç yanıt almasa da kart okunuyor ve deneme paylaşılıyor. Uygulama kodu değişmedi. Gerçek pilotu 5. adım bitmeden ve bu sürüm yayına alınmadan başlatma.

- **Açılış** · Liste kayıt göndermiyor. İlk açılış bir kez saklanıyor, diyalogda ve tam sayfada yeniden açmak yeni istek üretmiyor. Gizli sekme görünür olana kadar bekliyor.
- **İstek bütçesi** · Pilot üyesinin ana akışı tam 5, iki ek sayfayla 7 veri isteği kullanıyor. Test yalnız sayıyı değil, isteklerin adresini ve sırasını da karşılaştırıyor.
- **Test hesabı** · `python -m tests.seed --pilot-member` yalnız izole ortamda çalışır. Açık pilot yoksa açar, yayımlanmış kartların yazarlarını ve yeni bir konuğu üye yapar. Paralel iki davet tek pilot oluşturdu.
- **Doğrulama** · Chromium 84/84, iki işçiyle, yeni kurulmuş ve ısıtılmış ortamda. Yeni 6 test seed seçeneğinden önce kaldı. İstemciye bilerek yerleştirilen 5 hatanın hepsi yakalandı. Koşu sonundaki `app.pilot report`, açılışı engellenen iki denemeyi eksik görüntüleme olarak listeledi. ESLint, Prettier, tip kontrolü, Ruff ve ty geçti.
- **pytest** · Tam koşuda 160 test geçti, `test_archive.py` içindeki 2 test PostgreSQL bağlantısı zaman aşımına uğradığı için kaldı. O sırada aynı makinede lint ve tip kontrolü de çalışıyordu. Dosya tek başına iki kez 17/17 geçti. 5. adımdaki tam koşuyu başka iş yokken yap.
- **Bulunan hata, sonradan düzeltildi** · Yaklaşık 5 saniye boşta kalan bağlantıda gönderilen istek bazen 500 alıyor. Web günlüğü `Failed to proxy … ECONNRESET` yazıyor, API isteği görmüyor. Olası neden, uvicorn’un varsayılan 5 saniyelik bağlantı süresi. Bir deneme gönderiminde ve bir fotoğrafta görüldü. Form notu koruyor ve tekrar denemeye izin veriyor. Düzeltme yukarıdaki kayıtta.
- **Nedeni bilinmeyen** · `accessibility.spec.ts` içindeki koyu tema klavye testi bir kez kaldı. Kart kapanınca liste sunucudan yeniden okundu ve odak karta dönmedi. 24 tekrarda ve sonraki iki tam koşuda yinelenmedi. Hesap pilot üyesi değildi.
- **Yavaş ortam** · Makinede yaklaşık 0,8 GB boş bellek varken API 9–18 saniye yanıt vermediği anlar oldu. Bir tam koşunun ilk testi de ilk davet üretilirken süreyi aştı. Test süreleri değiştirilmedi. Koşudan önce bir davet üretmek ilk gecikmeyi testlerin dışına aldı.
- **Yollar** · [pilot-views.spec.ts](../frontend/e2e/pilot-views.spec.ts), [network.spec.ts](../frontend/e2e/network.spec.ts), [accounts.ts](../frontend/e2e/accounts.ts), [seed.py](../backend/tests/seed.py). Mevcut testler değişmedi.
- **Etki** · Tarayıcı testleri `Impact Resolved`. README, gizlilik, test ve sözleşme belgeleri 5. adımda, `Action Required`. Veri modeli, API, ajan ve hafıza, güvenlik, PoC kapsamı `No Impact`.
- **Sırada** · 5. adım, tüm kontroller ve belgeler. Kalıcı veritabanı değişmedi, push yapılmadı.

**28 Aralık 2026 · 4D · 3/5 · Açılışlar tarayıcıdan kaydediliyor**

Pilot üyesi başka bir üyenin kartını görünür sekmede açtığında tarayıcı bunu artık sunucuya bildiriyor. Davet ekranı bu kaydı katılmadan önce söylüyor. Gerçek pilotu 4. ve 5. adım bitmeden ve bu sürüm yayına alınmadan başlatma.

- **Gönderim** · `usePilotView`, sunucu `count_view` için `true` döndürdüyse açılış başına tek `PUT` gönderir. Diyalog ve tam sayfa aynı kodu kullanır. Gizli sekmede sekme görünür olana kadar bekler, kart önce kapanırsa göndermez.
- **Hata** · Ağ hatası ve 5xx sonrasında hemen bir kez daha dener, sonra durur. Ekranda mesaj çıkmaz, 404 kartı kaldırmaz. 401 diğer isteklerdeki gibi oturumu bitirir. Eksik kalan kayıt, kart yeniden açılınca tamamlanır.
- **Davet** · “Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek için kaydedilir.” cümlesi kabul düğmesinin üstünde.
- **Doğrulama** · Vitest 209/209, ESLint, Prettier, tip kontrolü ve üretim derlemesi geçti. Yeni 18 testin 16’sı koddan önce kaldı, diğer ikisi istek gönderilmediğini sınıyor. Bilerek yerleştirilen 16 hatanın hepsi yakalandı. Davet ekranı Chromium’da 320 px açık ve 1024 px koyu temada görüntülendi, yatay taşma yok. pytest 162/162, Ruff, ty ve uv kilidi geçti. Sunucu kodu değişmedi.
- **Açık** · Açılış isteği gerçek tarayıcı ve sunucuyla birlikte henüz sınanmadı. Bu, 4. adımın işi. Mevcut Playwright testleri bu adımda çalıştırılmadı.
- **Yollar** · [pilot.ts](../frontend/lib/pilot.ts), [CardDetail.tsx](../frontend/components/cards/CardDetail.tsx), [InviteGate.tsx](../frontend/components/auth/InviteGate.tsx), [pilot.test.tsx](../frontend/tests/pilot.test.tsx). Mevcut testlerin beklentisi değişmedi, `demo.ts` yeni alanı ve yöntemi aldı.
- **Etki** · İstemci ve birim testleri `Impact Resolved`. Tarayıcı testleri 4. adımda, README, gizlilik ve sözleşme belgeleri 5. adımda, `Action Required`. Veri modeli, API, ajan ve hafıza, PoC kapsamı `No Impact`.
- **Sırada** · 4. adım, Chromium’da açılış ve ağ bütçesi testleri. Kalıcı veritabanı değişmedi, push yapılmadı.

**28 Aralık 2026 · 4D · 2/5 · Pilotu başlatma ve rapor komutları**

İşletmen pilotu artık sunucudan başlatabiliyor ve sayımı okuyabiliyor. Tarayıcı açılışları henüz göndermiyor. 3. adım bitmeden gerçek pilot başlatma, yoksa açılışlar kaydolmaz.

- **Başlatma** · `python -m app.pilot start --exclude 1 7` üyeleri, toplamı ve bir kod gösterir, hiçbir şey yazmaz. Aynı komut `--confirm <kod>` ile üyeleri ve başlangıcı birlikte kaydeder. Liste değiştiyse, dışlanan kimlik bilinmiyorsa veya açık pilot varsa reddeder.
- **Yarış** · Açık pilot kontrolü kilitten sonra alınan `clock_timestamp()` ile yapılıyor. Aynı anda verilen iki `start` komutundan yalnız biri pilot açıyor.
- **Rapor** · `python -m app.pilot report` en yeni pilotu SPEC §5’e göre sayar. Üç hedefi, dönüşümü, eksik görüntülemeleri ve durumu (“Ara sonuç”, “Kesinleşmedi”, “Kesin”) yazar. Pilot yoksa hatayla çıkar.
- **Doğrulama** · pytest 162/162 (Linux fotoğraf testi dahil), üç parçada çalıştı. Ruff, Windows ve Linux ty, uv kilidi geçti. Yeni 19 test koddan önce kaldı. Bilerek yerleştirilen 17 hatanın hepsi yakalandı. Komutlar geçici PostgreSQL 17’de kabuktan da çalıştırıldı.
- **Yollar** · [app/pilot.py](../backend/app/pilot.py), [services/pilot.py](../backend/app/services/pilot.py), [test_pilot.py](../backend/tests/test_pilot.py). Önceden var olan testlerin beklentisi değişmedi.
- **Etki** · Pilot sayımı ve testler `Impact Resolved`. İstemci 3. adımda, README ve sözleşme belgeleri 5. adımda, `Action Required`. Veri modeli, API, ajan ve hafıza, PoC kapsamı `No Impact`.
- **Sırada** · 3. adım, açılışı tarayıcıdan kaydetme ve davet ekranındaki cümle. Kalıcı veritabanı değişmedi, push yapılmadı.

**28 Aralık 2026 · 4D · 1/5 · Pilot kayıtları ve açılış rotası**

Sunucu artık pilotu, üyelerini ve her üyenin bir kartı ilk açışını saklayabiliyor. Pilotu başlatan komut ve tarayıcı isteği henüz yok, bu yüzden kullanıcı için görünen bir değişiklik yok.

- **Veri** · `0005` geçişi `pilots`, `pilot_members` ve `card_views` tablolarını ekliyor, mevcut tablolara dokunmuyor. Geri alınmayı reddediyor. Ortak `id` ve `created_at` sütunları modelde `Record` sınıfına taşındı, şema aynı kaldı.
- **Davranış** · Kart detayı `count_view` alanını döndürüyor. `PUT /api/me/pilot/views/{card_id}` yalnız sayılacak açılışı kaydediyor. Tekrar, arşivleme ve kapatma ilk zamanı değiştirmiyor.
- **Süre** · Bitiş SQL’de `interval '336 hours'` ile hesaplanıyor. 14 günlük bir `timedelta` gün olarak gider ve oturumun saat dilimindeki saat değişiminde bir saat kayardı.
- **Doğrulama** · pytest 143/143 (Linux fotoğraf testi dahil), iki parçada çalıştı. Ruff, Windows ve Linux ty, uv kilidi ve geçici PostgreSQL 17’de `alembic check` geçti. Yeni testler koddan önce kaldı. Servis koşullarına bilerek yerleştirilen 13 hatanın hepsi yakalandı.
- **Değişen testler** · `test_migrations.py` içinde yalnız planda yazan iki geri dönüş mesajı.
- **2. adım için** · `start` komutunda açık pilot kontrolü kilitten sonra ve `clock_timestamp()` ile yapılmalı. Servisteki `OPEN` koşulu `now()` kullanır. Bu, işlemin başladığı andır. Kilitte bekleyen ikinci bir `start` bu koşulla yeni açılan pilotu göremez.
- **Bilinen sınır** · Tamsayı sınırını aşan kart kimliği (2147483648 ve üstü) yeni rotada da 500 döndürüyordu, inceleme sonrasında düzeltildi. Kart detayı ve kaydetme rotaları eskiden beri böyleydi, sonradan tüm kimlikli rotalarda düzeltildi. Uygulama böyle bir kimlik üretmiyor.
- **Yollar** · [models.py](../backend/app/models.py), [services/pilot.py](../backend/app/services/pilot.py), [routers/pilot.py](../backend/app/routers/pilot.py), [0005_pilot.py](../backend/migrations/versions/0005_pilot.py), [test_pilot.py](../backend/tests/test_pilot.py).
- **Etki** · Veri modeli, API, yetki ve testler `Impact Resolved`. İstemci, README ve sözleşme belgeleri 3. ve 5. adımda, `Action Required`. Ajan ve hafıza ile PoC kapsamı `No Impact`.
- **Sırada** · 2. adım, `python -m app.pilot start` ve `report`. Kalıcı veritabanı değişmedi, push yapılmadı.

**28 Aralık 2026 · Ajan yapılandırması ve belgeler sadeleşti**

Ajan talimatları kısaldı, onay gerektiren işlemler hook’larla korunuyor, belgelerdeki eski bilgiler koda göre düzeltildi. Uygulama kodu ve gereksinimler değişmedi.

- **Kararlar** · Proje sahibi bu projede superpowers’ı ve kullanılmayan skill’leri kapattı, EGM’yi açtı, onaysız yapılmaması gereken işlemler için hook istedi. Push kuralı aynı kaldı.
- **Hook’lar** · Push, paket yayını ve Git hook’larını atlamak reddediliyor. PR, sürüm, geçmişi yeniden yazma, veri ve toplu dosya silme onay istiyor. `.env` dosyalarına yazılamıyor. Oturum sonunda, commit edilmemiş değişikliği olan tarafta lint ve tip kontrolü çalışıyor. Hook’lar komut metnini okur, bilerek dolanmayı engellemez.
- **Ajanlar** · `reviewer` kod farkını, `ui-check` çalışan ekranları istenince inceliyor.
- **Belgeler** · Uygulanmış kararlar artık öneri olarak anlatılmıyor. PLAN içinde yinelenen komutlar README’ye bağlandı.
- **Doğrulama** · Hook testleri 7/7, uv kilidi, Ruff, ty, ESLint, Prettier, CI birim testleri 5/5 geçti. Belge bağlantılarında yeni kırık yok. Bağımsız inceleme yüksek önemde bulgu vermedi, geçerli bulgular düzeltildi. PR #26’nın [CI koşusu](https://github.com/MustafaKocamann/ElseForm/actions/runs/52280676685) tamamen geçti: hook testleri Linux’ta 7/7, pytest 120/120, Vitest 191/191, Chromium 78/78, Gitleaks temiz.
- **Yollar** · [.claude/](../.claude/settings.json), [AGENTS](../AGENTS.md), [PLAN](PLAN.md), [TECH_STACK](TECH_STACK.md).
- **Etki** · Dokümantasyon ve test kuralları `Impact Resolved`. Veri modeli, API, ajan ve hafıza, ürün güvenliği ve PoC kapsamı `No Impact`.
- **Sonradan onaylananlar** · Davranışı değiştirmeyen düzeltmeler High akışından çıktı. Onaylı planda adı geçen testler değiştirilebilir. claude-mem bu projede kapandı. shadcn/ui ve Motion isteğe bağlı olarak işaretlendi. CI hook testlerini her PR’da çalıştırıyor.
- **Birleşme** · PR #26 `main`’e girdi (`59ae6b9`).
- **Sırada** · 4D 1. adım. 4D bitince `design_draft.md` arşivlenecek.

**28 Aralık 2026 · 4D · Plan onaylandı, uygulama sırada**

4D pilotun başlangıcını, üyelerini ve kartların ilk açılışını kaydedecek, sayımı sunucu komutuyla raporlayacak. Uygulama kodu yazılmadı.

- **Kararlar** · Davet ekranı ilk açılışların kaydedildiğini tek cümleyle söyleyecek. Pilotu yalnız işletmen başlatır ve raporu yalnız o okur. Eksik görüntüleme kaydı tamamlanmaz, raporda listelenir.
- **Sonuçlar** · SPEC §5 gereği üye listesi başlangıçta sabitlenir, sonradan katılan ve üye olmayan yazarın kartı sayılmaz. Pilot, 30’dan belirgin biçimde fazla kişi katıldıktan sonra başlatılmalı.
- **Goldfish** · Üç bağımsız inceleyici engelleyici sorun bulmadı. 29 bulgu 14 düzeltmeye indi ve hepsi plana işlendi. En önemlisi, başlatma onayı artık toplam sayıyı değil üye listesinin kendisini doğruluyor. Ayrıntı [raporda](reviews/4d/goldfish_review_report.md).
- **Bilinen sınır** · Açılış kaydı kaybolan ve deneme de göndermeyen kişi raporda görünmez. Rapor aktif kullanıcı sayısını en az değer olarak sunacak.
- **Doğrulama** · Belge bağlantıları ve iki metnin eşliği kontrol edildi. Uygulama testi çalıştırılmadı.
- **Yollar** · [PLAN](PLAN.md#4d--pilot-ölçümleri) Revizyon 14 ve [taslak](reviews/design_draft.md#4d--pilot-measurement).
- **Etki** · Dokümantasyon `Impact Resolved`. Veri modeli, API, istemci, güvenlik ve testler için uygulama bekliyor, `Action Required`. Ajan ve hafıza ile PoC kapsamı `No Impact`.
- **Onay** · Kullanıcı güncel plana son uygulama onayını verdi.
- **Sırada** · 1. adım (tablolar ve kayıt rotası).

**27 Aralık 2026 · 4C · 7/7 · Doğrulama ve belgeler**

4C’nin kodu ve belgeleri tamamlandı. Ekran okuyucu kontrolü geçti. PR #25’in CI’ı tamamen geçti, Chromium paketi tek koşuda 78/78 oldu. 4C `main`’e birleşti.

- **Bulunan hata** · Düzeltmenin ilk gönderimi kaydolup yanıtı kaybolur, sonraki deneme 403, 413 veya 422 alırsa formdan çıkınca Kartlarım eski “Reddedildi” satırını gösteriyordu. Kod incelemesi buldu, üç testle yeniden üretildi. Belirsizlik işaretini erken silen iki satır kaldırıldı (`85d83c0`). Artık başarısız her gönderimden sonra formdan çıkınca liste bir kez daha okunuyor.
- **Geçen kontroller** · pytest 120/120 (Linux fotoğraf testi dahil), Vitest 191/191, ESLint, Prettier, tsc, Ruff, Windows ve Linux ty, uv kilidi, CI birim testleri 5/5, `npm audit`, iki imajın derlemesi ve boş veritabanında `0004` geçişi. Gitleaks 47 commit’te sızıntı, Trivy iki imajda HIGH veya CRITICAL bulgu görmedi.
- **Chromium** · [CI koşusunda](https://github.com/MustafaKocamann/ElseForm/actions/runs/52146552512) iki işçiyle 1,6 dakikada tek koşuda 78/78 geçti. Yereldeki dört tam koşunun hiçbiri 78/78 olmamıştı. Son kodla sıfırlanmış ortamda 70 test geçti, `responsive.spec.ts` içindeki bir kuyruk senaryosu 30 saniyeyi aştı, ona bağlı 7 yayın senaryosu çalışmadı. Bu 8 senaryo ardından ayrı çalıştırılınca geçti. Böylece 78 senaryonun hepsi son kodla en az bir kez geçti, ama tek koşuda değil.
- **Süre aşımları** · Her koşuda başka testler kaldı. Kodu değişmeyen bir oturum testi 4,4 ile 28,8 saniye arasında oynadı. 7,4 GB belleğin yaklaşık 0,8 GB’ı boştu, sunucu günlüğünde hata yoktu. Aynı testler CI’da sorunsuz geçti. En olası neden yereldeki bellek darlığı, ayrıca ölçülmedi. Süre sınırı değiştirilmedi.
- **Test hızı** · `openInQueue` bekleyen kartları tek tek tarayıcı isteğiyle atlıyordu. Artık sayfa içinde atlıyor. 72 bekleyen kartla ana senaryo 17,5 saniyeden 11 saniyeye indi. Kontroller aynı kaldı. README 8 GB bellekte iki işçi öneriyor.
- **Pillow** · 13.0.0 hâlâ son sürüm ve GHSA-rr9w-vmjp-9cg9 için düzeltme yok. Açık yalnız `ImageMath` bölme ve mod işlemlerinde ve özel hazırlanmış TIFF ile tetikleniyor. ElseForm `ImageMath` kullanmıyor ve yalnız JPEG, PNG ve WebP kabul ediyor. Proje sahibi yalnız bu bulgu için istisnayı onayladı. CI `--ignore-until-fixed` kullanıyor, düzeltme çıkınca denetim yeniden başarısız olur. Kayıt [güvenlik politikasında](../SECURITY.md#i̇stisnalar).
- **Belgeler** · README inceleyen komutlarını, yayına almayı ve geri dönüşü anlatıyor. SPEC, veri, istemci, tasarım, güvenlik ve plan belgeleri bitmiş koda göre eşitlendi. GA-09 kanıtı tamamlandı.
- **Ekran okuyucu** · Kullanıcı kuyruğu, kapalı onay düğmesini, ret gerekçesini iki hesapla, arşiv ve kapatma diyaloglarını denedi, hepsi geçti. Sürümler ve duyulan metin bildirilmedi. Sonuçlar [TESTING](TESTING.md#i̇nceleme-ve-arşiv--4c) içinde.
- **Etki** · Dokümantasyon, istemci, güvenlik ve testler `Impact Resolved`. Veri modeli, API, ajan ve hafıza, PoC kapsamı `No Impact`.
- **Paketler** · Birleşmeden sonra beş Dependabot güncellemesi de (PR #20–#24) `main`’e girdi. Son PR’ın [CI koşusu](https://github.com/MustafaKocamann/ElseForm/actions/runs/52148597421) beşini birlikte sınadı, Vitest 191/191 ve Chromium 78/78 geçti. `jsdom` 31, Node 24.15 veya üstünü istiyor.
- **Sırada** · 4D planı. Kalıcı veritabanı değişmedi.

**27 Aralık 2026 · 4C · 6/7 · İnceleme ekranı, kapatma ve arşiv görünümü**

İnceleyen `/review` ekranında bekleyen kartları onaylıyor, gerekçeyle reddediyor veya atlıyor, kart detayından kartı güvenlik nedeniyle kapatıyor. Arşivlenen kart, erişimi olanlara salt okunur açılıyor. Sırada tam doğrulama ve belgeler (7. adım) var.

- **Onay** · **Onayla**, o gönderimin fotoğrafı yüklenince açılıyor. `next/image` bozuk görselde de yüklendi olayı üretebildiği için görselin gerçek genişliği de denetleniyor.
- **Kuyruk** · Son sayfadan sonra baştan bir kez daha okunuyor. Atlanan kartlar sayılıyor ve yeniden sunuluyor. 409 ve 404 kartı kuyruktan çıkarıyor, 403 kuyruğu temizliyor, sonucu belirsiz kararda gerekçe kalıyor.
- **Arşiv** · Deneme veya kaydetme 404 alınca detay bir kez okunuyor. Kart arşivlenmişse not korunuyor. Sonucu bilinmeyen deneme formu açık kalıyor ve aynı istek yeniden gönderilebiliyor. Arşiv erişimi olmayan kişi arşivden haberdar olmuyor.
- **Bulunan hata** · Erişim kaybından sonra ekran kapanmadan gereksiz bir detay isteği daha gidiyordu. Yeni test yakaladı, `CardDetail.tsx` içinde düzeltildi.
- **Test düzeni** · `moderation.spec.ts` gerçekten kart yayınladığı ve diğer dosyalar akış sırasına dayandığı için Playwright’ta onlardan sonra çalışıyor. Diğer testlerden biri kalırsa bu dosya atlanır. Tek başına çalıştırmak için `npx playwright test --no-deps moderation` kullan. `tests/seed.py` bir çalıştırmada birden çok davet üretebiliyor, çünkü her çağrı 3–4 saniye sürüyordu.
- **Yollar** · Yeni `app/review/page.tsx`, `components/reviews/ReviewQueue.tsx`, `ReasonForm.tsx`, `lib/navigation.ts`, `review-queue.test.tsx` ve `moderation.spec.ts`. `CardDetail.tsx`, `CardDetailDialog.tsx`, `CardPreview.tsx`, `BookmarkButton.tsx`, `TrialForm.tsx`, `TrialList.tsx`, `Dialog.tsx`, `lib/queries.ts`, sayfalar ve ilgili testler. Sunucunun uygulama kodu değişmedi.
- **Doğrulama** · Vitest 188/188. Chromium paketinin tamamı sıfırlanmış izole ortamda, 3 işçiyle tek koşuda 78/78 geçti, süre sınırı değişmedi. ESLint, Prettier, tsc, Ruff ve web imajının derlemesi geçti. Kart detayı testleri önce başarısız görüldü. Kuyruk testleri ilk koşuda bileşen olmadığı için açılmadı. Bu yüzden iki dosyanın testleri koda bilerek yerleştirilen 22 hatayla sınandı. İlk denemede yakalanmayan ikisi için test eklendi, sonunda hepsi yakalandı.
- **Açık** · pytest yeniden çalıştırılmadı. Fark bağımsız bir inceleyiciye verilmedi. Ekran okuyucu kontrolü, imaj ve bağımlılık taramaları, README ve sözleşme belgeleri 7. adımda. Kalıcı veritabanı değişmedi, push yapılmadı. Pillow birleştirme engeli sürüyor.

**27 Aralık 2026 · 4C · 5/7 · Kartlarım ekranı**

Yazar Kartlarım’da dört durumu ve ret gerekçesini görüyor, reddedilen kartı yerinde düzeltip gönderiyor, yayındaki kartını arşivliyor. Sırada İnceleme ekranı (6. adım) var.

- **Düzeltme** · Form reddedilen satırdan doluyor. Yeni dosya seçilmezse kayıtlı fotoğraf kalıyor, seçilen dosya kaldırılırsa kayıtlı beyan ve açıklama geri geliyor. Değişiklik varken çıkış veya başka satır açma onay istiyor. 409 ve 404 sonrası form ekranda kalıyor ama gönderilemiyor.
- **Liste** · Sonucu bilinmeyen bir gönderimden sonra formdan çıkınca liste yeniden okunuyor. Plan bunu yalnız 409 ve 404 için istiyordu, yanıtı kaybolan gönderimde de eski durum kalmasın diye genişletildi.
- **Plandan sapma** · Düzeltme için ayrı istek kopyası tutulmuyor. Gönderim numarası isteği tanıdığından aynı alanlar aynı isteği üretiyor. Test iki isteğin eşit olduğunu doğruluyor.
- **Arşiv işareti** · `lib/queries.ts` arşivlenen kartı Keşfet ve Kaydedilenler’den çıkarıyor, geç yanıtlar geri getiremiyor. Detay ekranı bu işareti 6. adımda kullanacak.
- **Bulunan hata** · Hatalı alana odak bir sonraki kareye bırakılıyordu. Alanlar o ana dek açılmazsa odak kayboluyordu. Paylaş formunda da vardı. Yarış testle yeniden üretildi, iki formda da düzeltildi.
- **Yollar** · Yeni `CardFields.tsx`, `CorrectionForm.tsx` ve `correction-form.test.tsx`. `MyCards.tsx`, `CardForm.tsx`, `PhotoInput.tsx`, `lib/queries.ts`, `card-schema.ts`, `photo-schema.ts`, `trial-schema.ts`, `types.ts` ve ilgili testler. Sunucu kodu değişmedi.
- **Doğrulama** · Yeni davranış testleri önce başarısız görüldü. Son tam koşuda Vitest 145/145, ESLint, Prettier ve tsc geçti. Koda bilerek yerleştirilen 14 hatanın hepsini testler yakaladı. Gerçek ret, düzeltme, onay ve arşiv akışı geçici bir Chromium testiyle iki temada, 320 ve 1280 px’te denendi. Kalıcı senaryo 6. adımda.
- **Chromium** · Form ve fotoğraf alanını kullanan 39 mevcut senaryonun hepsi son kodla geçti, ama tek koşuda değil. Son toplu koşuda 37’si geçti, 2’si 30 saniyeyi aştı ve tek işçiyle yinelenince geçti. O sırada 7,4 GB belleğin 0,1 GB’ı boştu. Tam koşu 7. adımda.
- **Test ortamı** · Vitest küçük harfli `c:\` yolundan başlatılınca hiçbir testi toplayamıyor, `C:\` ile çalışıyor. 1. adımdaki açıklanamayan ilk koşunun nedeni büyük olasılıkla bu.
- **Açık** · Fark bağımsız bir inceleyiciye verilmedi, ekran okuyucu kontrolü 7. adımda. Bu ara sürüm 6. adımdan önce yayınlanmamalı. Kalıcı veritabanı değişmedi, push yapılmadı. Pillow birleştirme engeli sürüyor.

**27 Aralık 2026 · 4C · 4/7 · Yeniden gönderim ve ortak testler**

`POST /api/cards/{id}/resubmit` ile yazar reddedilen kartını düzeltip yeniden incelemeye gönderebiliyor. 4C’nin sunucu tarafı tamamlandı, ekranlar 5. ve 6. adımda gelecek.

- **Fotoğraf** · Yeni dosya seçilmezse kayıtlı fotoğraf kalıyor, beyan ve açıklama yine düzeltilebiliyor. Yeni dosya gelirse eskisi bakım komutuna kadar depoda duruyor.
- **Tekrar istekleri** · Gönderim numarası bir artıyor ve tekrarı tanımaya yetiyor. Aynı içerik kartın güncel durumunu, varsa yeni ret gerekçesini döndürüyor. Farklı içerik 409, kapatılmış kart 404 alıyor.
- **Ortak testler** · Yeniden gönderim sonrası eski numaraya onay, tekrarlanan karar, kuyruktaki önceki gerekçe, arşiv ile deneme yarışının iki sırası ve arşiv sonrası deneme tekrarı sınandı. Kapatma rotasından sonra beş kişi rolü de daha önce açılan dört adreste 404 alıyor.
- **Yollar** · `services/cards.py`, `routers/cards.py`, `routers/card_form.py`, `main.py`, yeni `test_resubmission.py`, `photo_cases.py`, `test_reviews.py`, `test_archive.py` ve `test_validation_responses.py`.
- **Doğrulama** · Yeni rota testleri önce başarısız görüldü. pytest 120/120 geçti, Linux testi içinde 21 fotoğraf senaryosu var. İlk Linux koşusunda yeni senaryolardan biri testin hata üretme yöntemi yüzünden kaldı, test düzeltildi, uygulama kodu değişmedi. Ruff, Windows ve Linux ty geçti. Frontend değişmediği için Vitest tekrarlanmadı. Fark bağımsız bir inceleyiciye verilmedi.
- **Ajan kuralları** · Kullanıcı onayıyla `CLAUDE.md` depoya eklendi. Kişisel devir düzeni `AGENTS.md` dışına alındı, yerine bu dosyayı okuma kuralı geldi (`2196c34`).
- **Açık** · Bu ara sürüm 6. adımdan önce yayınlanmamalı. Kalıcı veritabanı değişmedi, push yapılmadı. Pillow birleştirme engeli sürüyor. Sırada Kartlarım ekranı (5. adım) var.

**27 Aralık 2026 · 4C · 3/7 · Karar, arşiv ve kapatma**

İnceleme kuyruğu, karar, arşiv ve güvenlik kapatması için [dört sunucu rotası](PLAN.md#routes) açıldı. Ekranları 5. ve 6. adımda gelecek.

- **Karar** · Yalnız inceleyen, başkasının bekleyen kartına ve gördüğü gönderim numarasına karar verebiliyor. Karar kaydı, kart durumu ve yayın zamanı aynı işlemde yazılıyor. Aynı inceleyen aynı kararı tekrar gönderirse kayıtlı sonuç dönüyor, eski numara 409 alıyor.
- **Arşiv ve kapatma** · Yazar yayındaki kartını arşivliyor. İnceleyen yayındaki veya arşivlenmiş kartı gerekçeyle kapatıyor, kendi kartı dahil. Tekrarlar ilk sonucu değiştirmiyor. Kapatılmış kartta karar ve arşiv 404 dönüyor.
- **Eşzamanlılık** · Onay ile ret, arşiv ile kaydetme ve kapatma ile arşiv iki veritabanı bağlantısıyla her iki sırada sınandı. Üç paralel kaydetme tek ilişki bırakıyor. Bu, [GA-09](security/security-gap-analysis.md#ga-09--data-integrity) için eksik olan kaydetme kanıtı. Arşiv ile deneme yarışı 4. adımdan sonraki ortak testlerde.
- **Yollar** · Yeni `services/reviews.py`, `routers/reviews.py`, `test_reviews.py` ve `test_archive.py`. `main.py` doğrulama alanları, `tests/seed.py` sıralı yarış yardımcısı ve `test_validation_responses.py`.
- **Doğrulama** · Yeni rota testleri önce başarısız görüldü. pytest 105/105 (Linux fotoğraf testi dahil), Ruff, Windows ve Linux ty geçti. Frontend değişmediği için Vitest tekrarlanmadı. Fark bağımsız bir inceleyiciye verilmedi.
- **Açık** · Bu ara sürüm 6. adımdan önce yayınlanmamalı. Kalıcı veritabanı değişmedi, push yapılmadı. Pillow birleştirme engeli sürüyor. Sırada düzeltilen kartın yeniden gönderimi (4. adım) ve ortak testler var.

**27 Aralık 2026 · 4C · 2/7 · Okuma kuralları**

[Erişim tablosu](PLAN.md#who-can-read-what) sunucuda uygulanıyor. Yeni rota veya ekran açılmadı.

- **Arşiv** · Kartın yazarı, kartı daha önce deneyenler ve inceleyenler arşivlenmiş kartı, denemelerini ve fotoğraflarını okuyabiliyor. Diğer kişiler 404 alıyor. Yalnız kaydetmiş olmak erişim vermiyor. Kapatılmış kart herkese 404 dönüyor.
- **Kartlarım** · Reddedilen ve arşivlenen kartlar da listeleniyor. Reddedilen kartta o gönderimin gerekçesi var. Gerekçe aynı sorguda okunuyor.
- **Tekrar istekleri** · Arşivden önce kaydedilen deneme yeniden gönderilirse kayıtlı sonuç dönüyor. Başka her durumda arşivlenmiş kart yok gibi davranıyor. Kart oluşturma tekrarı reddedilen ve arşivlenen kartı güncel durumuyla döndürüyor.
- **Yollar** · `services/cards.py`, `services/trials.py`, `routers/cards.py`, `routers/trials.py` ve testleri. `services/bookmarks.py` içinde yalnız yardımcı işlevin adı değişti. [Planda listelenen](PLAN.md#existing-tests-that-must-change) üç eski test beklentisi güncellendi.
- **Doğrulama** · Davranışı değişen testler önce başarısız görüldü. pytest 77/77 (Linux fotoğraf testi dahil), Ruff, Windows ve Linux ty geçti. Frontend değişmediği için Vitest tekrarlanmadı. Fark bağımsız bir inceleyiciye verilmedi.
- **Açık** · Bu ara sürüm 6. adımdan önce yayınlanmamalı. Kalıcı veritabanı değişmedi, push yapılmadı. Pillow birleştirme engeli sürüyor. Sırada karar, arşiv ve kapatma rotaları (3. adım) var.

**27 Aralık 2026 · 4C · 1/7 · Veri modeli, roller ve sözleşme**

Kullanıcı [4C planına](PLAN.md#4c--human-review-publication-and-archive) son uygulama onayını verdi. Birinci adım `phase-4b2/card-creation` dalında tamamlandı. Yeni rota veya ekran açılmadı.

- **Veri** · [`0004`](../backend/migrations/versions/0004_reviews.py) `reviews` tablosunu, gönderim numarasını, `closed` durumunu ve rol kısıtını ekliyor. Eski kartlar 1. gönderim sayılıyor ve onlara karar kaydı uydurulmuyor. Tanınmayan bir rol varsa geçiş hiçbir şeyi değiştirmeden duruyor. Geri alma reddediliyor.
- **Roller** · İşletmen `python -m app.reviewers` ile `list`, `grant <id>` veya `revoke <id>` çalıştırıyor. Rol her istekte veritabanından okunuyor, değişiklik sonraki istekte geçerli oluyor. Kullanıcı adları listede kaçışlı yazılıyor, böylece satır sonu içeren bir ad sahte satır üretemiyor.
- **Sözleşme** · `schemas.py`, `types.ts` ve `api.ts` inceleme, yeniden gönderim, arşiv ve kapatma tiplerini paylaşıyor. İstemci çağrıları hazır, sunucu rotaları 3. ve 4. adımda gelecek. Fotoğrafsız yeniden gönderim için `photo` alanının atlanması 5. adımdan buraya alındı, çünkü çağrının tipi bunu gerektiriyor.
- **Doğrulama** · Yeni testler önce başarısız görüldü. pytest 69/69 (Linux fotoğraf testi dahil), Vitest 113/113, ESLint, Prettier, tsc, Ruff, Windows ve Linux ty, uv kilidi ve Alembic denetimi geçti. Vitest’in ilk koşusunda hiçbir test başlamadı, aynı kodla ikinci koşu geçti. Chromium ve imaj taraması plana göre sonraki adımlarda. Fark bağımsız bir inceleyiciye verilmedi.
- **Açık** · Bu ara sürüm 6. adımdan önce yayınlanmamalı. Kalıcı veritabanı değişmedi, push yapılmadı. Pillow birleştirme engeli sürüyor. Sırada okuma kuralları (2. adım) var.

**27 Aralık 2026 · 4C Resolve tamamlandı**

Kullanıcı R1–R15 düzeltmelerini ve P1–P3 sadeleştirmelerini onayladı. Hepsi [plana](PLAN.md#4c--human-review-publication-and-archive) (Revizyon 13) ve [taslağa](reviews/design_draft.md#4c--human-review-publication-and-archive) işlendi. Uygulama kodu değişmedi.

- **Sadeleştirme** · Yeniden gönderimi ayrı UUID yerine gönderim numarası tanır, `resubmit_id` kalktı. Birinci adımdan sonra iş üç paralel kolda yürüyebilir. Tarayıcı senaryoları tek dosyada, tam testler son adımda bir kez çalışır.
- **Ek karar** · Yanıtı kaybolan bir denemenin kartı arşivlenirse form, sunucu yanıt verene kadar ekranda kalır. İlk raporda bu durum eksikti.
- **Son kontrol** · Yeni bir bağımsız inceleme düzeltilmiş planda Blocker bulmadı. 3 Major ve 4 Nit [raporda](reviews/4c/goldfish_review_report.md#final-check) kayıtlı, kodda doğrulandı ve plana işlendi. Bu son düzeltmelerden sonra yeni inceleme yapılmadı.
- **Doğrulama** · İki metnin eşliği ve bağlantılar geçti. Uygulama testi çalıştırılmadı.
- **Açık** · Son insan onayı aynı gün verildi, sonuç yukarıdaki kayıtta. Pillow birleştirme engeli sürüyor.

**27 Aralık 2026 · 4C Goldfish incelemesi · Düzeltmeler onaylandı**

`0b89571` planını beş bağımsız ve salt okunur inceleme aynı anda değerlendirdi. [Rapor](reviews/4c/goldfish_review_report.md) tekrarlar dahil 36 Major ve 20 Nit içeriyor. Blocker yok. Bulgular 15 plan düzeltmesine indi. Plan ve uygulama kodu değişmedi.

- **Yöntem** · Kullanıcının hızlandırma isteğiyle EGM’nin sıralı beş aşaması tek paralel tura indi, ajan sayısı ondan beşe düştü. Ara genel bakış Resolve sonrasında düzeltilmiş planda yapılacak.
- **Süre** · İncelemeler 243 saniyede bitti, art arda 1.028 saniye sürerdi. Kontrol ve raporla toplam yaklaşık 6 dakika, 4B.4 ile aynı.
- **Öne çıkanlar** · Değişen fotoğraf aynı adreste kalıyor ve inceleyen eskisini görebilir. Kapatılmış kart gecikmiş bir tekrar isteğiyle yazara dönebilir. Kaydetme sırasında gelen 404, arşive erişimi süren kişinin ekranını kapatıyor.
- **Doğrulama** · Ana bulgular kodla karşılaştırıldı. Uygulama testi çalıştırılmadı. Chromium’un aynı adresteki eski görseli yeniden kullanması doğrulanmadı.
- **Açık** · R1–R15 ve P1–P3 aynı gün onaylandı, sonuç yukarıdaki kayıtta. Pillow birleştirme engeli sürüyor.

**27 Aralık 2026 · 4C High EGM planı · Tasarım onaylandı**

Kullanıcı [4C planının](PLAN.md#4c--human-review-publication-and-archive) hedeflerini, teknik planını, alternatiflerini ve yedi uygulama adımını onayladı. Metin [taslakta](reviews/design_draft.md#4c--human-review-publication-and-archive) da var. Uygulama kodu değişmedi.

- **Kararlar** · Arşivi yazar ve önceki deneyenler okur. İnceleyen riskli kartı uygulamadan, gerekçeyle ve geri dönüşsüz kapatır. Yeniden gönderim aynı kartın üzerine yazar ve numara alır. Yeni dosya seçilmezse fotoğraf kalır. Kayıtlar pilot sonuna kadar saklanır, silme yöntemi Faz 5’te belirlenir.
- **Tasarımın kapattığı riskler** · İnceleyenin görmediği yeni içeriği onaylaması ve arşiv sonrası kaydedilmiş denemenin paylaşılmamış görünmesi. Migration numaraları 4C için `0004`, 4D için `0005` olarak düzeltildi.
- **Test etkisi** · Onaylı hedefler [dört mevcut test beklentisini](PLAN.md#existing-tests-that-must-change) değiştiriyor. Yalnız bu satırlar güncellenecek.
- **Doğrulama** · İki belgede bağlantılar, dosya yolları ve metin eşliği kontrol edildi. Durum kısıtının adı geçici PostgreSQL 17’de doğrulandı. Uygulama testleri çalıştırılmadı.
- **Açık** · Pilotta en az iki inceleyen gerekir. SPEC, veri, istemci ve güvenlik belgelerindeki açık karar notları uygulamanın son adımında eşitlenecek. Pillow birleştirme engeli sürüyor. Sırada Goldfish, Resolve ve son insan onayı var.

**27 Aralık 2026 · 4B.4 · 5/5 · Yerel uygulama tamamlandı**

[4B.4 planının](PLAN.md#4b4--forms-and-my-cards) beş adımı `phase-4b2/card-creation` dalında uygulandı. README, SECURITY, PLAN, taslak, istemci ve [test belgesi](TESTING.md#formlar-ve-kartlarım--4b4) koda göre eşitlendi. Bu dosyadaki 1/5–4/5 kayıtlarının bozulan Türkçe karakterleri onarıldı.

- **İnceleme** · Bağımsız inceleme Blocker veya hesaplar arası sızıntı bulmadı. 3 Major ve 3 Nit giderildi, ikinci incelemede kapandı. Her davranış hatası önce başarısız testle üretildi.
- **Backend düzeltmesi · `8b51065`** · Tarayıcı multipart metindeki satır sonunu CRLF yapıyor, API bunu iki karakter sayıp sınırdaki çok satırlı metni 422 ile reddediyordu. `card_form.py` artık doğrulamadan önce LF’ye çeviriyor. Plan backend değişikliği öngörmüyordu. Şema, sınır ve rota değişmedi.
- **Form düzeltmeleri · `624eb62`, `a777abb`** · Deneme formu düzenleme sırasında odağı ilk hataya taşımıyor. Fotoğraflı denemede belirsiz sonuç çıkış uyarısında yazıyor. Kart onayı odağı koruyor ve inceleme sürecini açıklıyor. `/cards/new` yeniden deneme bağlantısındaki lint hatası giderildi.
- **Test ortamı · `635bfa3`** · Yalnız `compose.e2e.yaml` içinde Python önbelleği açıldı. Davet üretimi 6–8 saniyeden ortanca 2,5 saniyeye indi. Süre sınırları ve üretim imajı değişmedi.
- **Doğrulama** · Vitest 107/107, pytest 46/46, CI testleri 5/5, ESLint, Prettier, tsc, Ruff, Windows ve Linux ty, uv kilidi, imaj derlemeleri ve Alembic geçti. npm audit ve Gitleaks temiz. Trivy iki imajda HIGH veya CRITICAL bulmadı.
- **Chromium** · İlk tam koşu 65/65. Düzeltmelerden sonra iki koşu 64/65 ve 62/65 kaldı. Kalan testler farklıydı ve hepsi 30 saniyeyi aştı. API günlüğünde davet üretimi sırasında 72–96 saniyelik duraklamalar görüldü. Bunlar aynı anda süren Trivy işlemleriyle çakışıyor. Başka iş yokken aynı sınırlarla son tam koşu **65/65, 2,4 dakikada** geçti.
- **Açık** · Birleştirme engeli sürüyor. `uv audit --locked` Pillow 13.0.0 için `GHSA-rr9w-vmjp-9cg9` bildiriyor, yamalı sürüm yok. [Ekran okuyucu kontrolleri](TESTING.md#formlar-ve-kartlarım--4b4) NVDA ve Chrome ile kullanıcı tarafından yapıldı, üçü de geçti. Kalıcı veritabanı değişmedi, push yapılmadı. Sırada [4C](PLAN.md#4c--i̇nsan-incelemesi-yayın-ve-arşiv) için ayrı High EGM planı var.

**23 Aralık 2026 · 4B.4 · 4/5**

/cards/new ve /mine açıldı. CardForm, card-schema, MyCards, gezinme ve DESIGN.md oturuma bağlı kurtarmayı ve bekleyen kartı destekliyor. İnceleme sonrası ilk okumaya dek alanlar kapalı, boş formda kayıp uyarısı yok. 15 hedefli test, tip ve biçim kontrolü geçti. Chromium’da 9 kart senaryosu ve 19 erişilebilirlik ve düzen testi geçti. Sırada toplu doğrulama ve belgeler var. Pillow engeli sürüyor.

**23 Aralık 2026 · 4B.4 · 3/5**

PhotoInput, photo-schema, TrialForm, TrialList ve kart görselleri erişilebilir fotoğraf ve aynı istekle tekrar denemeyi destekliyor. compose.e2e.yaml yalnız örnekleri salt okunur bağlayarak test yüklemelerine izin veriyor. Bağımsız inceleme sonrası çıkış ve görsel hata durumu düzeltildi. 31 test, hedefli lint, tip kontrolü ve iki taşıma için Chromium tekrar senaryoları geçti. Sırada Paylaş ve Kartlarım var. Pillow engeli sürüyor.

**23 Aralık 2026 · 4B.4 · 2/5**

frontend/lib/card-draft.ts, session.ts, query-client.ts, Providers ve InviteGate oturuma bağlı metin saklama, geçmiş dönüşü ve temizleme denetimi sağlıyor. Bağımsız incelemede bulunan geç davet yanıtı ve doğrulama sorunları giderildi. 28 test, kapsam lint ve biçim geçti. Chromium toplu koşuda. Sırada fotoğraflı deneme var.

**23 Aralık 2026 · 4B.4 · 1/5**

Kullanıcı güncel planı onayladı. frontend/lib/api.ts, types.ts ve queries.ts özel kartları ve fotoğraf alanlarını ayırıyor. TrialForm metin tipleri ve test örnekleri uyarlandı. 40 test, bağımsız inceleme sonrası lint düzeltmesi, 11 API testi ve index TypeScript denetimi geçti. Sırada oturum ve taslak var. Pillow denetimi son aşamada tekrarlanacak.

**23 Aralık 2026 · 4B.4 Resolve tamamlandı**

Onaylanan 25 düzeltme [plana](PLAN.md#4b4--forms-and-my-cards) ve [taslağa](reviews/design_draft.md#4b4--forms-and-my-cards) işlendi. [Resolve raporunda](reviews/4b4/goldfish_review_report.md) iki itiraz mevcut GET oturum kontrolüyle gerekçelendirildi. Bağımsız kontrolden sonra silme hatası uyarısı ve 4C bağlantısı düzeltildi. Belge eşliği, kapsam, Markdown yapısı ve 19’ar bağlantı doğrulandı. Uygulama değişmedi. Son insan onayından sonra ilk adım istemci API tipleri ve testleri. DESIGN.md fotoğraf kuralı dördüncü adımda güncellenecek. Mevcut Pillow engeli sürüyor.

**22 Aralık 2026 · 4B.4 Goldfish ve Elephant değerlendirmesi**

`a5f2ed8` üzerinde beş aşamada on bağımsız inceleme tamamlandı. [Birleşik raporda](reviews/4b4/consolidated_review_report.md) tekrarlar dahil 17 Major ve 10 Nit var. Blocker yok. [Resolve](reviews/4b4/goldfish_review_report.md) 25 düzeltme öneriyor. İki bulguda mevcut GET oturum denetimi doğrulandı. Rapor eşlemesi ve bağlantılar kontrol edildi. Sırada düzeltme onayı, güncel planın doğrulanması ve son insan onayı var. Uygulama değişmedi. Pillow birleştirme engeli sürüyor.

**22 Aralık 2026 · 4B.4 inceleme kapsamı**

Onaylanan [4B.4 planı](PLAN.md#4b4--forms-and-my-cards) önceki fazların yanına eklendi. Tasarım 552–651, uygulama 652–671 satırlarında. Hedef ve 19 yerel kaynak okunabildi. Sırada beş aşamalı Goldfish, Resolve ve son onay var. Uygulama değişmedi. Pillow engeli sürüyor.

**22 Aralık 2026 · 4B.4 ayrıntılı plan**

Kullanıcı [uygulama planını](reviews/design_draft.md#4b4-detailed-implementation) onayladı. 45 yol kontrol edildi. Bağımsız belge incelemesi sonrası oturumsuz detay ve sunucu yönlendirmesinde taslak temizliği netleştirildi. Kod değişmedi. Pillow engeli sürüyor. Sırada belge konumu, Goldfish, Resolve ve son onay var.

**22 Aralık 2026 · 4B.4 teknik plan onayı**

Kullanıcı teknik planı ve [alternatifleri](reviews/design_draft.md#4b4-alternatives-considered) onayladı. Taslak kurtarma sınırları ve iki gönderim yolu bağımsız belge kontrolünde istemci sözleşmesiyle uyumlu bulundu. Uygulama değişmedi. Pillow engeli sürüyor. Sırada ayrıntılı uygulama planı, Goldfish, Resolve ve son insan onayı var.

**22 Aralık 2026 · 4B.4 teknik plan taslağı**

Kullanıcı hedefleri onayladı. Depolama kapalıyken tam sayfa geçişini korumayı, ayrılmadan önce uyarı ve iptal sunmayı seçti. [Teknik plan](reviews/design_draft.md#4b4-technical-plan) mevcut API ile form, fotoğraf ve oturum akışlarını açıklıyor. Bağlantılar ve sözleşmeler kontrol edildi. Uygulama değişmedi. Pillow birleştirme engeli sürüyor. Sırada teknik plan onayı ve alternatifler var.

**22 Aralık 2026 · 4B.4 kapsamı**

Kullanıcı [4B.4 kapsamını](PLAN.md#L255) onayladı. [Formlar ve Kartlarım taslağı](reviews/design_draft.md#4b4--forms-and-my-cards) K4–K5 için hata sonrası metin koruma, fotoğraf erişilebilirliği ve hesap değişiminde gizlilik hedeflerini tanımlıyor. Sırada hedeflerin onayı ve teknik plan var. Uygulama başlamadı. Mevcut oturum, API ve deneme formu testleri 11/11 geçti. `uv audit --locked` Pillow engelini yeniden doğruladı.

**22 Aralık 2026 · 4B.3 deneme fotoğrafı API’si**

`phase-4b2/card-creation` dalında geçiş `a0862f4`, form `d2d925c`, API `b4188a9`, Linux testleri `a764259`. [Teknik plan](PLAN.md#4b3--deneme-fotoğrafı--teknik-plan), README, SECURITY, istemci, veri, GA-01 ve test belgeleri eşitlendi. İki gönderim yolu aynı istek kimliğini kullanıyor. Tarayıcı fotoğrafsız JSON göndermeye devam ediyor. Kalıcı veritabanı değişmedi.

- Backend 45/45, Vitest 50/50, CI birim testleri 5/5. Chromium ilk iki koşuda süre aşımıyla 45/47 ve 46/47 kaldı. Etkilenen üç test birlikte geçti. Aynı süre sınırlarıyla son tam koşu 47/47 geçti. Kilit, kurulum, lint, biçim, tip, derleme, Compose, Alembic ve npm audit geçti. Trivy iki imajda HIGH veya CRITICAL bildirmedi.
- Birleştirme engeli sürüyor. `uv audit --locked` Pillow 13.0.0 için `GHSA-rr9w-vmjp-9cg9` bildiriyor ve düzeltilmiş sürüm listelemiyor. İstisna eklenmedi. Birleştirmeden önce bağımlılık denetimini yeniden doğrula. Sıradaki geliştirme 4B.4 form ve görsel arayüzü.

**22 Aralık 2026 · 4B.3 Linux kalıcılığı**

`backend/tests/photo_cases.py` ve `test_photo_persistence.py` izole Compose koşusunda geçti. İki bağlantıda aynı ve farklı gönderimler, kart kilidi, geri alma, belirsiz commit ve bakım sonrası satırlarla dosyalar karşılaştırıldı. HTTP üzerinden iki yönlü rota çakışması, iki hesap, sayfa sınırı ve API yeniden oluşturulduktan sonra aynı dosya ile tekrar doğrulandı. Kalıcılık engeli yok. Sırada sözleşme belgeleri ve tam kontroller var.

**22 Aralık 2026 · 4B.3 gönderim ve yetkili okuma**

`backend/app/routers`, `services`, `schemas.py` ve `main.py` fotoğraflı gönderimi, korumalı WebP okumayı ve ortak tekrar kontrolünü uyguluyor. İki yükleme yeri doluyken JSON açık kalıyor. Hedef yayında değilse 404, erişilebilir hedefte başka karta ait istek için 409 dönüyor. `backend/tests` altında geçiş, deneme, kart oluşturma, kart okuma ve doğrulama testleri 25/25 geçti. Ayrı geçici PostgreSQL üzerinde Alembic 0003 tek head, fark yok. uv kilidi ve kurulum, Ruff ve ty geçti. Mevcut Pillow bulgusu sürüyor. Sırada Linux kalıcılık kontrolü var.

**22 Aralık 2026 · 4B.3 form doğrulaması**

`backend/app/routers/card_form.py` ve `backend/app/schemas.py` kart ve deneme alanlarını ayırıyor. Geçersiz metin fotoğraf işlenmeden reddediliyor. Ortak iki yükleme yeri tanımlandı. `backend/tests/test_trials.py` ve `test_card_creation.py` 9/9 geçti. İlk koşuda mevcut Hypothesis testi süreyi aştı, sınırı değiştirmeden tekrar geçti. Ruff ve ty geçti. Engel yok. Sırada rotaların bağlanması ve oturum denetimi var.

**22 Aralık 2026 · 4B.3 deneme fotoğrafı geçişi**

Kullanıcı [güncel planın](PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) ilk adımını başlattı (`b4aed72`). `backend/app/models.py` ve `backend/migrations/versions/0003_trial_photo.py` denemeye üç isteğe bağlı alan ekliyor. Eski satırlar korunuyor çünkü özgün dosya özeti işlenmiş görselden çıkarılamaz. `backend/tests/test_migrations.py` eski kayıtları, 31/32/33 bayt sınırlarını, geri dönüş engelini ve silmeyi doğruluyor. Geçici PostgreSQL 17 üzerinde geçiş ve deneme testleri 6/6 geçti. Alembic fark bulmadı. Ruff ve ty geçti. Kalıcı veritabanına geçiş uygulanmadı. Bu adımda engel yok. Sırada deneme formu testleri ve ortak yükleme sınırı var.

**22 Aralık 2026 · 4B.3 Resolve**

Kullanıcının onayladığı 21 düzeltme [teknik plana](PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) ve [inceleme taslağına](reviews/design_draft.md) işlendi. [Birleşik rapor](../consolidated_review_report.md) ile [Resolve kaydındaki](../goldfish_review_report.md) 25 bulgu eşleştirildi. İki yükleme rotası gövde okunmadan önce ortak kapasite sınırı uygulayacak. Erişilebilir hedefte farklı karta ait istek kimliği 409 döndürecek. Geri dönüşte uyumsuz sürüm için her iki yazma yolu durdurulacak. Belge eşliği, bağlantılar ve bulgu hedefleri doğrulandı. Kod değişmedi. Uygulama için güncel planın son insan onayı bekleniyor.

**22 Aralık 2026 · 4B.3 bağımsız inceleme**

`61c85cf` planı için beş aşamada on bağımsız inceleme tamamlandı. [Birleşik rapor](../consolidated_review_report.md) tekrarlananlar dahil 13 Major ve 12 Nit içeriyor. Blocker yok. [Elephant değerlendirmesi](../goldfish_review_report.md) düzeltme onayını bekliyor. Özellikle erişilebilir hedefte farklı karta ait UUID için 409, yükleme öncesi kapasite sınırı ve güvenli geri dönüş önerildi. Raporlar ve kaynak bağlantıları kontrol edildi. Öneriler plana uygulanmadı. Uygulama başlamadı.

**22 Aralık 2026 · 4B.3 teknik planı**

[Deneme fotoğrafı planı](PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) önceki 4B paketlerinin yanına alındı. Bağlantılar ve onaylı taslakla içerik eşliği doğrulandı. Bağımsız incelemenin kapsamını 4B.3 ile sınırlamak için kökteki taslak inceleme girdisi olarak geçici tutuluyor. Sırada Goldfish ve Resolve var. Uygulama onayı bekleniyor.

**22 Aralık 2026 · 4B.3 dosya bazında uygulama planı**

Kullanıcı [dosya bazında uygulama planını](PLAN.md#detailed-implementation) onayladı. 4B.3 kapsamı ve kabul ölçütleriyle karşılaştırmada çelişki bulunmadı. JSON rotası korunuyor, fotoğraflı gönderim ve yetkili okuma ayrı adresler kullanıyor. Yeni bağımlılık yok. 64 bağlantı ve 19 plan satırı doğrulandı. Goldfish, Resolve ve uygulama için son insan onayı bekleniyor. Kod değişmedi.

**22 Aralık 2026 · 4B.3 alternatifler**

Kullanıcı teknik bölümü onayladı. [Alternatifler](PLAN.md#alternatives-considered) tek adresin yanı sıra iki aşamalı yüklemeyi, ayrı fotoğraf tablosunu ve WebP özetiyle tekrar kontrolünü değerlendiriyor. Mevcut kararlar korundu. Model, dosya temizliği, özet hesabı ve belge bağlantıları kontrol edildi.

**22 Aralık 2026 · 4B.3 teknik tasarım**

İlk bölüm onaylandı. Kullanıcı mevcut JSON ayrıştırıcısını korumak için ayrı `POST /api/cards/{id}/trials/with-photo` rotasını seçti. [Teknik taslak](PLAN.md#technical-plan) ortak tekrar kontrolünü, 0003 geçişini, erişimi, geri dönüş riskini ve testleri kapsıyor. Kaynak yolları ve belge farkları kontrol edildi. Teknik bölüm onayı bekleniyor. Goldfish ve uygulama başlamadı.

**22 Aralık 2026 · 4B.3 kapsamı**

Kullanıcı kapsamı onayladı. [Elephant taslağı](PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) fotoğrafsız istemci uyumunu, yetkili okumayı ve tekrar gönderim ölçütlerini tanımlıyor. İstemci belgesindeki özet ile çalışan API’nin doğrudan deneme yanıtı arasındaki fark doğrulandı. Bağlantılar kontrol edildi. Sırada amaçların onayı ve teknik tasarım var. Goldfish incelemesi ve uygulama başlamadı.

**22 Aralık 2026 · Ajan çalışma ilkeleri**

[AGENTS.md](../AGENTS.md#yerel-commit-düzeni) içinde bağlam, araç, test ve teslim kuralları sadeleştirildi. Her bağımsız iş doğrulandıktan sonra yerel commit oluşturulur. Push yalnızca kullanıcıya ait, PR açık onaya bağlı. Kaynak yolları, bağlantılar ve commit kapsamı kontrol edildi. 4B.2 uygulaması `ef0030c` ile kaydedildi. Aşağıdaki güvenlik bulgusu açık.

**22 Aralık 2026 · 4B.2 uygulaması**

Onaylı `2ffd192` planı `phase-4b2/card-creation` dalında başladı. `backend/app/models.py`, `0002_card_photo` ve `test_migrations.py` ile eski kartları koruyan eklemeli geçiş doğrulandı (2/2). Kart rotaları, `card_form.py`, `services/cards.py`, şemalar, GA-01 ve OpenAPI artık tek fotoğraflı gönderimi, yazar listesini ve bekleyen fotoğraf erişimini destekliyor. `python-multipart` bağımlılığı eklendi. Veri, istemci, güvenlik, test ve kurulum belgeleri eşitlendi.

- Yerel Windows ve izole Linux · İlk tam pytest 36/36, içinde 15 Linux senaryosu ve API yeniden oluşturma. İki bağlantıda yarış, geri alma, belirsiz commit, EXIF farkı ve iki hesap doğrulandı. Ek multipart parametre ve kapanış testi önce 503 aldı, düzeltmeden sonra 422 geçti.
- CI birim testleri 5/5, uv lock ve sync, Ruff, Windows ve Linux ty, npm ci, lint, Prettier, tip üretimi, tsc, Vitest 50/50, üretim derlemesi ve npm audit geçti. Compose API ve web derlendi, üç servis sağlıklı. Alembic model farkı yok.
- Son doğrulama · `af16776` tabanındaki yerel değişikliklerle tekrar pytest 36/36, Ruff ve iki platformda ty geçti. Chromium önce iki kez 46/47 kaldı. Birinde `session.spec.ts:3`, diğerinde `card-access.spec.ts:61` 30 saniyeyi aştı. Aynı sınırlarla ilgili testler 2/2, ardından tek işçiyle tam koşu **47/47** (4 dakika) geçti. Zaman aşımının nedeni kesinleşmedi.
- Gitleaks yerel değişikliklerde bulgu vermedi. Trivy API ve web imajlarında HIGH/CRITICAL bulmadı. API taraması son multipart parametre düzeltmesinden önceki imajı kapsıyor. Sonrasında bağımlılıklar değişmedi.
- Engel · `uv audit --locked` mevcut Pillow 13.0.0 için [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) bildirdi. Yamalı sürüm listelenmiyor. Uygulamada doğrudan ImageMath çağrısı bulunmadı. Tarama istisnası eklenmedi. Birleştirme öncesinde yeniden doğrula. Sonraki paket 4B.3 deneme fotoğrafı için ayrı High EGM planıdır.

**22 Aralık 2026 · 4B.2 High EGM · Plan geçmişi**

- [Kart oluşturma API’si](PLAN.md#4b2--kart-oluşturma-apisi--teknik-plan) için Elephant taslağını (`73a2314`) Goldfish temiz bağlamda inceledi. Elephant oturum, multipart, dosya temizliği ve rota bulgularını kabul etti. Kod tabanı ile taslak SHA’larını ayırdı. Güncel plan `2ffd192`. Yalnız PLAN ve STATUS değişti. Plan onaylandı.
- Stabilizasyon tekrarında uv kilit, Ruff, biçim, Windows ve Linux ty, pytest 30/30, CI birim testleri 5/5, ESLint, Prettier, tip üretimi, tsc ve Vitest 50/50 geçti. Önceki imajlarla izole Compose ve Alembic ayağa kalktı. Derleme ve güvenlik taramaları önceki kayıttan alındı.
- Chromium tek işçiyle 46/47 geçti. Hesap değişiminde ikinci sekmenin davet sayfasına geçişi 30 saniyelik test sınırını aştı (`card-access.spec.ts:102`). Yeni izole ortamda sınırlar değişmeden dosya 4/4 geçti. Kök neden açık. Önceki tam koşunun 47/47 sonucu bu tekrarda tek koşuda doğrulanamadı.

**22 Aralık 2026 · Revizyon 10 · Stabilizasyon**

Yerel `main`, `b2d67a8` üzerinden `origin/main` (`4687fe1`) ve yol haritasına (`33fcfc02cc460109192c8f2dbd170b948dcbd8cb`) doğrusal ilerledi. Kontrollerin kaynağı bu son SHA. Aradaki tek yerel commit PLAN ve STATUS belgelerini değiştirdi. #9–18 güncellemeleri `backend/uv.lock`, `frontend/package.json` ve `frontend/package-lock.json` ile sınırlı.

- **Backend** · Python 3.13.7 ve uv 0.11.16 ile kilit, temiz kurulum, 44 paketin uyumluluğu, Ruff lint ve biçim, Windows ve Linux hedefli ty geçti.
- **Web** · Node 24.14.0 ve npm 11.9.0 ile npm ci, ESLint, Prettier, tip üretimi, tsc, Vitest 50/50 ve Next.js 16.5.3 üretim derlemesi geçti. Next ve ESLint eklentisi aynı sürümde. npm ls çıktısındaki iki ek WASM paketi kilitte isteğe bağlı olarak kayıtlı.
- **Regresyon** · Windows ortak pytest dizininde WinError 5 alındı. [README](../README.md) her koşuya özgü geçici dizini açıklar. Sonraki davet isteğinde bir okuma zaman aşımı görüldü. Sınırlar değişmeden tam tekrar 30/30 geçti. Bu koşu 13 Linux fotoğraf senaryosunu ve API yeniden oluşturulduğunda kalıcılığı kapsıyor.
- **Docker ve migration** · İzole Compose yapılandırması, API (Python 3.13.18) ve web (Node 24.24.0) derlemeleri, üç sağlık kontrolü ve web imajında demo klasörünün bulunmadığı doğrulandı. Geçici PostgreSQL 17 üzerinde Alembic `0001 (head)` ve model karşılaştırması geçti. DNS kesintisi ve iki npm ECONNRESET sonrası web derlemesindeki `npm ci` adımına kilit özetleriyle doğrulanmış geçici BuildKit önbelleği bağlandı. Dockerfile ve kilitler değişmedi.
- **Güvenlik** · uv audit ve npm audit bilinen açık bildirmedi. Gitleaks `b2d67a8..8f0de1f` aralığında sızıntı bulmadı. Trivy 0.77.0 her iki imajda sıfır HIGH/CRITICAL bildirdi. Kesilen veritabanı indirmesi GHCR üzerinden parçalar halinde tamamlandı ve OCI SHA-256 özeti doğrulandı.
- **Bakım** · `8f0de1f` yalnız Docker Python major ve minor sürüm önerilerini dışlar. 3.14 proje kısıtıyla uyumsuz. Yama ve diğer ekosistem kuralları korundu. YAML karşılaştırması ve beş CI testi geçti.
- **E2E** · `d8cff1d` ile [davet yardımcısı](../frontend/e2e/accounts.ts) için izole API seçimi eklendi. Varsayılan CI adı korunuyor. Lint, biçim, tip ve Vitest 50/50 tekrar geçti. Uygulama kodu, imaj girdileri ve bağımlılıklar `33fcfc0` ile aynı.

- **Son koşu** · İlk Windows koşularında düşük boş bellek ve zaman aşımları gözlendi. Docker CLI üzerinden kapatma isteği de kaydedildi. Tüm zaman aşımlarının ortak nedeni kesinleşmedi. Docker yeniden açılıp aynı imajlarla geçici veritabanı hazırlandı. `d8cff1d816268cd5a46bf2b312540e324f5174ff` üzerinde Playwright 1.66.1 ve Chromium 1260 ile **47/47 tek koşuda, 4,8 dakikada** geçti. Bir işçi kullanıldı. Süreler ve beklentiler değişmedi. 390 ve 1440 pikselde keşfet, kaydet, tekrar aç ve deneme paylaş akışı doğrulandı.
- **Geçiş kararı** · Stabilizasyon tamamlandı. Bu aşamada 4B.2 henüz başlamamıştı. GitHub üzerinde yeni CI koşusu tetiklenmedi. Push kullanıcıya ait.

**22 Aralık 2026 · PoC çalışma sırası**

4A (#6), 4B.1 (#7) ve bağımlılık güncellemeleri (#9–18) `origin/main` geçmişinde doğrulandı (`4687fe1`). Python 3.13 korunuyor. #7’nin [son CI koşusunda](https://github.com/MustafaKocamann/ElseForm/actions/runs/50766668187) altı kontrol ve 47 Chromium testi geçti. Trivy HIGH/CRITICAL bulgusu kalmadı.

[PLAN revizyon 10](PLAN.md#poc-için-çalışma-sırası) bileşenleri, kabul sırasını ve kapasite ölçümlerini tanımlar. 4B.2 için bağımsız inceleme ve uygulama onayı tamamlandı.

**21 Aralık 2026 · Faz 4B.1 · High risk**

Kullanıcı [4B.1 teknik planının](PLAN.md#4b1--teknik-plan) 9. revizyonunu (`b85a4fa`) onayladı. [İki Goldfish incelemesi ve Elephant değerlendirmesi](reviews/4b1/4361180/goldfish_review_report.md) sonrasında `e9d9328` ile [fotoğraf servisi](../backend/app/services/images.py), [yetkili kart GET](../backend/app/routers/cards.py), Pillow ve yalnız API’ye bağlı Linux volume’u eklendi. Şema, JSON deneme sözleşmesi ve yükleme rotaları değişmedi. 4B.2–3 kararları kapsam dışı.

- **F1–F2** · [Görsel testleri](../backend/tests/test_images.py) bayt, alan, kenar, kare, gerçek biçim, kapasite, yön, saydamlık, yuvarlama ve konum temizliğini doğruladı. Son kodla ağsız Linux konteynerinde düz renkli 5000 × 5000 RGBA PNG (109.700 bayt) tek işlemde 1,875 sn ve 286.160 KiB tepe RSS, iki eşzamanlı işlemde toplam 6,397 sn ve 520.184 KiB tepe RSS ölçüldü. Her çıktı 4.790 bayt. Süre işleme, RSS tüm Python sürecine ait. Bunlar tek koşuluk yerel ölçümler. Pilot kapasitesi çıkarılmadı.
- **F3** · [Kart testleri](../backend/tests/test_cards.py) eski ve yeni WebP okumasını, oturum ve yayın koşullarını, 404/503 ayrımını, özel önbellek başlığını ve aktarım kesintisinde dosyanın kapanmasını doğruladı. Linux’ta bağlantılar reddedildi ve yol değişse de doğrulanan dosya okundu.
- **F4–F5** · [İzole Compose](../backend/tests/test_photo_persistence.py) içinde [13 Linux senaryosu](../backend/tests/photo_cases.py) geçti. Gerçek PostgreSQL oturumlarıyla kilit kaybı, iki yönde kilit bekleme, eski sahiplik kanıtı, çakışmalar, tekrar ve bakım sınandı. Belirsiz sonuç testinde commit ve rollback sonrasında çağıran sonucu yok saydı. Disk ve izin arızaları hata enjeksiyonuyla sınandı. 8000 dolu olduğundan test yalnız 127.0.0.1 üzerinde geçici port kullandı. API yeniden oluşturulunca aynı oturumla aynı görsel ve MIME okundu.
- **Regresyonlar** · Son koşu 30/30 pytest (Linux senaryoları kalıcılık testinin içinde), 50/50 Vitest. İlk tam backend koşusunda mevcut Hypothesis testi süreyi aştı, sınır değiştirilmeden tam paket geçti. Chromium’da iki işçiyle 45/47 geçti. Davet akışında zaman aşımına uğrayan iki testin biri ilk tekrarda, ikisi de kart erişimi dosyasının tek işçili tekrarında geçti (4/4). Tarayıcı koşusu öncesindeki imajla son sürüm arasında PNG doğrulaması, bellek kullanımı, Windows okuması ve anlık silmede işlem durumu kontrolü değişti. Son Linux imajı kalıcılık testinde doğrulandı.
- **Kontroller** · uv kilidi ve kurulum, Ruff, biçim, Windows ve Linux için ty, Compose yapılandırması, API ve web derlemesi geçti. uv audit bilinen açık bildirmedi. [İşletim ve geçiş adımları](../README.md#özel-fotoğraf-deposu) güncellendi. Gerçek veri taşınmadı. İlk gerçek bağlama öncesinde eski dosya envanterini ve yedeği karşılaştır. [PR #7](https://github.com/MustafaKocamann/ElseForm/pull/7) ilk [entegrasyon koşusunda](https://github.com/MustafaKocamann/ElseForm/actions/runs/50759364976/job/156634750829) 47 Chromium testi geçti. Trivy, Alpine paketlerinde API için dört, web için üç HIGH buldu. Zorunlu CI result entegrasyon hatasını yansıttı. İki Dockerfile da artık çalışma imajındaki Alpine paketlerini güncelliyor. Beş yerel CI testi geçti. Yerel Docker kapalıydı. Son imaj taraması ve CI sonucu PR kontrollerinden izlenebilir.

**16 Aralık 2026 · Faz 4A · Davet ve hesap**

- Kullanıcı bağımsız incelemeden geçen [4A planını](PLAN.md#4a--davet-ve-hesap) (`b43e38a`) onayladı. Dal `phase-4a/invitations-account`, başlangıç `b2d67a8`.
- `08818cf` · [Davet formu](../frontend/components/auth/InviteGate.tsx) aynı sayfada açılan ikinci bağlantıyı kaçırıyordu. [Chromium testi](../frontend/e2e/invite.spec.ts) düzeltmeden önce belirtecin URL’de kaldığını gösterdi. Form artık son bağlantıyı okuyor, adı sıfırlıyor ve URL’yi temizliyor. [Sentetik davetler](../backend/tests/seed.py) ve [tarayıcı yardımcısı](../frontend/e2e/accounts.ts) süre aşımını da destekliyor.
- `29b993d` ve `ab0fb38` · [API testi](../backend/tests/test_auth.py) reddedilen davetin oturumu koruduğunu, başarılı hesap değişiminde eski çerezin CSRF başlığı olmadan 200’den 401’e geçtiğini doğruladı. [İki sekmede](../frontend/e2e/session.spec.ts) gönderilmemiş deneme notu ve özel liste, [bileşen testinde](../frontend/tests/session.test.tsx) gecikmiş başarılı yanıt yeni hesaba taşınmadı. Sunucu ve veri modeli değişmedi.
- Doğrulama · Geçici PostgreSQL ile 13 pytest, 50 Vitest, kilit dosyası kontrolü, Ruff, ty, ESLint, Prettier, TypeScript ve Compose üretim derlemesi geçti. İki işçili ilk tam Chromium koşusunda mevcut hesap değişimi testi ikinci sekme açılırken zaman aşımına uğradı (46/47). Diğer kontroller bittikten sonra aynı ayarlarla 47/47 geçti. Uzak CI henüz çalışmadı.
- Sonraki adım kullanıcı push işleminin ardından PR’da GA-12 sonucunu doğrulamak. 4B öncesinde fotoğraf sınırları ve görsel bilgi kararı açık. Kalıcı kart taslağı ve depolama hataları 4B kapsamında.

**15 Aralık 2026 · Güvenlik uygulaması**

- **GA-02 · Yerelde doğrulandı.** `1af8d19` ile [istemci](client/client_architecture_spec.md) erişilemeyen kartı ve geç yanıtlarını her ekranda ayrı temizliyor. Kullanıcının paylaşılmamış notu oturum bitimine veya onaylı çıkışa kadar seçilebilir. 403, 409, 422 ve bağlantı kaybı ayrı işleniyor. Codex ilk 11 [bileşen testinin](../frontend/tests/card-access.test.tsx) düzeltme öncesi başarısızlığını gözledi. Son sürümde 49 Vitest, iki işçiyle 42 [Chromium testi](../frontend/e2e/card-access.spec.ts), lint, biçim, tip ve üretim derlemesi geçti. Testler izole Compose ve sentetik hesaplarla yapıldı.

- **GA-01 · Yerelde doğrulandı.** `78b36ac` ve `2302d90`. Codex, [doğrulama yanıtlarını](../backend/app/main.py) iki POST için sabit alan ve kodlarla sınırladı. [Üç yeni test](../backend/tests/test_validation_responses.py) önce yansıma ve OpenAPI farkını yakaladı. Geçici PostgreSQL ile 12 pytest, 28 Vitest, Ruff, ty, ESLint, biçim, TypeScript ve Next.js derlemesi geçti. İzole Compose üzerinde sekiz işçide 5 Chromium testi başarısız oldu. İki işçiyle 38/38 geçti. Geçersiz istek veri yazmadı. Günlük ve uzak CI kanıtı kapsam dışı.

- Kullanıcı [ed7b40a planını](security/security-implementation-plan.md) GA-01 ve GA-02 için onayladı. GA-12 için yalnız GitHub Actions kaynaklı `CI result` kuralına ayrıca izin verdi. Push kullanıcıda.
- **GA-12 · Kısmen doğrulandı.** Kural kaydı `d97a5c4`. Codex, GitHub’da 15 Aralık’ta önce korumasız `main` dalını ve [başarılı koşunun](https://github.com/MustafaKocamann/ElseForm/actions/runs/49253735254) kaynak kimliğini doğruladı. [29559425](https://github.com/MustafaKocamann/ElseForm/rules/29559425) sayılı etkin kuralı geri okudu. Yalnız `refs/heads/main`, `CI result`, uygulama 15368, muafiyet yok. Beş yerel CI testi geçti. Açık PR yok. Eksik, bekleyen, başarısız ve başarılı sonuçlarda birleşme davranışı ve güncel PR taramaları henüz doğrulanmadı.

- **Bağımsız güvenlik incelemesi** ilk uygulamada filtre isteğinin iptali ve doğrulanan detayla liste arasındaki farkı saptadı. Üç yeni regresyon testi önce başarısız oldu, düzeltmeden sonra geçti. Davet 422 gövdesinin tamamı da sınandı. İnceleyici son kodu tekrar okudu ve GA-01/02 için açık engel bulmadı. Testleri Codex çalıştırdı. `uv audit --locked` ve `npm audit` bilinen açık bildirmedi.
- **Sonraki adım** kullanıcı push işleminden sonra izinli bir PR üzerinden GA-12 kanıtlarını tamamlamak. GA-03 ve GA-04–11 önceki kapsamlarında kalıyor. Gerçek arşiv yarışı Faz 4C’ye ait.

**15 Aralık 2026 · Güvenlik uygulama planı**

- [Uygulama planı](security/security-implementation-plan.md) GA-01 için 422 yanıtını, GA-02 için erişim kaybında ekran ve not davranışını, GA-12 için ilk ilgili PR öncesinde zorunlu sonuç kuralını ele alıyor. GA-03 ve sonraki fazlar kapsam dışında.
- Üç bağımsız Goldfish incelemesinin ardından ayrı sorgu istemcileri, çıkış koruması ve kabul kanıtları netleştirildi. İnceleme kapsamı, kaynak yolları ve belge bağlantıları doğrulandı. Kod, test ve depo ayarı değişmedi. Uygulama testleri çalıştırılmadı.

**15 Aralık 2026 · Bağımsız güvenlik incelemesi**

- [İnceleme raporu](security/security-gap-analysis-review.md) 12 kaydı yeniden değerlendirdi. GA-01 API yanıtında, GA-02 istemci bileşeninde, GA-12 birleştirme kuralında doğrulandı. GA-03 için servis ve CI çıktıları açık. Faz 4 ve pilot doğrulamaları ayrı tutuldu.
- 9 pytest, 28 Vitest ve 5 CI birim testi geçti. Kaynak kodu, testler ve depo ayarları değişmedi. Öncelik mevcut iki uygulama uyumsuzluğu ve ilk ilgili PR öncesinde birleştirme koşulu.

**15 Aralık 2026 · Güvenlik fark analizi**

- [Güvenlik fark analizi](security/security-gap-analysis.md) on alanı kod, test ve gereksinimlerle eşliyor. GA-01 çalışma zamanında, GA-02 statik incelemede saptandı. Sonraki adım bu iki görev için ayrı High EGM süreci ve GA-03 ile çıktı denetimi. Kaynak kodu ve mimari değişmedi.
- 9 pytest, 28 Vitest, 5 CI birim testi ve izole ortamda seçilen 4 Chromium testi geçti. uv ve npm paket denetimleri bulgu bildirmedi. Pilot ortamı, geri yükleme, uzak CI ve imaj taramaları doğrulanmadı. Faz 4 kabul koşulları raporda ayrı tutuldu.

**14 Aralık 2026 · Güvenlik politikası incelemesi**

- [SECURITY.md](../SECURITY.md) sekiz [tehdit senaryosunu](security/threat-model.md) mevcut kontroller ve sınanabilir kabul ölçütleriyle eşliyor. Faz 4 ve pilot koşulları ayrı. Kaynaklar, test kapsamı ve bağlantılar incelendi. Çalışma zamanı doğrulaması yapılmadı. Kod ve mimari değişmedi. Bildirim, oturum, yükleme, arşiv ve işletim kararları açık. Sıradaki ürün işi [Faz 4](PLAN.md).

**14 Aralık 2026 · Bağımsız tehdit modeli incelemesi**

- [Tehdit modeli](security/threat-model.md) bağımsız inceleme sonrası kod, test kaynakları ve mimari belgelerle karşılaştırıldı. Mevcut kontroller, planlanan işler ve doğrulanmamış varsayımlar ayrıldı. Mimari ve kod değişmedi. PoC hata yanıtları ve günlüklerinde hassas veri kontrolü açık. Sıradaki ürün işi [Faz 4](PLAN.md).

**14 Aralık 2026 · Selective EGM Adoption**

- [AGENTS.md](../AGENTS.md) beş rolü ve üç risk akışını tanımlar. Low için doğrudan kısa plan, Medium için EGM Lite, High için bağımsız inceleme ve açık insan onayı uygulanır. Sıradaki ürün işi [Faz 4](PLAN.md).

- [Google EGM](https://github.com/google/elephant-goldfish-model/tree/c377cbe2b0ec2bb7a0393ec7d10080920669044f) 0.2.0 yerel Codex profilinde etkinleştirildi. Kurulum makineye özgü. Yeni ortamda `codex plugin marketplace add google/elephant-goldfish-model` ve `codex plugin add egm@egm` çalıştırıp yeni oturum aç.
- Eklenti manifesti, `egm` ve `egm-lite` dosyalarının SHA-256 değerleri kaynakla eşleşti. Yeni oturumdaki inceleme akışı henüz sınanmadı.

**14 Aralık 2026 · Faz 3A ve 3B yerelde tamamlandı**

- **Sunucu** — [İlk migration](../backend/migrations/versions/0001_core.py) hesap, davet, oturum, kart, özel kayıt ve deneme tablolarını kuruyor. [FastAPI](../backend/app/routers/) yayın durumunu ve oturumu denetliyor. Aynı kullanıcı ve istek kimliğiyle tekrarda önceki deneme dönüyor. İçerik farklıysa yanıt 409.
- **Kararlar** — [Davet](../frontend/components/auth/InviteGate.tsx) belirteci URL parçasından okunup geçmişten kaldırılıyor. Yalnız açık kabul daveti tüketiyor. [Sunucu oturumu](../backend/app/routers/invites.py) için yerelde 24 saat seçildi. HttpOnly ve SameSite=Strict, HTTPS’te Secure, yazmalarda origin ve oturuma bağlı CSRF doğrulaması var. Pilot için süre ve HTTPS yapılandırması doğrulanmalı.
- **İstemci** — [İlk HTML ve sorgu verisi](../frontend/lib/session.ts) aynı yanıttan geliyor. Gecikmeli açılışta veri korunuyor. Filtre değişimi ilk sayfadan başlıyor. [Kaydetme](../frontend/components/cards/BookmarkButton.tsx) kayıp yanıttan sonra son tercihi koruyor. Açık detayda kaldırılıp yeniden kaydedilen kart özel listede tekrar görünüyor.
- **Ortam** — [README](../README.md) ve [CI](../.github/workflows/ci.yml) ayrı [Compose test ortamını](../compose.e2e.yaml) kullanıyor. [Sentetik kartlar](../backend/tests/fixtures/) ve [örnek servis](../frontend/tests/fixtures/demo.ts) yalnız testlerde. Web imajında herkese açık demo klasörü yok. Normal veritabanına migration veya test verisi uygulanmadı.
- **Doğrulama** — 9 pytest, 28 Vitest ve CI yapılandırması için 5 yerel test geçti. Ruff, ty, ESLint, Prettier, TypeScript, Next.js ve Docker derlemeleri başarılı. uv ve npm taramalarında bulgu yok. [Oturum senaryoları](../frontend/e2e/session.spec.ts) yeni oturumda kayıt ve deneme, ikinci hesap, sekmeler arası değişim, kayıp yanıt ve yinelenmeyen ilk sorguyu doğruladı.
- **Odak ve erişilebilirlik** — [Deneme formu kapanınca](../frontend/components/trials/TrialList.tsx) odak düğme eklenirken geri geliyor. [Gecikmeli yanıt testi](../frontend/tests/trial-form.test.tsx) önceki odak kaybını doğruladı. [Erişilebilirlik testi](../frontend/e2e/accessibility.spec.ts) diyalog sınırında ölçülemeyen metni tamamen görünürken axe ile tekrar denetliyor ve kaydırma konumunu geri yüklüyor.

- **Tarayıcı** — Gerçek API ve PostgreSQL ile 38 Chromium testi geçti. [Altı adımlı akış](../frontend/e2e/journey.spec.ts) 390 ve 1440 px genişlikte tamamlandı. Açık ve koyu temada klavye ve axe kontrolleri geçti.
- **Açık kontroller ve sonraki adım** — GitHub Actions koşusu, gerçek cihaz, elle yakınlaştırma ve ekran okuyucu kontrolleri doğrulanmadı. [Faz 4](PLAN.md) davet yönetimi, kart oluşturma, fotoğraf, insan incelemesi ve pilot ölçümlerini kapsıyor.

## Önceki çalışmalar

**14 Aralık 2026 · Faz 3A yerelde tamamlandı**

- **Tamamlanan iş** — [Deneme formu](../frontend/components/trials/) ve [şema](../frontend/lib/trial-schema.ts) iki kategoriye göre seçim ve 1–500 karakter not alıyor. Yanıt kaybında aynı istek kimliği korunuyor. Kaydedilmemiş metinle geri dönüş onay gerektiriyor.
- **Doğrulama** — Lint, biçim, tip, Next.js derlemesi, 20 Vitest ve üretim derlemesinde 33 Chromium testi geçti. [Yolculuk](../frontend/e2e/journey.spec.ts) 390 ve 1440 px’te tamamlandı. [İki temada](../frontend/e2e/accessibility.spec.ts) axe ihlali yok. Radix odak hedefleri tek tek sınandı. K6–K7 için gerçek cihaz ve ekran okuyucu kontrolleri pilot öncesinde açık.
- **Sonraki adım** — 3B’de sentetik veriyi testlere taşı, sunucu oturumuyla aynı akışı PostgreSQL üzerinde doğrula.

**14 Aralık 2026 · Faz 3A · Keşfet ve Kaydedilenler**

- **Tamamlanan iş** — [37 sentetik kart](../backend/tests/fixtures/cards.json), [akış ve ortak detay](../frontend/components/cards/) ile filtreli dönüş ve kaydetme çalışıyor. Örnek veri 3B’de testlere taşındı.
- **Doğrulama** — [Keşif](../frontend/e2e/discovery.spec.ts) ve [kaydetme](../frontend/e2e/journey.spec.ts) için 3 Chromium testi geçti. Vitest ile geç filtre yanıtı, yenileme hatası ve hızlı kaydet/kaldır doğrulandı. Elle yüklemede odak, kart DOM’a eklendiğinde taşınıyor.
- **Sonraki adım** — Deneme formu ve sonuçları ekle, ardından 3A kabul testlerini çalıştır.

**14 Aralık 2026 · Faz 2 kapanış incelemesi tamamlandı**

- **Düzeltmeler** — [RadioGroup](../frontend/components/ui/RadioGroup.tsx) açıkça sıfırlanan seçimi temizler ve zorunlu grubu tekrar geçersiz sayar. [Yerleşim](../frontend/app/globals.css) daralan ekranda içerik için en az 4rem ayırır. Gezinme sığmazsa dış alan da kayar. Sistem teması değiştiğinde düğme yazısı, dolgu ve bağlantılar aynı anda güncellenir.
- **Doğrulama** — [Seçim sıfırlama](../frontend/tests/ui.test.tsx), [320 × 300 görünümde %200 metin ve K7 aralıklarıyla odak](../frontend/e2e/controls.spec.ts) ve [hareket açıkken iki yönlü tema değişimi](../frontend/e2e/accessibility.spec.ts) testleri düzeltme öncesinde üç hatayı da yeniden üretti. Düzeltmelerden sonra 11 Vitest ve yerel üretim imajında 22 Chromium testi geçti. ESLint, Prettier, TypeScript, Next.js ve Docker web derlemesi başarılı.
- **Kararlar** — [SPEC §2](SPEC.md) metin sınırları ve [sayfalama](client/client_architecture_spec.md) onaylandı. Deneme notu 1–500, başlık 1–80, farklılık 1–240, malzeme en fazla 300, adımlar 1–800 karakter. Keşfet’te sayfa başına 12 kart ve en çok iki otomatik ek sayfa, detayda ilk 5 deneme. [Plan](PLAN.md), [ürün tasarımı](design/PRODUCT_DESIGN_SPEC.md) ve [tasarım sistemi](../DESIGN.md) eşitlendi.
- **Sonraki adım** — [Faz 3A](PLAN.md) örnek verilerle başlayacak. Gerçek cihaz, elle yakınlaştırma ve ekran okuyucu kontrolleri pilot öncesinde açık kalıyor.

**14 Aralık 2026 · Faz 2 yerelde tamamlandı**

- **Karar** — [Literata](https://github.com/google/fonts/tree/main/ofl/literata) 3.103 (600, optik boyut 24) ve [Source Sans 3](https://github.com/google/fonts/tree/main/ofl/sourcesans3) 3.052 (400–600) Latin alt kümeleri `frontend/app/fonts/` içinde. İki OFL 1.1 metni dosyalarda ve fontların içinde yer alıyor. Adobe'nin [korunan adı](https://openfontlicense.org/webfonts-and-reserved-font-names/) nedeniyle değiştirilmiş ikinci fontun adı ElseForm Sans.
- **Yazılar** — FontTools 4.69.1 ile Türkçe harfler ve gömülü lisanslar doğrulandı. [Dosyalar](../frontend/tests/fonts.test.ts) 133.468 bayt. Chromium yalnızca uygulamanın kendi adresinden 134.068 bayt (130,9 KiB) aktardı. Sınır 160 KiB. İki temada altı genişlikte yazıları 400 ms geciktirince ana ekrandaki en yüksek yerleşim kayması 0,003 oldu.
- **Arayüz** — Tailwind ve PostCSS, [tasarım değişkenleri](../frontend/styles/tokens.css), [ortak kontroller](../frontend/components/ui/) ve [gezinme](../frontend/components/layout/) eklendi. Keşfet'te Yenile sağlık sorgusunu tekrarlar. Açılmamış sayfalar bağlantı üretmez. İnceleme yalnız erişim verildiğinde görünür.
- **Doğrulama** — ESLint, Prettier, TypeScript, [Vitest](../frontend/tests/) (10), Next.js ve Docker derlemeleri geçti. npm audit bulgu bildirmedi. [Playwright](../frontend/e2e/) ile yerel üretim imajında 20 test geçti. Henüz uygulama ekranı olmayan kontrolleri [ayrı test görünümünde](../frontend/e2e/controls.tsx) aynı CSS ile sınadık. Üretime test rotası eklenmedi.
- **Erişilebilirlik** — İki temada axe-core ihlal bildirmedi. Diyalog arkasındaki olası odak noktaları klavyeyle ve tek tek odaklanma denemeleriyle kontrol edildi. En düşük kontrast metinde 5,74∶1 ve düğme yazısında 7,70∶1. 320–1440 CSS px, eşiklerin iki yanı, %200 metin, K7 metin aralıkları, azaltılmış hareket ve zorlanmış renkler sınandı. Daralan ekranda odak kaybı ve ekran çentiğinin diyalog ile geçiş bağlantısını örtmesi giderildi.
- **Açık kontroller** — Sanal klavye, güvenli alan ve %400 yakınlaştırma Chromium'da eşdeğer ekran ölçüleriyle sınandı. Gerçek mobil cihaz, tarayıcıda elle yakınlaştırma, VoiceOver/Safari ve NVDA/Firefox kontrolleri pilot öncesinde tamamlanmalı. K6–K7 için tam uygunluk henüz doğrulanmadı.
- **Ayrı çalışma** — [Node.js 26 geçişi](PLAN.md#nodejs-26-geçişi) ayrı kalıyor.

**14 Aralık 2026 · Faz 2 öncesi sürümler korundu**

- **Karar** — [Dependabot](../.github/dependabot.yml) kurallarına Docker için `node`, npm için `@types/node` ana sürüm istisnaları eklendi. Minor ve patch önerileri açık. Paketler ve imaj sürümleri değişmedi.
- **Doğrulama** — YAML kontrolü önce iki eksik kuralı yakaladı, ardından geçti. Yerel ortam, Docker, CI ve kilit dosyasındaki tipler 24 serisinde. Beş CI testi geçti.
- **Sonraki adım** — Faz 2’ye mevcut sürümlerle devam et. [Node.js 26 geçişini](PLAN.md#nodejs-26-geçişi) daha sonra tek PR’da yap. Ayrı sürüm PR’ları birleştirilmedi. Yeni kuralların GitHub’da uygulanması varsayılan dala ulaşmasını bekliyor.

**14 Aralık 2026 · Faz 1 sonrası Dependabot ayarı**

- **Karar** — [Dependabot](../.github/dependabot.yml) yapılandırmasında yalnızca TypeScript ve PostgreSQL ana sürüm önerileri kapatıldı. Minor ve patch güncellemeleri açık. [PR #4](https://github.com/MustafaKocamann/ElseForm/pull/4) TypeScript 7 ile typescript-eslint uyumsuzluğunu, [PR #1](https://github.com/MustafaKocamann/ElseForm/pull/1) PostgreSQL 19 ile veri dizini uyumsuzluğunu gösterdi.
- **Doğrulama** — Yerel YAML kontrolü değişiklik öncesinde iki eksik kuralı yakaladı. Sonrasında yalnızca bu iki paket için ana sürümlerin dışlandığı ve diğer ayarların korunduğu doğrulandı. Beş CI testi geçti.
- **Açık konu** — Açık PR’lar değiştirilmedi. Yeni ayarın GitHub’da uygulanması varsayılan dala ulaşmasını bekliyor. TypeScript geçişinden önce lint uyumluluğunu, PostgreSQL geçişinden önce veri taşıma ve geri yüklemeyi doğrula.

**14 Aralık 2026 · Faz 1 yerelde tamamlandı**

- **Tamamlanan iş** — Python dosyaları ayrı commit ile taşındı. `backend/` içinde FastAPI, SQLAlchemy, Psycopg 3 ve Alembic kuruldu. `frontend/` içinde Next.js App Router, aynı origin üzerinden `/api` yönlendirmesi ve sağlık durumu sayfası hazır.
- **Karar** — Yerel Python 3.13 ve Node.js 24 serileri korunuyor. Testler ve Compose aynı PostgreSQL 17 imajını kullanıyor. FastAPI TestClient için Starlette’in önerdiği HTTPX 2 seçildi.
- **Doğrulama** — `uv sync --frozen`, Ruff, ty, pytest (3 test) ve `uv audit --locked` geçti. Testcontainers ile boş PostgreSQL üzerinde Alembic ve sağlık kontrolünün 200/503 yanıtları sınandı. ESLint, Prettier, TypeScript, Vitest (2 test) ve Next.js derlemesi geçti.
- **Ortam** — İki Dockerfile, `compose.yaml` ve `.env.example` ile üç servis kuruldu. Web ve API yalnız yerel makineye açılıyor. PostgreSQL verileri volume’da kalıyor. [README](../README.md) ve [PLAN](PLAN.md) kurulum ve test sırasını gösteriyor.
- **Entegrasyon** — Compose yapılandırması, üç sağlık kontrolü, Alembic CLI ve temiz `npm ci` kurulumu geçti. Playwright (2 test) Chromium’da aynı origin yanıtını ve kesinti mesajını doğruladı. Yerel PostgreSQL durdurulunca web üzerinden 503, yeniden başlatılınca 200 alındı. Uygulama tablosu veya önceki migration henüz yok.
- **CI** — [İş akışı](../.github/workflows/ci.yml), [yol ve sonuç kontrolleri](../.github/ci.py) ve [Dependabot](../.github/dependabot.yml) eklendi. actionlint, YAML ve 5 CI testi geçti. Zorunlu işin eksik, atlanmış, iptal edilmiş veya başarısız olduğu durumlar yerelde sınandı.
- **Güvenlik** — Gitleaks ve npm audit bulgu bildirmedi. İlk imaj taramasındaki bulgular nedeniyle Alpine tabanına geçildi ve kurulum araçları çalışan imajlardan çıkarıldı. Trivy son iki uygulama imajında yüksek veya kritik bulgu bildirmedi. Alpine 3.25 sürümünün destek sonu listesinde bulunmadığı uyarısını verdi.
- **Açık konu** — GitHub API, `main` dalının korumasız olduğunu gösterdi. Push ve PR yapılmadı. Gerçek GitHub Actions çalışması ve `CI result` kontrolünün birleştirmeyi engellemesi yerelde doğrulanamaz. Dal kuralı değiştirilmedi.
- **Sonraki adım** — İlk PR’da CI sonuçlarını kontrol et. Faz 2’de yerel fontların lisansını, Türkçe glifleri ve aktarım boyutunu doğrula.

**13 Aralık 2026 · PoC geliştirme planı hazır**

- **Tamamlanan iş** — [PLAN.md](PLAN.md) beş fazın dosyalarını, bağımlılıklarını, paralel işleri, testleri ve geri alma adımlarını tanımlar. [TECH_STACK.md §6](TECH_STACK.md) artık aynı plana yönlendirir. Bu kayıtla birlikte yalnızca üç belge değişti. Uygulama geliştirmesine başlanmadı.
- **Karar** — Temel kullanıcı akışını kart oluşturma ve inceleme süreçlerini beklemeden doğrulamak için Faz 3A’da örnek veriler kullanılacak. Tarayıcı ve erişilebilirlik kontrolleri geçince Faz 3B’de gerçek davet, oturum, API ve PostgreSQL bağlanacak. K10 Faz 5’te kalacak.
- **Doğrulama** — Yerel bağlantılar, dosya taşıma sırası, R1–R8 ve K1–K10 eşlemeleri ile belge farkları kontrol edildi. Çalışan uygulama gerektiren testler henüz yapılmadı.
- **Açık kararlar** — Sürümler ve yerel fontların lisans, Türkçe glif ve boyut doğrulaması ilk iki fazda ele alınacak. Fotoğrafa özgü bilgi, arşiv erişimi ve saklama, güvenlik nedeniyle kapatma ve bildirim için [ürün tasarımı §D4](design/PRODUCT_DESIGN_SPEC.md) geçerli.
- **Sonraki adım** — Ayrı bir geliştirme talebiyle Faz 1’e başla. Önce yerel ortam ve CI için uyumlu sürümleri doğrula.

13 Aralık 2026 — [TESTING.md](TESTING.md) içinde gereksinimlere göre çözüm seçme, eksik birim testlerini ekleme, mevcut testleri koruma ve sorunları bildirme kuralları netleştirildi. Belge bağlantıları ve tutarlılık kontrol edildi. Faz 1 planı değişmedi.

13 Aralık 2026 — [DESIGN.md](../DESIGN.md) denetimindeki sekiz bulgu giderildi. İnceleme, erişim kaybı, belirsiz gönderim, düğme geçişi, URL filtresi ve taslak fotoğrafı kuralları netleşti. Deneme satırının sırası ve koyu tema açıklaması düzeltildi. YAML ve K1–K10 matrisi değişmedi.

13 Aralık 2026 — Deneme Defteri onaylandı. [DESIGN.md](../DESIGN.md) görsel değerlerin tek kaynağı oldu. [Görsel referans](design/atmospheric-glass.md), [AGENTS.md](../AGENTS.md) ve ürün tasarımı eşitlendi.

13 Aralık 2026 — [Ürün tasarım spesifikasyonu](design/PRODUCT_DESIGN_SPEC.md) hazırlandı. [INTENT](INTENT.md) içindeki fotoğraf sorusu SPEC R2 ile eşitlendi.

13 Aralık 2026 — [AGENTS.md](../AGENTS.md) içinde Skill Usage Policy tanımlandı. Örnek skill adları yerel katalogla karşılaştırıldı. [CODE_STANDARDS.md](CODE_STANDARDS.md) artık mevcut ve incelendi.

13 Aralık 2026 — [TESTING.md](TESTING.md) oluşturuldu. Yerelde risk bazlı testler, PR’da zorunlu CI ve pilot sayım sınırları tanımlandı. Paket komutları ve CI kurulumu bekliyor.

13 Aralık 2026 — [TECH_STACK.md](TECH_STACK.md) onaylandı. Yerel Docker Compose, Next.js, FastAPI ve PostgreSQL seçildi. Pilot sağlayıcısı, bütçe, arşiv erişimi ve saklama süreleri açık. LangGraph, observability ve AI evaluation ertelendi.

13 Aralık 2026 — AGENTS.md sadeleştirildi. Görev bazlı belge rehberi ve bu durum kaydı oluşturuldu.
