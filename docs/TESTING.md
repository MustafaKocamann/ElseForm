# ElseForm — PoC test politikası

Değişen davranışı en dar uygun testle doğrula. Her hata düzeltmesinde hatayı önce yeniden üret, ardından regresyon testiyle kapat.

## Hangi test ne zaman çalışır?

| Değişiklik | Araç | Beklenen sonuç |
|---|---|---|
| İş kuralı | pytest, Hypothesis | Aynı istek tek kayıt, yeni deneme ayrı kayıt üretir. |
| API veya yetki | pytest, HTTPX | İstemci ve API sözleşmesi uyuşur. Başkasının özel kayıtlarına erişim ve kendi kartını onaylama reddedilir. |
| Şema veya işlem | Alembic, Testcontainers, PostgreSQL | Migration boş ve önceki şemada çalışır. Arşivleme önce tamamlanırsa deneme reddedilir. |
| Arayüz | Vitest, React Testing Library | Geç yanıt son filtreyi değiştirmez. Hatalı gönderimde form korunur. |
| Kritik akış | Playwright, axe-core, klavye kontrolü | Davet → keşif → kaydetme → deneme tamamlanır. Kart kapanınca odak ve liste konumu korunur. |

## Pilot sayımı

Sabit saat ve sentetik veriler kullan. 14 günlük pencerede 30 aktif kullanıcı, 10 farklı bağımsız deneyen ve 5 farklı kart birlikte yeterlidir. Her eşiğin bir altını ayrı test et. Yazarın kendi denemesi, test hesapları ve bitiş anındaki kayıtlar sayılmaz.

## Birleştirme koşulları

- **Yerel** — İlgili testleri çalıştır. Komutları paket yapılandırmasından doğrula. Yalnız belge değiştiyse bağlantıları ve tutarlılığı kontrol et.
- **Her PR** — GitHub Actions’ta Gitleaks ve değişikliğe uygun lint, format, tip, test, build ve güvenlik kontrolleri çalışır. Eksik veya başarısız zorunlu kontrol birleştirmeyi engeller.
- **Pilot öncesi** — Kritik akışları mobil ve masaüstünde doğrula. Yetki, migration ve yedekten geri yükleme testlerini tamamla.

Başarısız testi atlama veya zayıflatma. Çalıştırılamayan kontrolleri gerekçesiyle bildir.

Ayrıntılar — [TECH_STACK.md §4](TECH_STACK.md) · [SPEC.md §5–6](SPEC.md) · [İstemci §5](client/client_architecture_spec.md)
