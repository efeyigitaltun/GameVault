# İlk deneme yayını: Render + Neon

29 Kasım 2026. Arayüz ve API tek Render web servisinde, PostgreSQL veritabanı Neon'da. FastAPI, React ve mevcut hesap/kütüphane yapısı korunur. Kullanıcı Neon projesini oluşturdu ve özel bağlantıyı kaydetti. Sertifika/alan adı doğrulamalı bağlantı geçti; kullanıcının açık seçimiyle mevcut veriler Neon'a taşındı. İlk deneme yayını artık **https://gamevault-ef.onrender.com** adresinde açık. [Aktarım kaydı](Neon_Veri_Aktarimi.md), [güncel canlı kontroller](Canli_Yayin.md).

## Neden bu seçenek?

Render ücretsiz servisi 15 dakika trafik almayınca uyur; sonraki açılış yaklaşık bir dakika sürebilir. Kendi ücretsiz PostgreSQL'i 30 gün sonra sona erer. SMTP portları da ücretsiz serviste kapalıdır. Bu nedenle uygulama için Render, veriler için Neon ve posta için Resend HTTPS API kullanıyoruz. Bu bir deneme/sunum yayınıdır; sürekli açık kalma garantisi yoktur. [Render ücretsiz plan sınırları](https://render.com/docs/free).

