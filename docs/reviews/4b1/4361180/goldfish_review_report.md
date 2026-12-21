# Goldfish Annotated Review Report

Status: resolved

21 Aralık 2026 · [PLAN](../../../PLAN.md) 240–311, `4361180` → revizyon 9. Yalnız [iki silme riski](../88aed07/consolidated_review_report.md) ve F4–F5. Uygulama onayı bekleniyor.

İki bağımsız Goldfish, önceki konuşma aktarılmadan ayrı bağlamlarda (`fork_turns=none`) tamamlandı. Her ikisi kendi rolünü, EGM uygulamaya hazırlık standardını ve altı metni okuduğunu doğruladı. Hedef dışında [modeller](../../../../backend/app/models.py), [deneme servisi](../../../../backend/app/services/trials.py), [bağlantı](../../../../backend/app/database.py), [imaj](../../../../backend/Dockerfile) ve [test düzeneği](../../../../backend/tests/conftest.py) incelendi. Ek yok. Bu tek hedefli tasarım incelemesidir. Revizyon 9 düzeltmelerini Elephant değerlendirdi. Uygulama ve çalışma zamanı kanıtı bekliyor.

## İki kritik risk

- **C5 / I8a** · Bakım kilidi düşerse eski referanslarla yeni adların taranması veri kaybettirebilirdi. Adayları önce sabitlemek ve işlem değişirse listeyi atmak yeni adları dışlar. Son DB kontrolünden silmeye kadar dizin kilidi aynı adın değiştirilmesini de önler. Bu güvence sabit yerel dizin ve tüm yazıcıların aynı sıraya uymasına bağlı. Kopuşta başlamış tek silme tamamlanabilir. Sonraki değişiklik için işlem yeniden doğrulanır.
- **R9a / B9d** · İki tabloda görünmeyen dosya başka açık işlemin olabilir. Çakışan çağrı oluşturma kanıtı alamaz. Açık tanıtıcı eski dosya kimliğini korur. Anlık silme için ayrıca kesin bağlanmama, güncel referanslar ve kilit altında aynı dosya şart. Belirsiz sonuç bakıma kalır.

## Elephant kararları

| Kimlik ve önem | İncelenen satırlar ve bulgu | Karar ve uygulanan düzeltme |
|---|---|---|
| implementation_readiness-1-1 · Major | 257, 265, 271, 280, 297 · Dosyası kayıp bağlı bir ad boş görünebilir. | PROPOSE FIX · Card ve Trial tekillikleri fotoğraf anahtarını korumuyor. Yayımdan önce kilit altında iki tabloyu sorgula. F5 her iki tablo için yayımın reddini sınar. |
| codebase_details-1-1 · Major | 263–265, 295 · SAVEPOINT içindeki kilit kaybını üst işlem kimliği göstermez. | PROPOSE FIX · [PostgreSQL işlem kimliği](https://www.postgresql.org/docs/17/functions-info.html#FUNCTIONS-PG-SNAPSHOT) alt işlemde aynı kalır. [Kilitler](https://www.postgresql.org/docs/17/explicit-locking.html) geri alma noktasından etkilenebilir. Alt işlem yasağını Session ve Connection denetimleriyle somutlaştır. F4 iki giriş yolunu kapsar. |
| codebase_details-1-2 · Major ve implementation_readiness-1-2 · Nit | 261–265, 295–297 · Kanıt alındıktan sonra dosya değişirse ilk çakışma testi bunu yakalamaz. | PROPOSE FIX · F5’te bakım ilk dosyayı kaldırdıktan sonra aynı adı zorla. Referans henüz yokken eski kanıtla silme denensin. Yeni baytlar korunmalı ve eski tanıtıcı kapanmalı. |

İki rol de engelleyici bulgu bildirmedi. Dört bulgu üç düzeltmede karşılandı. Açık kritik tasarım bulgusu yok. Linux dizin kilidi ve üzerine yazmadan taşıma desteği API imajında doğrulanmalı. F1–F5 çalıştırılmadı.
