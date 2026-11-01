# PostgreSQL ve oyun API'si

1 Kasım 2026

Bu belge katalog API'sinin ilk teslim kaydıdır. Güncel hesap ve oturum uçları ile test yalıtımı [hesap notlarında](Hesap_ve_Oturum.md) açıklanır.

Keşfet ve oyun detayı artık FastAPI üzerinden PostgreSQL'den yükleniyor. Frontend'de oyun verisi veya bağlantı kesildiğinde devreye giren sabit katalog bulunmuyor.

Kilitli alan uyarısı da beyaz zemin, koyu yazı ve altta turuncu çizgiyle güncellendi. Aynı okunaklı yüzey bağlantı hatalarında kullanılıyor.

## Yeni bilgisayarda ilk kurulum

Gerekenler: Node.js, Python 3.11+ ve çalışan Docker Desktop. Aşağıdaki PowerShell komutları proje kökünde çalıştırılır:

```powershell
python scripts/prepare_env.py
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.lock -e "backend[test]"
npm --prefix frontend ci
docker compose up -d --wait db
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
backend/.venv/Scripts/python.exe -m app.seed
```

`prepare_env.py` yalnızca `.env` yoksa rastgele yerel parola oluşturur; mevcut ayarları değiştirmez. Parola Git'e eklenmez veya terminale yazdırılmaz. `.env.example` yalnızca ayar adlarını gösterir. PostgreSQL sadece `127.0.0.1:5433` üzerinden erişilebilir; veriler Docker'ın `gamevault_postgres_data` volume'ünde saklanır.

Tarayıcı testleri ilk kez kurulurken:

```powershell
cd frontend
npx playwright install chromium
```

macOS/Linux'ta Python komutlarında `backend/.venv/Scripts/python.exe` yerine `backend/.venv/bin/python` kullanılır.

## Günlük çalıştırma

Docker Desktop açıkken bir terminalde, proje kökünden:

```powershell
docker compose up -d --wait db
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765 --reload
```

İkinci terminalde:

```powershell
npm --prefix frontend run dev
```

- Arayüz: terminaldeki adres; varsayılan `http://localhost:5173`.
- [API belgeleri](http://127.0.0.1:8765/docs).
- [Bağlantı kontrolü](http://127.0.0.1:8765/api/health).

Vite, `/api` isteklerini yerel API'ye aktarır. API bu projeye ayrılan 8765 portunu kullanır. Sunucuları kapatmak için ilgili terminalde Ctrl+C kullanılır. `docker compose stop db` veritabanını durdurur ve verileri korur.

## API

| GET yolu | Sonuç |
|---|---|
| `/api/health` | PostgreSQL bağlantı kontrolü |
| `/api/catalog/options` | Aktif oyunlara ait türler ve platformlar |
| `/api/games` | Sayfalı oyun listesi: `items`, `total`, `limit`, `offset` |
| `/api/games/featured` | Öne çıkan oyun; yoksa `null` |
| `/api/games/{slug}` | Seçilen oyunun detayları; bulunamazsa 404 |

Liste parametreleri: `q`, `genre`, `platform`, `sort=popular|rating|name`, `limit=1..100`, `offset>=0`. Filtreler birlikte uygulanır; sıralamalarda slug ile kararlı sıra korunur. Arama, Türkçe/İngilizce harf farklarını ve aksanları normalleştirir. `%` ve `_` aramaya joker olarak değil gerçek karakter olarak girer. Arayüzde sayfa başına 24 kayıt gösterilir; filtre değişince ilk sayfaya dönülür.

Arşivlenmiş oyunlar herkese açık liste, detay, filtre seçenekleri ve haftanın keşfinde görünmez; kayıtları silinmez. Bu aşamada herkese açık yazma ucu yoktur. Yönetici işlemleri, yetki kontrolüyle ileride eklenecek.

## Veri ve migration

- `games`, `genres`, `platforms`, `tags` ve üç ilişki tablosu ilk migration ile oluşturulur.
- Slug benzersizliği, puan aralığı ve ilişki tekrarları veritabanında korunur.
- `app.seed` eksik örnek oyunları ekler; tekrar çalışması mevcut düzenlemeleri veya arşiv durumunu değiştirmez.
- Örnek veriler `backend/app/fixtures/games.json` içindedir. Puan ve inceleme önizlemeleri kurgusal gösterim verileridir. Gerçek hesaplar/incelemeler sonraki aşamada ayrı kayıtlarla modellenir.
- Yeni tablo değişikliğinde Alembic revision oluşturulur; uygulama açılışında tablo/veri sıfırlanmaz.

## Arayüz davranışı

Gerçek istek beklenirken yükleniyor görünümü, başarısız olduğunda yeniden deneme eylemi gösterilir. Detayda 404 ile bağlantı hatası ayrılır. Yeni arama/filtre geldiğinde eski istek iptal edilir; geç gelen sonuç önceki seçimi ekrana taşımaz. İstek zaman aşımı 10 saniyedir. Oyun ve kapak seçimleri API yanıtından gelir.

## Kontroller

Proje kökünde, PostgreSQL açıkken:

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini check
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

Backend testleri her senaryoda rastgele adlandırılmış ayrı PostgreSQL şeması oluşturur ve yalnızca o şemayı temizler. Uygulamanın asıl tablolarına dokunmaz. Tarayıcı testleri gerçek API bağlantısını kullanır; bağlantı hatası testleri yalnızca ilgili tarayıcı isteğini keser veya 503 ile yanıtlar.

İlk teslim sonucu: 9 PostgreSQL/API testi, 35 Chromium tarayıcı senaryosu ve üretim derlemesi başarılı. Mobil filtre penceresi testi masaüstünde uygulanmadığından 1 senaryo atlanır. Alembic model–migration karşılaştırmasında yeni işlem bulunmadı. Beyaz uyarı ve bağlantı hatası görünümleri mobil ekran görüntülerinden ayrıca incelendi.

## Resmî kaynaklar

- [FastAPI SQL veritabanları](https://fastapi.tiangolo.com/tutorial/sql-databases/)
- [SQLAlchemy 2.0 ORM](https://docs.sqlalchemy.org/en/20/orm/quickstart.html)
- [Alembic migration rehberi](https://alembic.sqlalchemy.org/en/latest/tutorial.html)
- [PostgreSQL resmî Docker imajı ve sürüme uygun veri dizini](https://hub.docker.com/_/postgres)
