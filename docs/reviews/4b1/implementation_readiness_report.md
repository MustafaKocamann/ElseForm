# 4B.1 · Uygulamaya hazırlık

Aşama 9 · [PLAN](../../PLAN.md) @ `eeee507`, satır 232–271. Üç bağımsız inceleyici rolünü, hedefi ve 20 yerel kaynağın ilgili bölümlerini okudu. Hazırlık ve kod incelemelerinde EGM uygulamaya hazırlık standardı kullanıldı.

**Sonuç · Uygulama beklemeli.** Aşağıdaki bulgular incelenen sürüm içindir.

| Kimlik | Önem | Hazırlık incelemesi |
|---|---|---|
| R1 | Blocker | Adım 2 ve F1–F2. Tam sınırlar, kare politikası, biçim, saydamlık ve çıktı boyutu onaysız. Yanlış MIME ve bozuk içeriği ayrı sına. |
| R2 | Blocker | Adım 3, temizleme tablosu ve F3–F4. Yönetilen adların sınırları, eski nesnelerin korunması, bağlantı reddi, bakım giriş noktası ve yazıcı dışlaması eksik. |
| R3 | Major | Adım 1, 4–5 ve F5. Servis sözleşmesi, hatalar, test çağırıcısı ve yarışın kurulumu tanımsız. |
| R4 | Major | Depolama ve F5. Kalıcılık zorunlu, volume öneri. Ortam, izin, sentetik veri ve yeniden oluşturma adımlarını tanımla. |

## Kodla karşılaştırma

- **B1 · Major** · Adım 3. [Mevcut rota](../../../backend/app/routers/cards.py) hedef yolunu çözüyor. [Örnek veriler](../../../backend/tests/seed.py) ortak anahtar kullanıyor. F3–F4’te kök içi sembolik bağlantı, geçersiz WebP ve referanssız eski dosyayı sına.
- **B2 · Major** · F5. [API imajı](../../../backend/Dockerfile) UID 10001 ile çalışır. [E2E ortamı](../../../compose.e2e.yaml) salt okunur. Ayrı Compose projesi, yazılabilir depo ve etkilenecek dosyalar belirtilmeli.
- **B3 · Major** · F5. [Deneme servisi](../../../backend/app/services/trials.py) fotoğraf almıyor. [Test oturumu](../../../backend/tests/conftest.py) tek başına yarış kuramaz. İki oturumu dosya yazıldıktan sonra eşzamanla.

## Teknik anlatım

- **T1 · Major** · Okuma. Mevcut yol çözümlemesi kök içi sembolik bağlantıyı gizleyebilir.
- **T2 · Major** · F4. İlk tarama için arızanın giderilmesini şart koş. İkinci taramada değişiklik bekleme.
- **T3 · Nit** · Depolama. Pillow ilk kez eklenecek.
- **T4 · Nit** · F2. Özel veriyi tanımla, hata gövdesini ve günlükleri ayrı sına.
