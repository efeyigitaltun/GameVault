# GameVault

Oyun keşfi, kişisel kütüphane, incelemeler ve oyun tercihlerine göre oyuncu karakteri.

İlk deneme yayını: **[GameVault](https://gamevault-ef.onrender.com)**. [Canlı kontrol sonuçları ve kalan işler](docs/Canli_Yayin.md).

Aşama: Keşfet ve oyun detayı PostgreSQL'e bağlı. Kayıt, giriş ve kalıcı oturumun yanında kişisel kütüphane, oyun durumları, puan verme ve inceleme yazma/düzenleme/silme çalışıyor. Profil gerçek oyun istatistiklerini gösteriyor; görünen ad ve biyografi düzenlenebiliyor. Oyuncu karakteri, kullanıcının puanlarından dayanak oyunları gösteren bir tercih özeti çıkarıyor.

İsteğe bağlı Gemini yorumu eklendi: tüm oyun puanları JSON olarak sunucudan gönderilir, doğrulanan son yanıt özel olarak saklanır. Yerel anahtarla Gemini 3.5 Flash-Lite üzerinden örnek puanlarla canlı JSON yanıtı doğrulandı. Kullanıcının kendi yorumunu başlatması için en az 3 farklı oyun puanı gerekir. Otomatik testler gerçek sağlayıcı çağrısı yapmaz.

Arayüz: React + TypeScript + Vite, React Router ve CSS Modules. Sunucu: FastAPI, SQLAlchemy ve Alembic. Veritabanı: PostgreSQL 18.6 (Docker).

- [Teknik plan](outputs/GameVault_Teknik_Plan.md)
- [Son tasarım kontrolü](outputs/GameVault_Gelistirmeye_Gecis_Kontrolu.md)
- [Figma tasarımı](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl)
- [İlk arayüz adımı ve dosya düzeni](docs/Frontend_Ilk_Adim.md)
- [Sunucu kurulumu, API ve veritabanı](docs/Backend_Ilk_Adim.md)
- [Hesap ve oturum aşaması](docs/Hesap_ve_Oturum.md)
- [Şifre yenileme ve yerel test posta kutusu](docs/Sifre_Yenileme.md)
- [Gerçek e-posta kurulumu ve bağlantı kontrolü](docs/Gercek_Eposta_Kurulumu.md)
- [Resend deneme hesabı ve yerel bağlantı dosyası](docs/Resend_Deneme_Kurulumu.md)
- [Alan adı ve doğrulanmış e-posta göndericisine geçiş](docs/Alan_Adi_ve_Eposta.md)
- [Docker yayın paketi ve yedekleme](docs/Yayin_Hazirligi.md)
- [Ücretsiz deneme yayını: Render + Neon](docs/Render_Neon_Kurulumu.md)
- [Neon bağlantısı ve tamamlanan veri aktarımı](docs/Neon_Veri_Aktarimi.md)
- [Render'da kullanıcı adresi ve istek sınırları](docs/Istek_Sinirlari.md)
- [Canlı Neon yedeği ve geri açma kontrolü](docs/Neon_Yedekleme.md)
- [Otomatik şifreli yedek ve GitHub etkinleştirmesi](docs/Otomatik_Sifreli_Yedekleme.md)
- [E-posta doğrulama](docs/Eposta_Dogrulama.md)
- [Google ile giriş ve hesap bağlama kurulumu](docs/Google_Giris.md)
- [Kütüphane ve incelemeler](docs/Kutuphane_ve_Incelemeler.md)
- [Oyuncu karakteri ve hesaplama kuralları](docs/Oyuncu_Karakteri.md)
- [Gemini anahtarı ve yapay zekâ yorumu](docs/Gemini_Kurulumu.md)
- [Profil düzenleme](docs/Profil_Duzenleme.md)
- [Yönetici paneli ve ilk yönetici ataması](docs/Yonetici_Paneli.md)
- [Oyun kapağı yükleme](docs/Oyun_Kapagi_Yukleme.md)
- [Hazır avatarlar ve fotoğraf yükleme](docs/Avatar_ve_Fotograf.md)
- [Gizlilik ve paylaşılan profil](docs/Gizlilik_ve_Paylasilan_Profil.md)

## Bilgisayarında çalıştır

Node.js 24 ve Python 3.11 ile doğrulandı. Bu bilgisayarda ilk kurulum tamamlandı. Docker Desktop açıkken proje klasöründe bir terminalde:

```powershell
docker compose --profile mail up -d --wait db mailpit
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765 --reload
```

Yeni kurulumda yerel test posta kutusu için `backend/.venv/Scripts/python.exe scripts/prepare_mail_env.py` kullanılabilir. Test kutusu `http://127.0.0.1:8025` adresindedir. Bu bilgisayarda Resend aktiftir; gerçek mesaj teslimi ve şifre yenileme kullanıcı tarafından doğrulandı. Mevcut Resend ayarlarının üzerine yerel posta ayarı yazma. Gönderim şimdilik yapılandırılan kendi deneme adresiyle sınırlıdır.

İkinci terminalde:

```powershell
npm --prefix frontend run dev
```

Tarayıcıda `http://127.0.0.1:5173` adresini aç. Google kurulumu bu sabit origin ve `/api/auth/google/callback` dönüş adresini kullanır; `localhost` ile karıştırma. [API belgeleri](http://127.0.0.1:8765/docs) sunucu açıkken erişilebilir. Yeni bilgisayarda ilk kurulum için [sunucu notlarını](docs/Backend_Ilk_Adim.md) izle.

## Kontroller

Proje klasöründe, PostgreSQL açıkken:

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q --tb=short
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

Tarayıcı testleri 8766/5174 portlarında ayrı API ve Vite başlatır; rastgele bir PostgreSQL test şeması oluşturup temizler. 320, 390, 768 ve 1440 px genişliklerde katalog, hesaplar, oturum, kütüphane, inceleme, konuk uyarıları, klavye ve bağlantı hatası akışlarını denetler. Puanlama testleri katalog sıralama testlerinden sonra çalışır; kayıt denemesi sınırını değiştirmeden aynı test hesabını farklı ekranlarda yeniden kullanır.

Başlangıç adresi `/`: oyun menüsü, oturumu olan kullanıcıya açık bölümleri ve kullanıcı adını; konuk kullanıcıya kilitli kişisel bölümleri gösterir. Konuk Keşfet'e bastığında giriş ekranına geçer; isterse oradan konuk olarak devam eder. Kayıt sonrası başarı bildirimi gösterilir ve giriş ayrıca yapılır. Şifre politikası 15–128 karakterdir. Profilde hazır avatar veya kırpılabilen fotoğraf kaydedilebilir. Profil/kütüphane paylaşımı varsayılan olarak kapalıdır; kullanıcı ayrı ayrı açabilir. `/oyuncu/{username}` görünümü gizliliği sunucuda uygular; e-posta ve oyuncu karakteri/Gemini yorumu kişisel kalır. `/yonetim` panelinde yönetici oyun ekleyebilir, düzenleyebilir, haftanın keşfini seçebilir ve arşivleyebilir; kullanıcı geçmişi korunur. İlk yönetici ataması açık yerel komutla yapılır. Yönetici oyun kapağını dosya yükleyerek önizleyebilir; kapak ve oyun bilgileri birlikte kaydedilir. Şifre yenileme, tek kullanımlık e-posta bağlantısı ve yerel Mailpit kutusuyla çalışır. E-posta doğrulama, kayıt sonrası ve Profil üzerinden istenen 24 saatlik tek kullanımlık bağlantıyla çalışır. Google girişi ve Profil’den Google hesabını bağlama kodu/testleri hazırdır; Google istemci bilgileri yerel ayarlara eklenmiş ve Google ile giriş kullanıcı tarafından doğrulanmıştır. Oyuncu karakteri en az 3 farklı oyun puanından sonra, 4–5 yıldız verilen oyunların tür/tema/etiketleri üzerinden açıklanabilir tercih ipuçları gösterir; puan değişince yeniden hesaplanır. Gerçek oyuncu puanları örnek puanlardan ayrı hesaplanır; örnek incelemeler açıkça etiketlenir. İlk deneme yayını https://gamevault-ef.onrender.com adresinde açık; Google girişi, canlı e-posta teslimi, şifre yenileme ve yeni şifreyle giriş kullanıcı tarafından doğrulandı.

Her geliştirme adımını ayrı bir Git kaydıyla takip edeceğiz. Yerel çalışma dosyaları, bağımlılıklar ve `.env` kapsam dışında tutulur. Örnek ayarlar `.env.example` dosyasındadır; gerçek yerel parola `scripts/prepare_env.py` ile oluşturulur.
