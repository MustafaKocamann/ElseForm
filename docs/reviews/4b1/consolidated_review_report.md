# Faz 4B.1 · Bağımsız EGM incelemesi

20 Aralık 2026 · [İncelenen plan](../../PLAN.md) @ `eeee507` · High risk

**Uygulama için onay bekleniyor.** Tarama yeni yazılmış ancak henüz satıra bağlanmamış bir dosyayı silebilir. İkinci engel, giriş ve çıkış politikasının henüz onaylanmamış olması. Plan değişiklikleri bu incelemeden sonra hazırlanacak önerilerdir. Uygulama veya ikinci inceleme kanıtı sayılmazlar.

## Kapsam ve yöntem

Beş aşamada on bağımsız rol, önceki konuşma aktarılmadan çalıştı. Tüm roller tamamlandı. Ön kontrolde bir hedef metin ve 20 yerel metin kaynağı okundu. Ek, dış bağlantı veya eksik kaynak yoktu. Özellik aralığı 202–231, teknik aralık 232–271. İki mimari inceleme planın tamamını ele aldı. Anlaşılabilirlik testi ek kaynak kullanmadı. Kod ve testler salt okunur incelendi.

1. [İlk mimari inceleme ve alternatifler](zoom_out_report.md)
2. [Anlaşılabilirlik](comprehension_report.md)
3. [Tasarım, yapı ve dil](critic_report.md)
4. [İkinci mimari inceleme](intermediate_zoom_out_report.md)
5. [Uygulamaya hazırlık](implementation_readiness_report.md)

## Öncelikler ve izlenebilirlik

Kaynak sütunundaki başlıklar [PLAN.md](../../PLAN.md) içindeki 4B bölümüne aittir. Aşama 6 bulguları rapordaki sırayla A1–A3 olarak eşlenmiştir.

| İş | Önem | Ham bulgular | Kaynak ve karar |
|---|---|---|---|
| 1 | Blocker | C2, D1, I1, R2, B1, T1, T2 | Hata sonrası temizleme, Okuma, F3–F4. Belirsiz commit kuralı zaten var. Yönetilen dosyaları ayır, tarama boyunca yeni yazmayı engelle ve eski dosyaları koru. Yöntem onay bekliyor. |
| 2 | Blocker | R1, D3, I4, A1 | Girdi, İşleme, F1–F2. Biçim ve kaynak sınırlarına ürün ve kapasite kararı gerekiyor. Hatalı beyan, geçersiz içerik ve kapasite doluluğunu ayır. |
| 3 | Major | Z1, A2, I2, R3, B3 | Adım 4–5 ve F5. Başarılı tekrarda kullanılmayan anahtarı temizle. İki bağımsız PostgreSQL oturumuyla üretim servisini test çağırıcısından ayır. |
| 4 | Major | Z2, C1, I3 | Depo ve tekrar, adım 4. Eşitlik tanımı 409 davranışını değiştirir. Özet saklamayı veya kayıplı çıktı karşılaştırmasını kendiliğinden kabul etme. |
| 5 | Major | Z3, D2, I5, R4, B2 | Depolama, Okuma, F3 ve F5. Geriye uyum zaten var. Yazılabilir ayrı test ortamı ve yetkili okuma kanıtını ekle. |
| 6 | Major | D4, S1 | Açık kararlar ve öneriler. Biçim ve bakım seçeneklerinin kayıp, maliyet ve uyumluluk etkilerini karşılaştır. |
| 7 | Nit | A3, E1–E3, T3, T4 | Fotoğraf politikası ve F2. Sayıyı, D4’ü, GA-01’i, K4–K5’i, bağımlılık eklemeyi ve gizlilik kanıtını netleştir. |

## Onay sınırı

Önce 1 ve 2 için yöntemi ve politika değerlerini kararlaştır. 3–6 için güncellenen taslağı değerlendir. Eşitlik, alternatif metin veya kalıcı özet şema değiştiriyorsa veri ve API sözleşmesini yeniden incele. Ayrı alternatif metin alanı, 25 MP, 1600 px ve WebP onaylanmış sayılmaz. İnsan onayı olmadan uygulama başlamaz.
