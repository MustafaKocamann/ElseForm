# ElseForm

[Faz 2](docs/PLAN.md) ana sayfası sistemin açık veya koyu temasını izler. Keşfet ekranında **Yenile** ile Next.js, FastAPI ve PostgreSQL bağlantısını yeniden kontrol edebilirsiniz. Kart akışı ve diğer bölümler sonraki fazlarda açılacak. Güncel doğrulama sonuçları [proje durumunda](docs/STATUS.md).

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

Servisleri durdurmak için `docker compose stop` kullanın. Veriler `postgres_data` volume'unda kalır. Web ve API imajları Alpine tabanlıdır. uv, pip ve npm yalnızca derleme sırasında kullanılır. Paket komutlarını yerel geliştirme ortamında çalıştırın.

## Geliştirme ve kontroller

### Backend

`backend/` dizininde uv 0.11.16 ile çalıştırın. pytest, Testcontainers üzerinden ayrı ve geçici PostgreSQL başlatır. Docker açık olmalıdır. FastAPI TestClient, HTTPX 2 kullanır. Alembic'in çalıştığını boş veritabanında sınarız. Henüz uygulama tablosu veya önceki şema yoktur.

```sh
uv lock --check
uv sync --frozen
uv run ruff check .
uv run ruff format --check .
uv run ty check
uv run pytest
uv audit --locked
```

### Web

`frontend/` dizininde Node.js 24 ve npm kullanın. Playwright testleri çalışan Compose servislerine bağlanır. Font aktarımını ölçmek için üretim derlemesini kullanın. Testler varsayılan olarak `http://127.0.0.1:3000` adresini kullanır. Farklı bir yerel adres için `PLAYWRIGHT_BASE_URL` ayarlanabilir.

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
