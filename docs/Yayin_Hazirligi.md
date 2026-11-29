# Yayın hazırlığı

29 Kasım 2026. Uygulama henüz internete yayımlanmadı. Bu adım, mevcut React + FastAPI + PostgreSQL yapısını aynı sunucuda çalıştırabilecek Docker paketini hazırlar.

## Paket nasıl çalışıyor?

- Caddy, hazırlanmış arayüz dosyalarını sunar ve `/api` isteklerini FastAPI'ye iletir.
- PostgreSQL hazır olduktan sonra veritabanı güncellemeleri çalışır. Bu işlem başarılı olmadan API başlamaz.
- Veritabanı ve API için dışarı açılan port yoktur. Dış bağlantı Caddy üzerinden yapılır.
- Veritabanı, HTTPS sertifikaları ve Caddy ayarları ayrı kalıcı Docker birimlerinde tutulur. API ayrı yetkisiz kullanıcıyla ve salt okunur dosya sistemiyle çalışır.
- Gerçek `.env`, anahtarlar, yerel veriler ve test sunucusu imajlara kopyalanmaz. Uygulamanın ihtiyaç duyduğu ayarlar çalışma anında verilir.

Dosyalar: `compose.production.yaml`, `backend/Dockerfile`, `deploy/Dockerfile.web`, `deploy/Caddyfile`, `.env.production.example`.

## Sunucuya geçince uygulanacak sıra

1. Docker çalıştırabilen sunucu ve alan adı netleştirilecek. Bu paketin herhangi bir ücretsiz barındırma hizmetine uygunluğu henüz doğrulanmadı.
2. `.env.production.example`, özel `.env.production` dosyasına kopyalanacak. Gerçek veritabanı parolası ve gerekli hizmet ayarları bu dosyaya yazılacak; dosya Git'e eklenmeyecek. Linux sunucuda dosya izni `chmod 600 .env.production` olacak.
3. `PUBLIC_APP_URL=https://gercek-alan-adi`, `SITE_ADDRESS=gercek-alan-adi`, `APP_ENV=production`, `AUTH_COOKIE_SECURE=true` ayarlanacak. `SITE_ADDRESS` protokol veya yol içermez. Dışarı açılacak sunucuda `BIND_ADDRESS=0.0.0.0`, HTTP portu 80 ve HTTPS portu 443 kullanılacak.
4. İmajlar hazırlanacak, ardından hizmetler başlatılacak:

```powershell
docker compose --env-file .env.production -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.production.yaml build api web
docker compose --env-file .env.production -f compose.production.yaml up -d --wait
```

`build api web` ilk çalıştırmada gereklidir; güncelleme hizmeti aynı API imajını kullanır. Kaynak kodu değiştiğinde yeniden build yapılır. Bu komutlar mevcut geliştirme ortamından ayrı `gamevault-production` projesini kullanır. İlk çalıştırma boş veritabanı oluşturur; bilgisayardaki kayıtları veya örnek oyunları kendiliğinden taşımaz.

Alan adının DNS'i sunucuya yönlendirilmeden ve 80/443 portlarına erişim sağlanmadan gerçek HTTPS kontrolü tamamlanamaz. İlk taşımada mevcut verilerin alınması mı yoksa boş başlangıç mı yapılacağı ayrıca kararlaştırılacak. Yönetici ataması açık yönetici komutuyla yapılır; kullanıcılar otomatik yönetici olmaz.

Google Cloud'a yeni yayın adresinin callback'i (`https://gercek-alan-adi/api/auth/google/callback`) ve gerekli origin eklenecek. Resend'de gönderici alan adı doğrulanacak. Deneme alıcısı sınırı ancak bu hazırlık tamamlanıp çoklu kullanıcı gönderimi açılırken kaldırılacak.

## Yerel yayın denemesi

Önce imajları yukarıdaki build komutuyla oluştur. Gerçek üretim ayarları henüz yoksa, yayın öncesi build için `.env.production.example` dosyası kullanılabilir; örnek değerlerle gerçek yayın başlatılmaz. Sonra:

```powershell
backend/.venv/Scripts/python.exe -X utf8 scripts/check_release.py
```

