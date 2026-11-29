# Resend ile alan adı olmadan deneme

29 Kasım 2026

Kullanıcı ücretsiz alan adıyla ilerlemek istedi. GitHub Education ekranı şu an **Pending**; öğrenci onayı bekleniyor. `gamevault-ef.me` aday adıdır, kayıt henüz tamamlanmadı. Onay beklerken Resend’in deneme göndericisiyle yalnızca kullanıcının kendi adresine gönderim etkinleştirildi ve deneme mesajının alındığı kullanıcı tarafından doğrulandı.

## Kullanıcının yapacağı adım

1. [Resend](https://resend.com/signup) hesabını mümkünse GameVault hesabındaki aynı e-posta adresiyle aç. Ücretsiz planla devam et.
2. **API Keys → Create API Key** seç. Ad `GameVault Development`, izin **Sending access** olsun. Kendi alan adı henüz olmadığı için belirli bir alan adına kısıtlama bu adımda yapılmaz.
3. Bilgisayarda açılan `.env.resend` dosyasına Resend hesabının e-posta adresini ve yeni anahtarı ekle:

   ```dotenv
   RESEND_TEST_EMAIL=resend_hesabindaki_kendi_adresin
   RESEND_API_KEY=olusturdugun_anahtar
   ```

4. Kaydet. Anahtarı veya dosyanın ekran görüntüsünü sohbete gönderme.

Bu dosya Git dışında tutulur. İki alan da tamamlanmadan aktif `.env` değiştirilmez. Resend’in `onboarding@resend.dev` göndericisi yalnızca Resend hesabının adresine test gönderir; başka alıcılara göndermek için kendi alan adını doğrulamak gerekir.

## Yerel hazırlık ve etkinleştirme

Proje kökünde:

```powershell
backend/.venv/Scripts/python.exe -X utf8 -m app.mail_setup prepare
backend/.venv/Scripts/python.exe -X utf8 -m app.mail_setup activate
```

`prepare` sadece eksikse `.env.resend` dosyasını oluşturur. Dolu dosyayı veya mevcut uygulama ayarlarını değiştirmez.

`activate`, iki alanı doğrulayıp Resend’e sertifika kontrolü olan STARTTLS bağlantısı açar; SMTP girişi ve NOOP kontrolü yapar. **Bu komut e-posta göndermez.** Kontrol geçerse sadece aşağıdaki alanları tek dosya değişimiyle aktif `.env` içine yazar:

- `MAIL_HOST=smtp.resend.com`, `MAIL_PORT=587`, `MAIL_SECURITY=starttls`
- `MAIL_USERNAME=resend`, `MAIL_PASSWORD` özel dosyadaki anahtar
- `MAIL_FROM=onboarding@resend.dev`
- `MAIL_TEST_RECIPIENT` özel dosyadaki kendi adresin

Diğer PostgreSQL/Google/Gemini ayarları ve mevcut açıklamalar korunur. Bağlantı başarısızsa veya kontrol sırasında `.env` başka yerde değiştirilirse eski ayarlar korunur. Hazırlık dosyası eksik/geçersizse sunucuya bağlanılmaz. Yardımcı komut yalnızca geliştirme ortamında çalışır, ham sağlayıcı hatası veya gizli değerleri yazdırmaz. İşlem sonrası API yeniden başlatılmalıdır.

`MAIL_TEST_RECIPIENT` doluyken uygulama başka bir alıcıya SMTP bağlantısı açmadan gönderimi durdurur. Şifre/doğrulama isteklerinin genel kabul mesajı teslim garantisi değildir; bu denemede yalnızca izinli kendi adresi kullanılmalıdır. Resend de hesabın e-posta adresiyle eşleşmeyi ayrıca denetler.

Aktifleştirme sonrası kullanıcı kendi adresiyle uygulamadaki şifre yenileme veya e-posta doğrulama akışını başlatır. Zaten doğrulanmış hesaba tekrar doğrulama e-postası gönderilmez; Google ile oluşturulmuş ve yerel şifresi olmayan hesaba şifre yenileme bağlantısı oluşturulmaz. Bu durumlarda yerel şifreyle kaydedilmiş, kendi adresine ait uygun test hesabı kullanılmalıdır.

## Mevcut durum ve sonraki adım

- Kullanıcı Resend hesabını/anahtarını hazırlayıp iki alanlı yerel dosyayı kaydetti. SMTP STARTTLS + giriş + NOOP kontrolü gerçek sağlayıcıyla geçti; sadece posta alanları aktifleştirildi ve API yeniden başlatıldı.
- Uygulamanın aktif gönderimi Resend’dir; yalnızca yapılandırılan kendi adresine izin verilir. Bir adet `GameVault - E-posta bağlantı denemesi` mesajı gerçek SMTP ile gönderildi, Resend tarafından kabul edildi ve kullanıcı **geldi** diyerek alındığını doğruladı. Ardından kullanıcı gerçek e-postadaki şifre yenileme bağlantısıyla işlemi tamamladığını bildirdi. Gerçek sağlayıcıyla e-posta doğrulama bağlantısı ayrıca denenmedi; önceki doğrulama testi yerel Mailpit ileydi. Otomatik yeniden gönderim yapılmadı.
- Yerel geliştirme bağlantıları `http://127.0.0.1:5173` adresine, canlı Render'dan istenen mesajlar `https://gamevault-ef.onrender.com` adresine gider. Canlı şifre yenileme kullanıcı tarafından doğrulandı; iki ortamın hesapları ve bağlantıları karıştırılmaz.
- Alan adı alınınca Resend’de DNS doğrulaması yapılacak. Doğrulanmış göndericiye geçerken deneme alıcısı sınırı açıkça kaldırılacak; yayın adresi/Google callback ayrıca düzenlenecek.
- Yayın tamamlandı; kalıcı posta kuyruğu ve otomatik tekrar bu ilk deneme kurulumunun kapsamında değildir. [Alan adı ve göndericiye geçiş](Alan_Adi_ve_Eposta.md) ayrı aşamadır.

## Kontroller

Canlı Render yayını sonrasında kullanıcı `https://gamevault-ef.onrender.com/sifremi-unuttum` üzerinden de e-posta isteme, gelen bağlantıyla şifre yenileme ve yeni şifreyle giriş işlemini tamamlayıp sorunsuz olduğunu doğruladı. Böylece Resend **HTTPS API** teslimi de gerçek kullanıcı denemesiyle doğrulandı. Kendi deneme alıcısı sınırı sürüyor; diğer kullanıcılara gönderim açılmadı. Ayrıntılar: [canlı yayın kaydı](Canli_Yayin.md).

Resend hazırlığı/posta için 23 ve şifre yenileme/doğrulama için 26 olmak üzere **49 sunucu testi** geçti. İki Mailpit tarayıcı akışı yeniden geçti. Gerçek Resend çağrısı otomatik testlerde yapılmaz. Testler aktif gizli ayarları değiştirmez; geçici dizin/şema kullanır.

Yeni kontroller ayarları koruyan birleştirme, eksik dosya, geçersiz adres, beklenmeyen anahtar alanı, SMTP hatası, başarısız NOOP, eşzamanlı dosya değişikliği, dosya değişim hatası ve başka alıcıya gönderim engelini kapsar. Playwright, gerçek yerel Resend sınırının testlere taşınmaması için `MAIL_TEST_RECIPIENT` değerini zorunlu boşaltır. Tüm eski test paketi yeniden çalıştırılmadı.

Kaynaklar: [Resend anahtar oluşturma](https://resend.com/docs/create-an-api-key), [SMTP ayarları](https://resend.com/docs/send-with-smtp), [alan adı olmadan kendi adresine test](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).