Neon Free, süre sınırı ve kredi kartı gerektirmeden kullanılabilir. Şu an proje başına 1 GB depolama ve aylık 100 CU-saat içerir; 5 dakika boşta kalınca işlem gücü uyur. Kota sınırsız değildir. Avatarlar ve kapaklar da aynı veritabanında yer tutar. [Neon fiyatlandırması](https://neon.com/pricing).

Kota dolduğunda hizmet kısıtlanabilir. Ücretli plana otomatik geçiş veya kart ekleme bu kurulumun parçası değildir. Kendi alan adını beklemeden Render'ın verdiği HTTPS `onrender.com` adresiyle deneme yapılabilir. [Render web servisleri](https://render.com/docs/web-services).

## Şimdi yapılacak kullanıcı adımı

1. [Neon](https://console.neon.tech) üzerinde GitHub hesabınla giriş yap veya hesap aç.
2. Ücretsiz planla `GameVault` projesini oluştur. Seçenek varsa PostgreSQL **18**, sağlayıcı **AWS**, bölge **Europe / Frankfurt** seç. Ekranda 18 yoksa başka sürüme geçmeden önce durumu bildir.
3. Connect bölümündeki bağlantı bilgisi parola içerir; sohbete veya ekran görüntüsüne ekleme. Sonraki adımda özel `.env.hosting` dosyasındaki `DATABASE_URL` alanına kaydedilecek. Bu küçük tek servisli kurulum için Connection pooling kapalı doğrudan bağlantı kullanılacak. `sslmode` ve `channel_binding` seçenekleri korunacak; mümkünse `sslmode=verify-full` kullanılacak.
4. [Render](https://dashboard.render.com) hesabına giriş yapabildiğini kontrol et. Şimdilik ayrıca Render PostgreSQL oluşturma ve Deploy başlatma.

Neon bağlantısını nasıl aldığın: [Resmî bağlantı rehberi](https://neon.com/docs/connect/connect-from-any-app). Bölge seçimi: [Neon bölgeleri](https://neon.com/docs/introduction/regions/).

## Kodda hazırlananlar

- `deploy/Dockerfile.hosted`, React'i derleyip FastAPI ile aynı imaja koyar. Tek sunucu işlemi çalışır; yönetilen platformun verdiği `PORT` kullanılır.
- `app.hosted_start` başlangıçta migration'ları uygular. Başarısız olursa API başlamaz. Veritabanındaki kilit, çakışan başlangıçların aynı anda migration çalıştırmasını engeller. Örnek veri eklenmez, kullanıcı yönetici yapılmaz.
- `app.hosted_web` sayfa yenileme ve doğrudan `/profil` gibi adreslere girişte React'i açar. Bilinmeyen API ve eksik görseller gerçek 404 döndürür; gizli dosyalar sunulmaz. Tarayıcı güvenlik başlıkları eklenir; API'nin daha sıkı görsel başlıkları korunur.
- `DATABASE_URL`, PostgreSQL bağlantısını güvenli ayarlardan alır; yerel bağlantı alanları eski şekilde çalışmaya devam eder. Yayında TLS zorunludur. Ayar doğrulama hataları girilen gizli değerleri yazdırmaz.
- `MAIL_TRANSPORT=resend` ve `RESEND_API_KEY` ile HTTPS gönderimi yapılır. Yereldeki SMTP varsayılanı değişmez. Gönderici/deneme alıcısı sınırlaması iki yöntemde de uygulanır. HTTP hatası/zaman aşımı/bozuk cevap güvenli hata verir; yanıt içeriği ve bağlantılar günlüğe yazılmaz, otomatik tekrar yoktur. `app.mail_check` yalnızca SMTP'yi kontrol eder, HTTPS gönderiminin testi değildir.
- `render.yaml`, Free / Frankfurt / Docker servis tanımını ve gizli ayar alanlarını içerir. Otomatik dağıtım kapalıdır. Render'ın kendi hesabındaki Blueprint doğrulaması henüz yapılmadı.
- İletilen istemci IP başlıkları varsayılan olarak kabul edilmez. Canlı Render proxy zinciri kontrol edilince yalnızca gerçek güvenilir proxy adresleri/ağları `HOSTED_TRUSTED_PROXIES` ile tanımlanacak; tüm adreslere güvenen `*` kabul edilmez. Bu yapılana kadar IP bazlı istek sınırları proxy adresi üzerinden ortak sayılır. Gerçek istemci IP'si ve sahte forwarded başlıklarının etkisiz olması, çok kullanıcılı yayından önce kontrol edilecek.

## Hesaplar hazır olduğunda

Güncel kod GitHub'a gönderildi. Kullanıcı Render'da GameVault projesini oluşturdu ve Web Service'in Environment Variables bölümüne geldi. Servis Docker, Frankfurt, Free ve `deploy/Dockerfile.hosted` ile kuruluyor. Oyunlar bu alana tek tek yazılmaz; mevcut katalog ve hesaplar Neon'dadır.

Toplu giriş için özel `.env.render-import` hazırlandı; VS Code'da bu dosyanın içeriği kopyalanıp Render'da **Add from .env / Import from .env** ile aktarılır. Dosya oyun verisi içermez: üretim/çerez ayarları, Neon bağlantısı, Resend deneme ayarları ve mevcut Gemini bağlantısını içerir. Google anahtarları, gerçek callback Google Cloud'a eklenince ayrıca tamamlanır. Dosya Git dışında tutulur; içeriği sohbete veya ekran görüntüsüne paylaşılmaz. [Render toplu ortam ayarı](https://render.com/docs/configure-environment-variables).

Render'da `PUBLIC_APP_URL` boşsa `app.hosted_start`, platformun `RENDER_EXTERNAL_URL` değerinden doğrulanmış HTTPS `onrender.com` origin'ini otomatik alır; boş `AUTH_ALLOWED_ORIGINS` aynı origin ile doldurulur. Böylece servis adresi önceden tahmin edilmez. Açıkça verilen özel alan adı ve origin ayarları korunur; özel alan adına geçerken bunlar ayrıca güncellenir. Render dışındaki ortamlar otomatik adres almaz. `.env.hosting.example` özel ayar alanlarını gösterir; `.env.hosting` normal yerel `.env` yerine otomatik okunmaz. [Render'ın hizmet adresi değişkeni](https://render.com/docs/environment-variables).

`DATABASE_URL` için Neon bağlantısı, `RESEND_API_KEY` için mevcut Resend anahtarı kullanılabilir. Anahtarlar build argümanı veya frontend ayarı yapılmaz. Mevcut `onboarding@resend.dev` göndericisiyle yalnızca kendi deneme adresine gönderim sürer. Herkese posta göndermeden önce gerçek gönderici alan adı doğrulanır ve `MAIL_TEST_RECIPIENT` kısıtı açıkça kaldırılır.

Kullanıcı mevcut oyunları, hesapları ve kayıtları taşımayı seçti; aktarım tamamlandı. 19 tablo ve tüm sayaçlar yerel hazırlık kopyasıyla karşılaştırıldı. Eski oturumlar, tek kullanımlık bağlantılar ve istek sayacı kayıtları taşınmadı. Veriler artık iki ayrı kopyadır; yerelde sonraki değişiklikler otomatik Neon'a gitmez. `scripts/migrate_to_neon.py` dolu hedefe tekrar aktarımı reddeder. Mevcut Compose yedek aracı yerel/kendi sunucumuzdaki `db` hizmeti içindir; Neon'un düzenli bağımsız yedeği ayrıca hazırlanacak. Neon Free'nin kısa geri dönüş penceresi bağımsız yedeğin yerini tutmaz.

Google Cloud'a gerçek hizmet adresinin `/api/auth/google/callback` dönüşü eklenecek. Google/Gemini anahtarları yalnızca sunucuya kaydedilecek. Google istemcisi yayın moduna geçirilmediyse kendi test kullanıcıları sınırı ayrıca kontrol edilecek. Özel alan adı daha sonra eklenebilir; adres değişince origin, e-posta bağlantıları ve Google dönüş adresi birlikte güncellenir.

## Yerelde doğrulama

```powershell
docker build -f deploy/Dockerfile.hosted -t gamevault-hosted:local .
backend/.venv/Scripts/python.exe -X utf8 scripts/check_release.py --hosted
backend/.venv/Scripts/python.exe -m pytest backend/tests -q --tb=short
```

İzole deneme, sahte verilerle tek servisli imajı çalıştırır ve iş bitince kendi Docker kaynaklarını kaldırır. Hem eski yerel bağlantı alanlarıyla hem de `DATABASE_URL` yoluyla deneme yapıldı. Tüm sunucu testleri bu adımda 193 senaryoyla geçti; ardından eklenen proxy yapılandırma kontrolü de ilgili test dosyasıyla doğrulandı. Daha sonra gerçek Neon TLS/aktarım, canlı HTTPS ve masaüstü/mobil konuk akışları doğrulandı. Kullanıcı canlı Google girişini ve Resend e-postasıyla şifre yenileme sonrası normal girişi de tamamladı. Proxy/IP sınırları ve platform günlükleri hâlâ kontrol edilecek; güncel kapsam [canlı yayın kaydında](Canli_Yayin.md). Otomatik testler gerçek Google/Gemini/Resend çağrısı yapmaz.

Başvurular: [Render Blueprint alanları](https://render.com/docs/blueprint-spec), [Resend HTTPS gönderimi](https://resend.com/docs/api-reference/emails/send-email).
