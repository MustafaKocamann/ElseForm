# ElseForm — Ajan çalışma ilkeleri

## Where to Find Things

Önce görevle ilgili kaynağı seç. Yalnızca ilgili bölümleri, kaynak kodu, yapılandırmaları ve testleri incele.

| Soru | Kaynak |
| --- | --- |
| Ne geliştiriyoruz, kimin hangi sorununu çözüyoruz? | docs/INTENT.md |
| Nerede kaldık, sırada ne var? | docs/STATUS.md |
| PoC kapsamı, gereksinimler ve kabul kriterleri neler? | docs/SPEC.md |
| Ürün tasarımı ve ekran kabul ölçütleri neler? | docs/design/PRODUCT_DESIGN_SPEC.md |
| Deneme Defteri görsel değerleri ve bileşen kuralları neler? | DESIGN.md |
| Hangi teknolojileri neden seçtik? | docs/TECH_STACK.md |
| Veri nasıl üretilir, saklanır ve silinir? | docs/data/architecture_spec.md |
| Ekranlar, istemci durumu ve API iletişimi nasıl çalışır? | docs/client/client_architecture_spec.md |
| Agent hangi verilere erişir, neyi hatırlar ve unutur? | docs/agent/memory_architecture_spec.md |
| Kod standartları ve test politikası neler? | docs/CODE_STANDARDS.md, docs/TESTING.md |
| Hangi komut nerede çalışır? | İlgili paketin package.json, pyproject.toml ve CI yapılandırması |

Eksik belgeyi, API’yi, bağımlılığı, komutu veya sonucu varsayma. Çelişkileri bildir. Yalnızca kararı etkileyen belirsizliklerde açıklama iste.

## Skill Usage Policy

- Görevin çıktısını ve kapsamını belirle. Kullanıcının istediği skill’leri ve yalnızca işe doğrudan katkı sağlayan mevcut skill’leri seç. Basit işte ek bir süreç başlatma.
- Seçtiğin skill’in `SKILL.md` dosyasını oku. Yalnız gereken referansları izle. Aynı işi yapan rehberlerden birini temel al, diğerini ancak belirli bir boşluğu kapatıyorsa kullan.
- Örneğin arayüz hiyerarşisi ve etkileşim planı için `impeccable`, erişilebilirlik hatasını teşhis için `a11y-debugging`, çalışan kritik akışı tarayıcıda sınamak için `playwright` uygundur. Bir tasarım belgesi hazırlamak bu kontrollerin çalıştığı anlamına gelmez.
- Skill önerilerini kullanıcı talebi, onaylı proje kararları ve yetki sınırları içinde uygula. Örnekler yeni ürün gereksinimi, bağımlılık, dosya üretme veya dış işlem izni vermez. Araç çalışmazsa etkisini bildir, mümkünse doğrudan kaynaklarla devam et.
- Skill seçimi ve ajan çalışma kuralları burada tutulur. `DESIGN.md` yalnızca onaylı tasarım sistemini tanımlar.

## Selective EGM Adoption

Riski değişikliğin etkisine göre seç. Mimari kararlar, veri modeli, kimlik doğrulama, yetkilendirme, ajan belleği ve veri izolasyonu her zaman High kapsamındadır.

| Risk | İş akışı |
| --- | --- |
| Low | Plan → Implement → Test |
| Medium | Plan → EGM Lite → Implement → Test |
| High | Elephant → Goldfish → Resolve → Human Approval → Implement → Test |

- **Elephant** gereksinimleri analiz eder, teknik tasarımı ve uygulama planını hazırlar.
- **Goldfish** tasarımı önceki konuşmadan bağımsız bir bağlamda inceler. Hataları, tutarsızlıkları, güvenlik risklerini ve eksik gereksinimleri bildirir.
- **Coding Agent** onaylanan planı uygular.
- **Automated Tests** uygulamanın doğruluğunu ve gereksinimlere uygunluğunu doğrular.
- **Human** nihai kararı verir ve planı onaylar.

Medium için `egm-lite`, High için `egm` kullan. İnceleme sonrası Elephant bulguları otomatik kabul etmez. Her bulguyu kanıt ve proje gereksinimleriyle değerlendirip mevcut planı günceller. Planı yalnız gerektiğinde baştan oluşturur. Kritik bulgular çözülmeden uygulamaya geçme. High için güncel plana açık insan onayı al.

EGM, otomatik testlerin veya kod incelemesinin yerini tutmaz. PoC sınırlarını koru. Gereksiz soyutlama, belge ve inceleme döngülerinden kaçın.

## Çalışma akışı

