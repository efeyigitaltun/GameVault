# Gerçek e-posta gönderimine geçiş

29 Kasım 2026

Mevcut durum: kullanıcı alan adı + Resend yolunu seçti. Ücretsiz alan adı için GitHub Education onayı beklenirken [Resend’in kendi adresine test gönderimi](Resend_Deneme_Kurulumu.md) etkinleştirildi. Yerelde SMTP, canlı Render'da Resend HTTPS API kullanılır. Kullanıcı canlı siteden gelen şifre yenileme mesajıyla yeni şifre oluşturup giriş yaptığını doğruladı. Alıcı kısıtı devam ediyor. Sıradaki adım [alan adı ve doğrulanmış göndericiye geçiş](Alan_Adi_ve_Eposta.md). Otomatik testler gerçek sağlayıcıya posta göndermez.

## Kullanıcıdan gereken bilgi

Gönderim sağlayıcısı Resend olarak seçildi ve etkinleştirildi. Şifre/anahtar sohbete yazılmaz; yerel özel ayarlarda tutulur. Aşağıdaki Gmail bölümü alternatif kurulum içindir; güncel Resend adımları için ilgili belge kullanılır.

## Bağlantıyı e-posta göndermeden kontrol et

Proje kökünde:

```powershell
backend/.venv/Scripts/python.exe -X utf8 -m app.mail_check
```

Komut mevcut `.env` üzerinden SMTP bağlantısını açar, seçilmişse sertifika doğrulamalı STARTTLS/SSL kullanır ve girilmişse SMTP kimlik bilgilerini doğrular. Sonunda yalnızca `NOOP` komutuyla bağlantıyı kontrol eder; alıcı seçmez, posta göndermez, kullanıcı verisi veya doğrulama bağlantısı oluşturmaz. Başarı 0, hata 1 çıkış kodudur.

Kullanıcı adı girilmemişse yalnızca bağlantı kontrol edilir; kimlik doğrulamasının yapıldığı veya sunucunun göndermeye izin vereceği iddia edilmez. SMTP kullanıcı adı ve şifresi birlikte girilmelidir. Şifreyle giriş TLS olmadan kabul edilmez. Yanlış şifre, sertifika, desteklenmeyen yöntem ve erişim hataları ayrı ve kısa mesajlarla gösterilir; ham sağlayıcı yanıtı ve gizli değerler yazdırılmaz.

Bağlantı kontrolünün geçmesi gelen kutusuna teslim garantisi değildir. Sonraki adımda kullanıcı uygulamadaki doğrulama/şifre yenileme akışını kendi adresiyle başlatıp mesajı ve bağlantıyı kontrol eder. Başkasına deneme mesajı gönderilmez.

## Gmail seçilirse

1. Gönderen olacak Google hesabında 2 Adımlı Doğrulama açık olmalı.
2. [Uygulama şifreleri](https://myaccount.google.com/apppasswords) bölümünde `GameVault Mail` için bir uygulama şifresi oluştur. Normal Google hesap şifresi veya Google girişindeki OAuth client secret burada kullanılmaz.
3. Aşağıdaki alanları yerel `.env` içinde doldur. `MAIL_FROM` ve `MAIL_USERNAME` için aynı gönderen Gmail adresini kullan; uygulama şifresini aradaki gösterim boşlukları olmadan gir:

   ```dotenv
   MAIL_HOST=smtp.gmail.com
   MAIL_PORT=587
   MAIL_SECURITY=starttls
   MAIL_FROM=gamevault_icin_sectigin_adres@gmail.com
   MAIL_USERNAME=gamevault_icin_sectigin_adres@gmail.com
   MAIL_PASSWORD=uygulama_sifresi
   ```

4. Önce bağlantı kontrolünü çalıştır. Başarılıysa API yeniden başlatılır ve kullanıcı kendi hesabıyla gerçek teslimi dener.

Google’ın uygulama şifresi özelliği bazı kuruluş hesapları, yalnızca güvenlik anahtarı kullanan hesaplar veya Gelişmiş Koruma nedeniyle görünmeyebilir. Böyle bir durumda hesap güvenliğini düşürmek yerine uygun bir gönderim hizmeti seçilir. Bu seçenek uygulamanın kendi sabit gönderen hesabı içindir; kullanıcıların Gmail kutularına erişim verilmez.

Gmail SMTP uçları `smtp.gmail.com:587` + STARTTLS veya `smtp.gmail.com:465` + SSL/TLS’dir. Bu örnekte ilk seçenek kullanılır. Gönderim hesabına ilişkin Google sınırları ve uygunluk koşulları yayın kararı verilirken tekrar değerlendirilir; burada toplu gönderim veya belirli bir kota garantisi verilmez.

## Kendi alan adı/SMTP hizmeti seçilirse

Sağlayıcının onayladığı gönderen adresi, SMTP sunucusu, portu, güvenli bağlantı türü ve SMTP kullanıcı adı/şifresi kullanılır. Sağlayıcının istediği alan adı doğrulaması ve SPF/DKIM kayıtları yapılır; DMARC politikası da alan adına göre ele alınır. Başka sağlayıcıya ait anahtar otomatik olarak Gmail ayarlarına yazılmaz.

## Yerel test ile yayın arasındaki fark

Yerel geliştirme e-postaları `PUBLIC_APP_URL=http://127.0.0.1:5173` adresini açar; bu bağlantı yalnızca uygulamanın çalıştığı bilgisayarda kullanılabilir. Canlı yayın ayarları ise `https://gamevault-ef.onrender.com` adresini kullanır; kullanıcı canlı mesaj bağlantısını ve yeni şifreyle girişi doğruladı. İki ortamın bağlantıları karıştırılmaz.

Yayında `PUBLIC_APP_URL` gerçek HTTPS adresi, `AUTH_COOKIE_SECURE=true` ve Origin listesi doğru HTTPS adresleridir. Google OAuth callback kaydı da canlı Render adresiyle çalışıyor. Özel alan adına geçişte bu ayarlar birlikte güncellenir. Uygulama içindeki posta görevleri hâlâ süreç içi arka plan görevleridir; kalıcı kuyruk/yeniden deneme ve teslim takibi ayrı işlerdir.

## Yapılan kontroller

- SMTP gönderimi ve bağlantı kontrolü aynı bağlantı/TLS/giriş kodunu kullanır.
- TLS sonrasında yeniden EHLO gönderilir; kimlik bilgileri güvenli bağlantı kurulduktan sonra kullanılır.
- Yerel Mailpit bağlantısında gereksiz SSL sertifika bağlamı oluşturulmaz.
- Otomatik testler yalnızca taklit SMTP ve localhost Mailpit kullanır; gerçek sağlayıcıya mesaj göndermez.
- Posta/şifre yenileme/doğrulama için 38 sunucu testi ve iki gerçek Mailpit teslimli tarayıcı testi geçti. Bu adımda bütün sunucu veya tarayıcı paketi yeniden çalıştırılmadı; e-posta kapsamındaki kontroller uygulandı.

Kaynaklar: [Google uygulama şifreleri](https://support.google.com/accounts/answer/185833?hl=tr), [Google Gmail SMTP bağlantıları](https://developers.google.com/workspace/gmail/imap/imap-smtp).
