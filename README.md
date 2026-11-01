# GameVault

Oyun keşfi, kişisel kütüphane, incelemeler ve oyun tercihlerine göre oyuncu karakteri.

Aşama: Keşfet ve oyun detayı PostgreSQL'e bağlı. E-posta/şifreyle kayıt, giriş, kalıcı oturum ve çıkış çalışıyor. Giriş yapan kullanıcı kendi hesap bilgilerini görüntüleyebilir.

Arayüz: React + TypeScript + Vite, React Router ve CSS Modules. Sunucu: FastAPI, SQLAlchemy ve Alembic. Veritabanı: PostgreSQL 18.6 (Docker).

- [Teknik plan](outputs/GameVault_Teknik_Plan.md)
- [Son tasarım kontrolü](outputs/GameVault_Gelistirmeye_Gecis_Kontrolu.md)
- [Figma tasarımı](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl)
- [İlk arayüz adımı ve dosya düzeni](docs/Frontend_Ilk_Adim.md)
- [Sunucu kurulumu, API ve veritabanı](docs/Backend_Ilk_Adim.md)
- [Hesap ve oturum aşaması](docs/Hesap_ve_Oturum.md)

## Bilgisayarında çalıştır

Node.js 24 ve Python 3.11 ile doğrulandı. Bu bilgisayarda ilk kurulum tamamlandı. Docker Desktop açıkken proje klasöründe bir terminalde:

```powershell
docker compose up -d --wait db
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765 --reload
```

İkinci terminalde:

```powershell
npm --prefix frontend run dev
```

Terminalin gösterdiği yerel bağlantıyı aç; varsayılan adres `http://localhost:5173`. [API belgeleri](http://127.0.0.1:8765/docs) sunucu açıkken erişilebilir. Yeni bilgisayarda ilk kurulum için [sunucu notlarını](docs/Backend_Ilk_Adim.md) izle.

## Kontroller

Proje klasöründe, PostgreSQL açıkken:

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

Tarayıcı testleri 8766/5174 portlarında ayrı API ve Vite başlatır; rastgele bir PostgreSQL test şeması oluşturup temizler. 320, 390, 768 ve 1440 px genişliklerde katalog, hesaplar, oturum, konuk uyarıları, klavye ve bağlantı hatası akışlarını denetler.

Başlangıç adresi `/giris`; konuk olarak Keşfet'e geçilebilir. Şifre politikası 15–128 karakterdir. Google girişi, e-posta doğrulama ve şifre yenileme sonraki aşamada eklenecek. Kütüphane/karakter sayfaları üye için başlangıç görünümüyle açılır; oyun kaydetme, puan/inceleme ve yönetici işlemleri henüz kullanıma açık değildir. Örnek oyun puanları/incelemeleri gösterim verisidir. Yayın yapılmadı.

Her geliştirme adımını ayrı bir Git kaydıyla takip edeceğiz. Yerel çalışma dosyaları, bağımlılıklar ve `.env` kapsam dışında tutulur. Örnek ayarlar `.env.example` dosyasındadır; gerçek yerel parola `scripts/prepare_env.py` ile oluşturulur.
