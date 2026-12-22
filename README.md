# ElseForm

[Faz 3](docs/PLAN.md) ile davetli katılımcı Keşfet’te kart bulabilir, özel listesine kaydedebilir ve aynı kartta deneme paylaşabilir. 4B.2 ile API tek fotoğraflı kart gönderimini destekler. Form ekranı ve inceleme sonraki paketlerdedir. Güncel doğrulama sonuçları [proje durumunda](docs/STATUS.md).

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
uv audit --locked
```

Windows’ta pytest ortak geçici dizini için `WinError 5` alırsanız PowerShell’de `uv run pytest --basetemp (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))` çalıştırın. pytest hedef dizini temizlediği için her koşuda yeni bir yol kullanın.

### Web

Playwright için depo kökünde [ayrı test ortamını](compose.e2e.yaml) başlatın. PostgreSQL geçici bellekte çalışır. Testler normal kurulumdaki veritabanına bağlanmaz. Yalnız test API’si sentetik kartları ve görselleri salt okunur bağlar.

Farklı bir Compose proje adı kullanırsanız Playwright’ı çalıştırdığınız kabukta `ELSEFORM_E2E_API_CONTAINER` değerini aynı test ortamının API konteyner adına ayarlayın. Davet üretimi varsayılan olarak `elseform-e2e-api-1` içinde çalışır.

```sh
docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml up --build -d --wait
docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml exec -T api alembic upgrade head
```

Manuel deneme için `docker exec elseform-e2e-api-1 python -m tests.seed` komutunun verdiği tek kullanımlık değeri `http://127.0.0.1:3105/invite#` sonuna ekleyin. Playwright kendi davetlerini oluşturur. Test ortamını `docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml stop` ile durdurunca test verileri silinir. Yeniden başlatınca migration’ı tekrar çalıştırın.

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

Depo kökünde `python -m unittest discover -s .github` ile iş seçimini ve sonuç kontrolünü sınayın. **CI result** beklenen bir iş eksikse, atlanırsa veya başarısız olursa hata verir. Birleştirmeyi engellemesi için bu kontrolün GitHub dal kuralında zorunlu olması gerekir.
