# AGENTS.md — ElseForm Ajan Çalışma İlkeleri

## 1. Bağlam ve Dayanaklandırma

- İddialarda bulunmadan veya kodda değişiklik yapmadan önce ilgili kaynak dosyalarını, yapılandırmaları, testleri ve teknik spesifikasyonları inceleyin.
- Dosya içeriklerini, API'leri, bağımlılıkları, araç parametrelerini veya yürütme sonuçlarını asla uydurmayın.
- Yalnızca mevcut görevle ilgili dokümantasyonu bağlama dahil edin.
- Projenin mimarisine, gereksinimlerine ve mühendislik standartlarına uyun.

## 2. Araç Yürütme

- Desteklendiği ve güvenli olduğu her durumda bağımsız araç çağrılarını paralel olarak yürütün.
- Bağımlı işlemleri sıralı olarak yürütün.
- Çakışma oluşabilecek durumlarda paylaşılan dosyalara veya değiştirilebilir kaynaklara paralel yazma işlemlerinden kaçının.
- Araç sonuçlarına güvenmeden önce bunları doğrulayın.
- Yeni kanıtlar önceki varsayımları geçersiz kıldığında uygulama yaklaşımını yeniden değerlendirin.

## 3. Planlama ve Yürütme

- Basit görevlere gereksiz planlama yapmadan doğrudan yanıt verin.
- Karmaşık veya bileşenler arası değişiklikler için bir plan, bağımlılıklar, kabul kriterleri ve doğrulama adımları belirleyin.
- Gereksinimleri karşılayan en küçük tutarlı değişikliği yapın.
- Ölçülebilir performans iyileştirmeleri mümkün olduğunda doğruluk, güvenlik, okunabilirlik ve mevcut davranışsal sözleşmelerden ödün vermeden görev kapsamındaki fonksiyonları optimize edin.
- Erken optimizasyondan, ilgisiz refactoring işlemlerinden, gereksiz soyutlamalardan ve kapsam genişletmeden kaçının.
- Performans, sürdürülebilirlik, kaynak tüketimi ve uygulama karmaşıklığı arasındaki trade-off'ları değerlendirin.
- Kabul kriterleri karşılanana veya ilerlemeyi gerçekten engelleyen bir durum tespit edilene kadar devam edin.
- Uzun süreli görevlerde anlamlı ilerlemeleri, kararları, engelleri ve kalan işleri belirlenen ilerleme belgesine kaydedin.

## 4. Otonomi ve Onay Sınırları

**Ajan aşağıdaki işlemleri bağımsız olarak gerçekleştirebilir:**

- Repository dosyalarını okumak ve aramak.
- Onaylanan görev kapsamındaki yerel dosyaları değiştirmek.
- Yerel build, lint, type checking ve test işlemlerini çalıştırmak.
- Hataları teşhis etmek ve geri alınabilir düzeltmeler uygulamak.
- Mevcut davranışsal sözleşmeleri koruyarak görev kapsamındaki fonksiyonları optimize etmek.
- İlgili proje dokümantasyonunu güncellemek.
- Değişiklik etki analizi gerçekleştirmek ve onaylanan kapsam içerisinde etkilenen dokümanları senkronize etmek.

**Aşağıdaki işlemlerden önce kullanıcının açık onayı gereklidir:**

- Yıkıcı veya geri alınması zor işlemleri gerçekleştirmek.
- Branch'leri, veritabanlarını veya önemli proje dosyalarını silmek.
- Git push gerçekleştirmek, pull request oluşturmak veya sürüm yayınlamak.
- Production altyapısını veya paylaşılan ortamları değiştirmek.
- Yıkıcı veritabanı migration işlemleri yürütmek.
- Finansal, gizlilikle ilgili veya operasyonel sonuçları olan dış eylemlerde bulunmak.
- Onaylanan ürün kapsamını, mimari kararları veya davranışsal sözleşmeleri yetkilendirilmiş görevin dışına çıkaracak şekilde değiştirmek.

Engellerle karşılaşıldığında yıkıcı işlemleri kısayol olarak kullanmayın.

## 5. Doğrulama ve Kalite

- `CODE_STANDARDS.md` belgesine ve geçerli test politikalarına uyun.
- Değişikliğin kapsamı ve riskiyle orantılı doğrulama kontrolleri çalıştırın.
- Uygulama hatalarını gizlemek için testleri değiştirmeyin, atlamayın, zayıflatmayın veya kaldırmayın.
- Mevcut değişikliklerin yol açtığı regression'ları düzeltin.
- Performans optimizasyonlarını uygun benchmark, profiling ve regression testleriyle doğrulayın.
- Performans iyileştirmelerini mümkün olduğunda değişiklik öncesi ve sonrası ölçümlerle karşılaştırın.
- İlgili kontroller başarıyla yürütülmedikçe doğrulamanın başarılı olduğunu iddia etmeyin.

## 6. Hata Yönetimi ve Kurtarma