- Basit işte planı kısa tut. Karmaşık işte bağımlılıkları, kabul kriterlerini ve doğrulamayı belirle.
- Onaylı kapsamda en küçük tutarlı değişikliği yap. İlgisiz refactoring, erken optimizasyon ve gereksiz bağımlılıklardan kaçın.
- Güvenli ve bağımsız işlemleri paralel yürüt. Bağımlı işlemleri ve çakışabilecek yazmaları sırala.
- Sonuçları doğrula. Yeni kanıtla yaklaşımını düzelt. Hatayı teşhis et, yalnızca gerekçeli tekrar yap. Engellenmeyen işlere devam et.

## Yerel commit düzeni

- Kullanıcı aksini söylemedikçe her işi tamamladığında, uzun işlerde ise bağımsız ve anlamlı bir aşama bittiğinde ilgili kontrolleri çalıştır ve ayrıca talimat beklemeden yerel commit oluştur.
- Yalnızca o işe ait değişiklikleri seç. İlgisiz veya önceden var olan kullanıcı değişikliklerini koru. Commit öncesinde staged diff’i, sonrasında çalışma ağacını kontrol et. Teslimde kısa commit SHA’sını ve varsa geçmeyen kontrolleri bildir.
- Bu yetki yalnızca yerel commit içindir. Push ve PR için açık onay gerekir.

## Yetki sınırları

Kapsam içinde dosyaları incele, yerel değişiklik ve geri alınabilir düzeltme yap, kontrolleri çalıştır ve ilgili belgeleri eşitle.

Aşağıdaki işlemler açık onay gerektirir.

- Yıkıcı veya zor geri alınan işlemler, branch, veritabanı veya önemli dosya silme ve yıkıcı migration.
- Git push, PR açma, sürüm yayımlama, production veya paylaşılan ortam değişikliği.
- Finansal, gizlilikle ilgili veya operasyonel sonuç doğuran dış eylemler.
- Görev sınırını aşan ürün, mimari veya davranış değişiklikleri. Gelecekteki gereksinimleri PoC’ye taşıma.

## Doğrulama

- Risk ve kapsamla orantılı lint, tip, test ve build kontrollerini ilgili dizinde çalıştır. Komutları proje yapılandırmasından doğrula.
- Testleri zayıflatma, atlama veya kaldırma. Değişikliğinin yol açtığı regresyonları gider.
- Optimizasyonda doğruluk, güvenlik ve okunabilirliği koru. Kazanımı önce/sonra ölçümleri ve regresyon testleriyle doğrula. Maliyet ve karmaşıklık etkisini belirt.
- Kabul kriterleri sağlanana veya gerçek bir engel kalana kadar devam et. Çalışmayan kontrolü başarılı sayma.

## Yaşayan durum kaydı — docs/STATUS.md

Proje işine başlarken güncel durumu oku. İlk değişiklikte dosya yoksa oluştur. Her tamamlanan işte ve uzun görevlerin önemli dönüm noktalarında güncelle.

Tarih · Tamamlanan iş · Karar ve gerekçe · Etkilenen dosyalar · Doğrulama · Engel veya açık karar · Sonraki adım

Güncel özeti üstte tut. Eski durumları düzelt, ayrıntılar için ilgili belgeye yönlendir. Salt okuma ve sohbet için kayıt açma. Durum güncellemesi kendi başına yeni kayıt üretmez.

## Değişiklik etki analizi ve teslim

Her belge güncellemesinde ve mimariyi, davranışı veya sözleşmeleri etkileyen kod değişikliklerinde şu yedi alanı kontrol et.

1. Dokümantasyon tutarlılığı
2. Veri modeli ve yaşam döngüsü
3. API sözleşmeleri
4. Agent ve hafıza
5. Güvenlik ve gizlilik
6. Testler ve kabul kriterleri
7. PoC kapsamı

Doğrudan ve dolaylı etkileri incele. Yetki dahilinde kodu, testleri, kabul kriterlerini ve belgeleri aynı değişiklikte eşitle. Kapsam dışı kararları kullanıcıya bırak.

Teslimde değişen dosyaları, doğrulama sonuçlarını, önemli sapmaları ve açık konuları özetle. Her alana bir durum ata. Aynı durumları gruplayabilirsin.

Yineleme işlemi için geçici yeni dosyalar, komut dosyaları veya yardımcı dosyalar oluşturursanız,artık ihtiyacınız olmayan notları görevin sonunda bu dosyaları silerek temizleyin.

No Impact · Impact Resolved · Action Required · Decision Required · Not Verified

Gerçekleri varsayımlardan ayır. Engeller için kanıt ve uygulanabilir alternatif sun.
