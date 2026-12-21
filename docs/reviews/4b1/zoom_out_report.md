# 4B.1 · İlk mimari inceleme

20 Aralık 2026 · [PLAN](../../PLAN.md) @ `eeee507` · Aşama 5. İki bağımsız inceleyici planı ve bağlantılı 20 yerel metnin ilgili kısımlarını okudu. Ek veya dış bağlantı yok.

| Kimlik | Önem | Mimari inceleme |
|---|---|---|
| Z1 | Major | Adım 4–5 ve F5. [submit](../../../backend/app/services/trials.py) mevcut satırı döndürüp commit edebilir. Başarılı tekrar için oluşturulan ikinci dosya da sahipsiz kalabilir. Temizliği yeni anahtarın bağlanmasına göre sına. |
| Z2 | Major | Adım 4 ve [veri sözleşmesi](../../data/architecture_spec.md). Küçültme farklı girdileri eşitleyebilir. 409 için hangi içeriğin karşılaştırıldığı belirlenmeli. |
| Z3 | Nit | F5. [E2E ortamı](../../../compose.e2e.yaml) salt okunur örnekleri kullanır. Kalıcılığı ayrı Compose projesinde yazılabilir özel depoyla sına. |

## Alternatif çözüm incelemesi

- **C1 · Major** · Adım 4. Girdi eşitliği seçilirse üst veri değişimi de farklı sayılır. Kalıcı özet şema ve gizlilik incelemesi gerektirir. İşlenmiş çıktı eşitliği seçilirse 409 ölçütü daralır ve kodlayıcı değişikliği hesaba katılır.
- **C2 · Major** · Hata sonrası temizleme ve F4. Tarama başlangıcında yazıcıların durmuş olması yeterli değil. Bakım bitene kadar yeniden başlatmayı engelle ve test et. Bu seçenek hizmet kesintisi gerektirir.

İki inceleyici de alternatif metnin açık karar olarak kalmasını D4 ile uyumlu buldu.