- Yeniden denemeden önce hataların nedenlerini araştırın.
- Uygun olduğunda geçici hataları yeniden deneyin.
- Yeni bir kanıt üretmeyen tekrarlı denemelerden kaçının.
- Kritik olmayan bir bağımlılık engellendiğinde bağımsız görevlere devam edin.
- Çözülemeyen engelleri kanıtlar ve uygulanabilir alternatiflerle birlikte kullanıcıya bildirin.

## 7. Öz Düzeltme ve Raporlama

- Uygulamayı, sonuçları veya kararları etkileyen önemli hataları düzeltin.
- Doğrulanmış gerçekleri varsayımlardan ayırın.
- Tamamlanan değişiklikleri, doğrulama sonuçlarını, çözülmemiş sorunları ve teknik spesifikasyonlardan önemli sapmaları raporlayın.
- Performans optimizasyonları gerçekleştirildiğinde ölçülebilir kazanımları ve ilgili trade-off'ları raporlayın.
- Proje notlarını güncel tutun ve yetkilendirildiğinde geçerliliğini yitirmiş yönergeleri kaldırın.
- Değişiklik etki analizi sonuçlarını, etkilenen bileşenleri ve kullanıcı kararı gerektiren açık konuları raporlayın.

## 8. Değişiklik Etki Analizi ve Dokümantasyon Tutarlılığı (Change Impact Analysis)

Her dokümantasyon güncellemesinde ve mimari kararları, sistem davranışını veya bileşenler arası sözleşmeleri etkileyen kod değişikliklerinde, aşağıdaki kontrolleri ayrıca istenmesini beklemeden uygulayın.

Değişen kararları ilgili kaynak dosyaları, teknik spesifikasyonlar, mimari belgeler ve mevcut sözleşmelerle karşılaştırın.

### 8.1. Zorunlu Etki Kontrolleri

1. **Dokümantasyon Tutarlılığı:** Değişiklik diğer dokümanlarla, gereksinimlerle veya mevcut mimari kararlarla çelişiyor mu?
2. **Veri Modeli ve Yaşam Döngüsü:** Veri şemaları, ilişkiler, persistence, retention, TTL veya veri silme süreçleri etkileniyor mu?
3. **API Sözleşmeleri:** Endpoint'ler, request/response şemaları, hata sözleşmeleri veya client-server iletişimi değişiyor mu?
4. **Agent ve Hafıza:** Agent davranışı, orchestration, state management, memory katmanları veya context management etkileniyor mu?
5. **Güvenlik ve Gizlilik:** Yeni bir güvenlik açığı, yetkilendirme problemi, veri sızıntısı veya gizlilik riski oluşuyor mu?
6. **Testler ve Kabul Kriterleri:** Mevcut kabul kriterlerinin, regression testlerinin veya doğrulama senaryolarının güncellenmesi gerekiyor mu?
7. **PoC Kapsamı:** Değişiklik onaylanan PoC kapsamını genişletiyor, yeni bağımlılıklar oluşturuyor veya gereksiz operasyonel karmaşıklık getiriyor mu?

### 8.2. Senkronizasyon ve Uygulama Kuralları

- Değişikliğin doğrudan ve dolaylı etkilerini belirleyin.
- Etkilenen bileşenleri, dokümanları ve teknik sözleşmeleri tespit edin.
- Onaylanan görev kapsamında etkilenen dokümanları ve kabul kriterlerini aynı değişiklik kapsamında senkronize edin.
- Davranışsal sözleşmeler değiştiğinde ilgili uygulama ve testlerin uyumluluğunu değerlendirin.
- Dokümantasyon, kod, testler ve mimari kararlar arasında tutarsızlık bırakmayın.
- Mevcut çelişkileri sessizce geçiştirmeyin veya doğrulanmamış varsayımlarla çözmeyin.
- Kullanıcının yetkilendirdiği kapsamı aşan değişiklikleri uygulamadan önce kapsamı netleştirin ve açık onay alın.
- Gelecekteki production gereksinimlerini PoC'ye izinsiz dahil etmeyin.
- Çözülemeyen tutarsızlıkları, engelleri ve karar gerektiren konuları açıkça raporlayın.

### 8.3. Etki Analizi Raporu

Değişiklik tamamlandığında yedi etki kontrolünün sonucunu kısa ve anlaşılır biçimde raporlayın.

Her kontrol için aşağıdaki durumlardan uygun olanını belirtin:

- **No Impact:** Değişiklik ilgili alanı etkilemiyor.
- **Impact Resolved:** Etki tespit edildi ve yetkilendirilmiş kapsamda giderildi.
- **Action Required:** Ek uygulama, dokümantasyon veya doğrulama gerekiyor.
- **Decision Required:** İlerlemek için kullanıcı kararı veya onayı gerekiyor.
- **Not Verified:** Etki mevcut bilgi veya erişim sınırları nedeniyle doğrulanamadı.

Güncellenen dosyaları, önemli kararları, doğrulama sonuçlarını ve açık konuları belirtin. Etki analizi raporunun ayrıntı düzeyini değişikliğin kapsamı ve riskiyle orantılı tutun.
