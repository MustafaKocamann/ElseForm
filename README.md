# ElseForm

Davetli katılımcılar Keşfet’te kart bulabilir, özel listelerine kaydedebilir ve bir sonucu kısa notla paylaşabilir. Denemeye fotoğraf eklemek isteğe bağlıdır. Güncel doğrulama sonuçları [proje durumunda](docs/STATUS.md).

## Kart paylaşımı ve taslaklar

**Paylaş** (`/cards/new`) ile tek fotoğraflı bir kart gönderin. Fotoğraftaki bilgiler metinde yoksa en fazla 350 karakterle açıklayın. **Kartlarım** (`/mine`) gönderilerinizi en yeniden başlayarak gösterir. İncelemedeki kartı ve fotoğrafını siz ve [inceleyenler](#i̇nceleme-arşiv-ve-güvenlik-kapatması) görebilir. Kart onaylanana kadar Keşfet’te veya genel detay sayfasında görünmez. Reddedilen kartın gerekçesi **Kartlarım**’da yer alır. Kartı oradan düzeltip yeniden gönderebilir, yayındaki kartınızı arşivleyebilirsiniz.

Tarayıcı izin verirse aynı sekmede ve aynı oturumda bir kartın metnini, kategorisini ve süresini geri getirir. Sayfayı yeniden açtığınızda fotoğrafı seçip açıklama sorusunu tekrar yanıtlayın. Gönderilmemiş deneme notu taslak olarak saklanmaz. Depolama engelliyse formdan ayrılınca son değişiklikleri kaybedebilirsiniz. Silme başarısızsa önceki metin aynı oturumda geri gelebilir.

Gönderim yanıtı kaybolursa açık formdaki bilgileri değiştirmeden tekrar deneyin. Sayfa yeniden açılmışsa tekrar göndermeden önce **Kartlarım**’ı kontrol edin. Taslak eski gönderimin kimliğini veya dosyasını saklamaz.

## İnceleme, arşiv ve güvenlik kapatması

İnceleyen, **İnceleme** (`/review`) ekranında başkalarının bekleyen kartlarını onaylar veya gerekçeyle reddeder. Kendi kartına karar veremez. Bu yüzden **en az iki inceleyen** atayın, tek inceleyenin kendi kartları yayımlanamaz. Arşivlenen kartı yazarı, arşivden önce deneyenler ve inceleyenler salt okunur açabilir. Risk görülürse inceleyen, kart detayındaki **Güvenlik nedeniyle kapat** ile kartı, denemelerini ve fotoğraflarını yazarı dahil herkese kapatır. Kapatma uygulamadan geri alınamaz.

Rolleri yalnız sunucuya erişen işletmen değiştirir. Kişinin önce daveti kabul etmiş olması gerekir. `list` tüm kullanıcıların kimliğini, rolünü ve adını yazar. Değişiklik kişinin sonraki isteğinde geçerli olur, sürmekte olan bir karar tamamlanabilir.

```sh
docker compose exec -T api python -m app.reviewers list
docker compose exec -T api python -m app.reviewers grant <kullanıcı-kimliği>
docker compose exec -T api python -m app.reviewers revoke <kullanıcı-kimliği>
```

**Yayına alma** · Veritabanını yedekleyin. Önce `0004` geçişini uygulayın, ardından API ile web uygulamasını birlikte güncelleyin ve inceleyenleri atayın. Geçiş, `participant` ve `reviewer` dışında bir rol bulursa hiçbir şeyi değiştirmeden durur. Eski yayındaki kartlara onay kaydı eklenmez. Pilottan önce onay kaydı olmayan yayındaki kartları kapatın.

**Geri dönüş** · Yazmayı durdurun ve 4B.4 uygulamasına dönün. Yeni tabloyu ve sütunları koruyun. `0004` geri alınmayı reddeder, çünkü `closed` durumunun kalkması tehlikeli içeriği yeniden açabilir. Arşivlenen, reddedilen ve kapatılan kartlar eski uygulamada gizli kalır.

## Pilot ölçümü

Pilot, üyelerin başkasının fikrini gerçekten deneyip denemediğini 14 gün boyunca ölçer. Üyeler başlangıçta sabitlenir, sonradan katılanlar uygulamayı kullanır ama sayılmaz. Tarayıcı, bir üyenin başka bir üyenin yayındaki kartını ilk açışını kaydeder. Sayım kuralları ve hedefler [SPEC §5](docs/SPEC.md#5-pilot-ölçümü-ve-karar-kuralı) içindedir. Pilotu yalnız sunucuya erişen işletmen başlatır ve raporu yalnız o okur.

**Başlatmadan önce**

1. Aşağıdaki yayına alma adımlarını tamamlayın.
2. 30’dan belirgin biçimde fazla kişinin katıldığını doğrulayın. Hedef 30 aktif kullanıcıdır ve üye listesi sonradan değişmez.
3. Bu sürümden önce katılanlar davet ekranındaki bilgilendirmeyi görmedi. Onlara şunu iletin: “Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek için kaydedilir.”
4. Test hesaplarını belirleyin. Bir kart yalnız yazarı da üyeyse sayılır. Başlangıç kartlarını yazan hesabı dışlarsanız o kartların açılışları ve denemeleri sayılmaz.

**Başlatma** · İlk komut üye olacakların kimliğini, rolünü ve adını, toplamı ve bir kod gösterir, hiçbir şey yazmaz. Listeyi kontrol edip aynı komutu kodla yineleyin. Pilot o anda başlar. Bu arada liste değiştiyse, dışlanan kimlik yoksa veya açık bir pilot varsa komut reddedilir. Başlayan pilot erken bitirilemez. Kimse dışlanmayacaksa `--exclude` yazmayın.

```sh
docker compose exec -T api python -m app.pilot start --exclude <test-hesabı-kimlikleri>
docker compose exec -T api python -m app.pilot start --exclude <test-hesabı-kimlikleri> --confirm <kod>
docker compose exec -T api python -m app.pilot report
```

**Rapor** · En yeni pilotu sayar. Nihai raporu bitişten birkaç dakika sonra alın, çünkü bitişten hemen önce gönderilen bir deneme o sırada hâlâ kaydediliyor olabilir. “Ara sonuç” pilotun sürdüğünü, “Kesinleşmedi” eksik görüntülemeyle bittiğini, “Kesin” eksik görülmeden bittiğini gösterir. Eksik görüntüleme, denemesi olan ama açılış kaydı olmayan kullanıcı ve kart çiftidir. Pilot sürerken üye hâlâ yayındaki kartı yeniden açarsa kayıt tamamlanır. Kart arşivlendikten, kapatıldıktan veya pilot bittikten sonra tamamlanamaz. Kalan her eksiği inceleyip kararınızı pilot sonucuyla birlikte kaydedin.

**Erişim günlüğü** · Yalnız kart okuyan birinin kayıt istekleri başarısız olduysa rapor bunu göremez, aktif kullanıcı sayısı bu yüzden “en az” diye yazılır. Az farkla kaçan bir hedefi kabul etmeden önce iki günlüğe bakın. İlk komut API’nin kaydetmediği istekleri, ikincisi web sunucusunun API’ye ulaştıramadığı istekleri gösterir. 404, sayılmayan bir açılıştır ve tek başına hata değildir. Hiç sunucuya ulaşmayan istek iki günlükte de görünmez.

```sh
docker compose logs api | grep 'PUT /api/me/pilot/views/' | grep -v '" 200'
docker compose logs web | grep 'Failed to proxy'
```

Konteyner yeniden oluşturulunca günlüğü silinir. Pilot sürerken güncelleme yapacaksanız önce iki günlüğü de özel bir yere kaydedin.

**Yayına alma** · Veritabanını yedekleyin. Önce `0005` geçişini uygulayın, ardından API ile web uygulamasını yeniden derleyip birlikte güncelleyin. Geçiş üç yeni tablo ekler, mevcut tablolara dokunmaz. Pilot başlatılmadıkça hiçbir açılış kaydedilmez.

```sh
docker compose build
docker compose run --rm -T api alembic upgrade head
docker compose up -d --wait
```

**Geri dönüş** · 4C uygulamasına dönün ve yeni tabloları koruyun. `0005` geri alınmayı reddeder, çünkü tabloları silmek ölçümü yok eder. Pilot sürerken eski sürümde yapılan açılışlar kaybolur ve rapor bunları yalnız ardından deneme geldiyse gösterir. Bu 14 günde geri dönmekten kaçının. Zorunlu kalırsanız zamanını pilot sonucuyla birlikte kaydedin.

## Yerel kurulum

Docker Compose ve Linux container desteği gerekir. Python 3.13, Node.js 24 ve PostgreSQL 17 serileri yerel geliştirme, imajlar ve CI için ortaktır. Aşağıdaki komutları depo kökünde çalıştırın.

İlk kurulumda [örnek dosyadaki](.env.example) `POSTGRES_PASSWORD` için rastgele bir değer oluşturun. Bu komut mevcut `.env` dosyasını korur. Parolayı Git'e eklemeyin. PostgreSQL parolayı volume ilk kez oluşturulduğunda kullanır.

```sh
python -c "import secrets; open('.env', 'x', encoding='ascii').write('POSTGRES_PASSWORD=' + secrets.token_hex(24) + '\n')"
```

```sh
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
docker compose exec -T api alembic upgrade head
```

[Ana sayfada](http://127.0.0.1:3000) **Bağlantı hazır.** mesajını bekleyin. Tarayıcı [GET /api/health](http://127.0.0.1:3000/api/health) isteğini aynı origin üzerinden gönderir. Next.js isteği FastAPI'ye iletir. PostgreSQL sorgusu başarılıysa API `200 {"status":"ok"}`, bağlantı hatasında `503 {"detail":"unavailable"}` döndürür. PostgreSQL yalnız Compose ağına açıktır.

Oturum açılmadan ana sayfa bağlantı durumunu gösterir. Davet adresi `/invite#<belirteç>` biçimindedir. Belirteç ilk açılışta adresten kaldırılır ve yalnızca açık kabulde kullanılır. Yerel sunucu oturumu en fazla 24 saat sürer. `WEB_ORIGIN` tarayıcının tam adresiyle eşleşmelidir. HTTPS için çerezde Secure etkinleşir. Normal kurulum örnek kart veya davet oluşturmaz.

### Özel fotoğraf deposu

`photos` volume’unu yalnız API, `/app/photos` altında kullanır. Yeni kurulumda imaj UID 10001 için `v1/` oluşturur. Fotoğraf yazma ve bakım yerel Linux dosya sistemi, dizin üzerinde `flock` ve üzerine yazmadan atomik taşıma gerektirir. Aynı depoya erişen tüm yazıcılar aynı PostgreSQL veritabanını ve [servisi](backend/app/services/images.py) kullanmalıdır. `0002` geçişinden sonra `POST /api/cards` bir JPEG, PNG veya WebP alır. Özgün dosya en çok 5.000.000, tüm istek 5.100.000 bayttır. Bekleyen kartı `GET /api/me/cards` ile yalnız yazarı görebilir. [İstek örneği](docs/PLAN.md#4b2--kart-oluşturma-apisi--teknik-plan) için oturum, Origin ve CSRF gerekir.

**Deneme fotoğrafları** için önce hedef veritabanını ve özel depoyu doğrulayın. Yeni yazıcıyı açmadan önce `docker compose exec -T api alembic upgrade head` ile `0003` geçişini uygulayın. `POST /api/cards/{card_id}/trials` fotoğrafsız JSON alır. [Fotoğraflı gönderim](docs/PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) aynı boyut sınırlarıyla `POST /api/cards/{card_id}/trials/with-photo` yolunu kullanır. Kart ve deneme yüklemeleri süreç başına iki yeri paylaşır. Kapasite dolunca 503 ve `Retry-After: 1` döner.

Yanıt kaybolursa aynı UUID, içerik ve özgün dosyayla tekrar gönderin. Belirsiz işlem sonrasında dosyayı elle silmeyin. Fotoğraf kimliğini karşılaştırmayan bir sürüme dönmeden önce **iki deneme yazma yolunu da durdurun**. Sütunları ve dosyaları koruyun. Uyumlu sürümde bağlı görsellerin okunabildiğini ve aynı UUID ile iki rota arasında geçişin her iki yönde 409 verdiğini doğruladıktan sonra yazmayı açın.

**Eski kurulumda ilk bağlamadan önce** yazmayı durdurun. İki tablodaki tüm dolu `photo_key` değerlerini önceki özel dizinin envanteriyle karşılaştırın. Eski kök dosyalarının normal WebP olduğunu ve yedekteki baytlarla eşleştiğini denetleyin. Bağlantı, eksik dosya veya ayrılmış `v1/` alanıyla çakışma varsa geçişi durdurun. Bağlanan volume eski içeriği gizleyebilir. Eski dosyaları aynı adlarla koruyun ve yeni bağlamada baytları tekrar karşılaştırmadan yazmayı açmayın. Geri dönüşte volume’u ve yeni anahtarları okuyabilen sürümü koruyun.

**Bakım** için önce veritabanı ve volume eşleşmesini doğrulayın. Çökme, belirsiz commit veya silme hatası sonrasında sistem yöneticisi `docker compose exec -T api python -m app.services.images cleanup` çalıştırabilir. Bu komut yalnız `v1/` altındaki yönetilen, iki tabloda da karşılığı olmayan normal dosyaları kalıcı olarak siler. Tarama yazıcıları bekletir. Çıktıda silinen ve silinemeyen dosya sayıları bulunur. Komut başarısız olursa erişimi düzelttikten sonra baştan çalıştırın. Süreye göre veya dosya adıyla elle temizlik yapmayın.

Servisleri durdurmak için `docker compose stop` kullanın. Veriler `postgres_data` volume'unda kalır. Web ve API imajları Alpine tabanlıdır. uv, pip ve npm yalnızca derleme sırasında kullanılır. Paket komutlarını yerel geliştirme ortamında çalıştırın.

## Yedekleme ve geri yükleme

Veritabanı ve fotoğraflar birlikte yedeklenmelidir. Yedek özel içerik, oturum özetleri ve katılımcı adları taşır. Depo klasörünün dışında, erişimi sınırlı bir yerde tutun. `<yedek>` yerine o klasörün tam yolunu yazın. Windows’ta PowerShell kullanın.

**Yedekleme** · Önce web ve API durur, böylece iki yedek aynı ana ait olur. Bu sırada uygulama kapalıdır.

```sh
docker compose stop web api
docker compose exec -T db pg_dump -U elseform -Fc -f /tmp/elseform.dump elseform
docker compose cp db:/tmp/elseform.dump <yedek>/elseform.dump
docker compose run --rm --no-deps --user 0 -v "<yedek>:/yedek" api tar -cf /yedek/photos.tar -C /app/photos .
docker compose up -d --wait
```

**Geri yükleme** · Yalnız boş volume’ları olan ayrı bir projede çalıştırın, tercihen başka bir makinede. Aynı makinede kurulu uygulama 3000 ve 8000 portlarını kullanır. Yedeği alan sürümün kodunu ve aynı `WEB_ORIGIN` değerini kullanın. Mevcut veritabanının üzerine geri yüklemeyin.

```sh
docker compose -p elseform-restore up -d --wait db
docker compose -p elseform-restore cp <yedek>/elseform.dump db:/tmp/elseform.dump
docker compose -p elseform-restore exec -T db pg_restore -U elseform -d elseform --exit-on-error /tmp/elseform.dump
docker compose -p elseform-restore run --rm --no-deps --user 0 -v "<yedek>:/yedek" api tar -xpf /yedek/photos.tar -C /app/photos
docker compose -p elseform-restore up -d --wait
docker compose -p elseform-restore exec -T api alembic check
```

Ardından iki hesapla kartları, fotoğrafları ve özel listeleri açın. Yedekteki oturumlar süreleri dolana kadar geçerlidir. Son provanın sonucu [pilot hazırlık kaydında](docs/PILOT_READINESS.md#yetki-geçiş-ve-geri-yükleme).

## Geliştirme ve kontroller

### Backend

`backend/` dizininde uv 0.11.16 ile çalıştırın. pytest, Testcontainers üzerinden ayrı ve geçici PostgreSQL başlatır. Docker açık olmalıdır. Fotoğraf testinde pytest ayrıca rastgele adlı ayrı bir Compose projesi, geçici bir yerel port ve özel test volume’u kullanır. Linux senaryoları API imajında standart girdiden çalışır. Test sonunda yalnız o projenin verileri kaldırılır. FastAPI TestClient, HTTPX 2 kullanır. Alembic hem boş veritabanında hem eski kart içeren `0001` üzerinde denenir ve sonuç modellerle karşılaştırılır.

```sh
uv lock --check
uv sync --frozen
uv run ruff check .
uv run ruff format --check .
uv run ty check
uv run pytest
uv audit --locked --ignore-until-fixed GHSA-rr9w-vmjp-9cg9
```

Denetim komutundaki tek istisnanın gerekçesi [güvenlik politikasında](SECURITY.md#i̇stisnalar).

Windows’ta pytest ortak geçici dizini için `WinError 5` alırsanız PowerShell’de `uv run pytest --basetemp (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))` çalıştırın. pytest hedef dizini temizlediği için her koşuda yeni bir yol kullanın.

### Web

Playwright için depo kökünde [ayrı test ortamını](compose.e2e.yaml) başlatın. PostgreSQL geçici bellekte çalışır. Test API’si iki örnek WebP dosyasını salt okunur bağlar. Gerçek yüklemeleri sınamak için `/app/photos/v1` test konteynerinin yazılabilir katmanında kalır. Normal kurulumun veritabanı ve fotoğraf volume’u kullanılmaz.

Farklı bir Compose proje adı kullanırsanız Playwright’ı çalıştırdığınız kabukta `ELSEFORM_E2E_API_CONTAINER` değerini aynı test ortamının API konteyner adına ayarlayın. Davet üretimi varsayılan olarak `elseform-e2e-api-1` içinde çalışır.

```sh
docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml up --build -d --wait
docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml exec -T api alembic upgrade head
```

Manuel deneme için `docker exec elseform-e2e-api-1 python -m tests.seed` komutunun verdiği tek kullanımlık değeri `http://127.0.0.1:3105/invite#` sonuna ekleyin. Playwright kendi davetlerini oluşturur. Test ortamını `docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml stop` ile durdurunca geçici veritabanı silinir. Yüklenen dosyalar API konteyneri kaldırılana kadar kalabilir. Yeniden başlatınca migration’ı tekrar çalıştırın.

Tam Playwright koşusunu tek başına çalıştırın. Aynı anda süren imaj taraması veya derleme, Docker üzerinden davet üretimini bir dakikadan uzun bekletip testlerin süresini aşabilir. Playwright işçi sayısını çekirdek sayısına göre seçer. 8 GB bellekli bir makinede `npm run test:e2e -- --workers=2` kullanın. Bellek darken daha çok işçi 30 saniyelik sınırı aşabiliyor. İnceleme kuyruğu her koşuda uzadığı için yeni koşudan önce test ortamını sıfırlayın.

`frontend/` dizininde Node.js 24 ve npm kullanın. Font aktarımını ölçmek için üretim derlemesini kullanın.

```sh
npm ci
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
npm audit
npx playwright install chromium --only-shell
npm run test:e2e
```

Yerel web geliştirmesi için kökte `docker compose stop web` çalıştırıp `frontend/` içinde `npm run dev` başlatın. İstemci aynı `/api` yolunu kullanır. Next.js yerelde `http://127.0.0.1:8000`, Docker derlemesinde `http://api:8000` hedefine yönlendirir.

## Pull request kontrolleri

[GitHub Actions](.github/workflows/ci.yml) her PR'da Gitleaks çalıştırır. [Yol seçimi](.github/ci.py) paket kontrollerini ve Compose, Alembic, Playwright ve Trivy işini belirler. API kodu değişirse iki paket de doğrulanır. Trivy, API ve web imajlarında yüksek veya kritik önem dereceli bulgu saptarsa iş başarısız olur. [Dependabot](.github/dependabot.yml) haftalık kontrol için yapılandırılmıştır.

Depo kökünde `python -m unittest discover -s .github` ile iş seçimini ve sonuç kontrolünü, `node --test .claude/hooks/hooks.test.mjs` ile ajan hook’larını sınayın. CI ikisini de her PR’da çalıştırır. **CI result** beklenen bir iş eksikse, atlanırsa veya başarısız olursa hata verir. Birleştirmeyi engellemesi için bu kontrolün GitHub dal kuralında zorunlu olması gerekir.