Komut rastgele isimli ayrı bir Docker projesi ve geçici bağlantı noktaları kullanır. Gerçek Google/Gemini/SMTP anahtarlarını kullanmaz. Deneme sonunda yalnızca kendi oluşturduğu konteynerleri ve birimleri kaldırır. Mevcut `gamevault` geliştirme ortamına dokunmaz.

Kontroller: doğrudan sayfa açılışı, bulunamayan API/dosya, kayıt sonrası oturum açılmaması, giriş, farklı kaynaktan isteğin reddi, yönetici kapak yükleme, görsel güvenlik başlığı, yükleme boyutu sınırı, puan/kütüphane kaydı, veritabanı yeniden başlatıldığında verilerin korunması, API kapalıyken Google callback değerlerinin Caddy günlüğüne yazılmaması ve yedeğin yeni geçici veritabanına geri yüklenmesi.

Bu deneme yerel HTTP kullanır. Gerçek alan adı, HTTPS sertifikası, Secure oturum çereziyle canlı giriş ve dışarıdan Google/e-posta dönüşleri yayın ortamında ayrıca doğrulanacak.

## Yedekleme

Çalışan yerel veritabanını yedeklemek ve yedeği yeni geçici veritabanında açıp kontrol etmek için:

```powershell
backend/.venv/Scripts/python.exe -X utf8 scripts/database_backup.py --verify-restore
```

Yayın ortamında Python 3.11+ ile:

```powershell
python scripts/database_backup.py --compose-file compose.production.yaml --env-file .env.production --verify-restore
```

Çıktı `work/backups/` altında özel `.dump` dosyasıdır. Uygulamanın `public` şemasını içerir; test şemaları alınmaz. Avatar ve oyun kapakları veritabanında saklandığı için bu yedeğe dahildir. Geri yükleme kontrolü, yalnızca o çalıştırmanın oluşturduğu `restore_check_...` veritabanında yapılır; asıl veritabanının üzerine yazılmaz. Kontrol, arşivin açılmasını ve migration kaydının okunmasını doğrular; bütün kayıtların birebir karşılaştırılması yapılmaz.

Yedekler kullanıcı verisi ve oturum bilgileri içerir; paylaşılmaz ve Git'e eklenmez. Mevcut araç elle çalıştırılır. Zamanlanmış yedek, şifreli ayrı sunucuda kopya, saklama süresi ve gerçek arıza sonrası geri dönüş prosedürü sonraki işlerdir. Caddy sertifika birimleri ve özel ortam ayarları bu veritabanı yedeğinin içinde değildir. Hizmetleri normal durdururken `down --volumes` kullanılmaz; bu seçenek kalıcı verileri siler.

## Tamamlananlar ve sıradaki adım

- Kullanıcı gerçek Resend mesajını aldı ve şifre yenileme bağlantısıyla işlemi tamamladığını doğruladı. Gönderim hâlâ yalnızca kendi deneme adresiyle sınırlı.
- İki Docker imajı başarıyla hazırlandı. Yukarıdaki izole yayın akışı geçti; deneme konteynerleri ve birimleri kaldırıldı. Yedek aracının hata/temizlik davranışları için 5 test geçti. Mevcut gerçek veritabanı ayrıca yedeklendi ve yeni geçici veritabanına geri açılarak migration kaydı doğrulandı. Son özel yedek: `work/backups/gamevault-20261129T103713Z-5b916dc5.dump`. Uygulama kodu değişmediği için eski bütün sunucu/tarayıcı test paketi bu adımda yeniden çalıştırılmadı.
- Alan adı alınmadı; GitHub Education onayı bekleniyor. `gamevault-ef.me` yalnızca aday isim.
- Ücretsiz ilk deneme yayını için Render + Neon önerildi ve tek servisli paket hazırlandı. Kullanıcının Render hesabı olabilir, Neon hesabı henüz yok. [Güncel kurulum adımları](Render_Neon_Kurulumu.md). Buradaki Caddy + Compose paketi kendi Docker sunucumuz için alternatif olarak korunur; Render'a Compose dosyası yüklenmez.

Kurgu için başvurular: [Docker başlatma sırası](https://docs.docker.com/compose/how-tos/startup-order/), [Caddy SPA ve API yönlendirmesi](https://caddyserver.com/docs/caddyfile/patterns).
