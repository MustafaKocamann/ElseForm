# 4B.1 · Özellik incelemesi

Aşama 7 · [PLAN](../../PLAN.md) @ `eeee507`, satır 202–231. Üç ayrı inceleyici kendi rolünü, hedef aralığı ve 20 yerel kaynağın ilgili bölümlerini okudu. Tasarım ve yapı incelemesinde EGM özellik standardı uygulandı.

| Kimlik | Önem | Bulgu |
|---|---|---|
| D1 · Tasarım | Blocker | Onaylı kurallar ve Depo ve tekrar. Yanıt kaybı commit başarısızlığını kanıtlamaz. Her yazıya ayrı anahtar verilmeli, belirsizlikte silme ertelenmeli. Bakım sorumlusu ve yarış koruması gerekli. |
| D2 · Tasarım | Major | İşleme. [Mevcut okuyucu](../../../backend/app/routers/cards.py) yalnız WebP sunuyor. Çıktı değişirse eski ve yeni dosya aynı rotada okunabilmeli. |
| D3 · Tasarım | Major | Girdi ve İşleme. Piksel eşiği tek başına eşzamanlı bellek kullanımını sınırlamaz. Çözme sırası, kapasite dolduğunda davranış ve aşırı geniş veya çok kareli dosya testleri gerekli. |
| D4 · Tasarım | Major | Açık kararlar. Çıktı biçimi ve temizleme seçeneklerinin veri kaybı, uyumluluk ve işletim maliyetini karşılaştır. |
| S1 · Yapı | Major | Açık kararlar. Tek çıktı ve girdi biçimini koruma seçeneklerinin teknik gerekçelerini belirt. Onaylanmamış seçenekleri elenmiş gösterme. |
| E1–E3 · Dil | Nit | “Tam bir fotoğraf” yerine tek fotoğraf zorunluluğunu belirt. D4 bağlantısını görsel eşdeğeriyle sınırla. Çok kareli dosyalar için ret kararının beklediğini açık yaz. |

**Kapsam kontrolü** · D1’in belirsiz sonuç kuralı teknik bölümün hata tablosunda, D2’nin okuma koşulu Okuma ve F3’te mevcut. D1’in bakım süresince dışlama kısmı ve D3’ün kapasite kısmı ayrıca ele alınmalı.
