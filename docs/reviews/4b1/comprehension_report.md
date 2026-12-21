**What this proposes**

4B.1, fotoğrafları doğrulayıp konum bilgisinden arındıran, özel depoya yazan ve başarısız işlemlerden kalan dosyaları temizleyen ortak bir servis öneriyor. Kart ve deneme servisleri erişim, tekrar gönderimi ve veritabanı işlemlerinden sorumlu olacak. Yeni API uçları ve formlar sonraki paketlerde gelecek.

**How the existing system works, per this document**

Kartta fotoğraf anahtarı zorunlu, denemede isteğe bağlı. Kart rotası oturum ve yayın durumunu denetleyerek WebP sunuyor. Kart oluşturma rotası henüz yok ve deneme API’si yalnız fotoğrafsız JSON alıyor.

**Severity** Major
**Affected Scope** 246, 264 · F1
**Discrepancy Description & Rationale** “Sahte tür” ifadesi, geçerli JPEG içeriğinin PNG olarak bildirilmesi durumunda beklenen sonucu açıklamıyor. Yanlış beyanla geçerli içerik ve geçersiz içeriğin geçerli görünmesi için beklenen sonuçları ayrı yazın.

**Severity** Major
**Affected Scope** 245, 248–249, 260, 268 · F5
**Discrepancy Description & Rationale** Eşzamanlı yazma testinde kazananı neyin belirlediği belirsiz. Aynı `request_id` için veritabanı tekilliği mi yoksa aynı dosya adına taşıma yarışı mı sınanacak? İlk durumda 4B.1’de hangi çağıranın işlemi sonuçlandıracağını belirtin.

**Severity** Nit
**Affected Scope** 230, 240
**Discrepancy Description & Rationale** K4–K5 ve GA-01 için ilgili tanımlara doğrudan bağlantı eklenmesi okumayı kolaylaştırır.

Rol yönergesini ve `docs/PLAN.md` 202–271 satırlarını okudum. Başka bölümleri incelemedim ve değişiklik yapmadım.
