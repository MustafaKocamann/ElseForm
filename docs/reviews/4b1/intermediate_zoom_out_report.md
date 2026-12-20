# 4B.1 · İkinci mimari inceleme

Aşama 8 · [PLAN](../../PLAN.md) @ `eeee507`. Bağımsız inceleyici tüm planı, EGM mimari standardını, 20 yerel kaynağın ilgili bölümlerini ve ilk üç raporu okudu.

| Kimlik | Önem | Önceki bulguların değerlendirmesi |
|---|---|---|
| I1 | Blocker | D1/C2 · Hata tablosunda belirsiz commit kuralı var. Son silmeye kadar yazıcıları dışlama yöntemi ve sorumlusu eksik. F4 bunu kanıtlamalı. |
| I2 | Major | Z1 · F5’te gerçek PostgreSQL ile test çağırıcısı kullan. İki anahtardan yalnız bağlanan kalsın. Üretim tekilleştirmesi 4B.2–3’te kalır. |
| I3 | Major | Z2/C1 · Adım 4. Kayıplı dönüşüm ve eksik dosya durumunda eşitlik tanımını belirle. Kalıcı özet ayrı karar gerektirir. |
| I4 | Major | D3 · F1. Yanlış biçim beyanı ve eşzamanlı çözme kapasitesini tanımla. Ölçüm olmadan yeni işçi altyapısı ekleme. |
| I5 | Nit | D2/Z3 · F3 ve F5. Eski WebP uyumu mevcut. Salt okunur E2E ortamını kalıcılık sınamasından ayır. |

Alternatif metin açık kalmalı. Yeni bir mimari engel saptanmadı.
