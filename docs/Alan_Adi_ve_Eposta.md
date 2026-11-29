# Alan adı ve herkese e-posta gönderimine geçiş

29 Kasım 2026. Site `https://gamevault-ef.onrender.com` adresinde çalışıyor. Canlı Google girişi ve Resend HTTPS üzerinden kendi deneme adresine şifre yenileme kullanıcı tarafından doğrulandı. Özel yayın ayarlarında `MAIL_TRANSPORT=resend`, deneme göndericisi ve alıcı kısıtı mevcut. Anahtarlar yazdırılmadan kontrol edildi; bu hazırlıkta ayar değiştirilmedi veya mesaj gönderilmedi.

Son doğrulanan alan adı durumu: `gamevault-ef.me` yalnız aday isim; satın alma/kayıt tamamlandığı bildirilmedi. GitHub Education başvurusu bekliyordu; güncel durum kullanıcıdan bekleniyor. Bir adın DNS kaydı olması kullanıcının sahibi olduğunu kanıtlamaz.

## 1. Alan adını edin

Öğrenci paketi onaylanmışsa [Namecheap'in GitHub öğrenci teklifi](https://nc.me/landing/github) üzerinden uygunluğu kontrol et. Doğrudan üniversite e-postasıyla daha önce okul tanınmadı hatası alınmıştı. GitHub öğrenci teklifi üzerinden de uygunluk veya kayıt sorunu çıkarsa bu açıkça değerlendirilir; ücretsiz kayıt garanti edilmez. Teklifin ilk yılı ücretsizdir, sonraki yenileme ücretlidir. Son siparişte toplam tutar ve yenileme koşulları kullanıcı tarafından görülüp kabul edilir.

Alan adının kesin adı, kayıt sağlayıcısı ve DNS'in nerede yönetildiği belirlenmeden canlı yapılandırma değiştirilmez. Öğrenci onayı beklerken mevcut Render adresi çalışmaya devam eder; ücretsiz ortak alt alan adı, Resend için sahip olunan alan adı yerine geçmez. [Resend alan adı gereksinimi](https://resend.com/docs/dashboard/domains/introduction).

## 2. Siteyi Render'a bağla

Render → `gamevault-ef` hizmeti → **Settings → Custom Domains → Add Custom Domain**. Kesinleşen alan adını ekle, panelin gösterdiği web DNS kayıtlarını DNS sağlayıcısına uygula ve **Verify** ile doğrula. Yeni alan adı HTTPS ile çalıştıktan sonra uygulama adresine geçilir. Render TLS sertifikasını yönetir; ayrıca sertifika satın alınması gerekmez. Mevcut posta DNS kayıtları web sitesi kaydıyla karıştırılmaz. [Render özel alan adı kurulumu](https://render.com/docs/custom-domains).

## 3. E-posta göndericisini Resend'de doğrula

Yeni gönderici için `bildirim.<alan-adi>` alt alan adı ve `noreply@bildirim.<alan-adi>` adresi kullanılabilir. Bu bir öneridir; gerçek alan adı alınmadan aktif ayara yazılmaz. Resend → **Domains → Add domain** ile gönderim alanını ekle.

Resend'in o alan adı ve bölge için gösterdiği **gönderim doğrulama** kayıtlarını DNS paneline aynen uygula. DKIM ve gönderim yetkilendirmesi tamamlanıp panelde gönderim doğrulanana kadar deneme alıcısı kısıtı kaldırılmaz. Sabit örnek DNS anahtarı veya eski bir rehberdeki bölge/değer kopyalanmaz. Yalnız gönderim için gelen kutusu açmak gerekmez; mevcut posta alım MX kayıtları korunur. [Resend doğrulanmış alan adları](https://resend.com/docs/dashboard/domains/introduction), [Namecheap DNS adımları](https://resend.com/docs/guides/dns/namecheap).

## 4. Uygulama ayarlarını birlikte geçir

DNS ve HTTPS doğrulandıktan sonra aşağıdakiler özel yerel yayın dosyasında hazırlanır ve Render'ın Environment ekranına uygulanır:

| Alan | Değişiklik |
| --- | --- |
| `PUBLIC_APP_URL` | Kesinleşmiş HTTPS site adresi |
| `AUTH_ALLOWED_ORIGINS` | Kullanılacak HTTPS site origin'i; Google için yukarıdaki adres mutlaka bulunur |
| `MAIL_FROM` | Resend'de doğrulanmış alandaki gönderici adresi |
| `MAIL_TRANSPORT` | `resend` olarak sürer |
| `RESEND_API_KEY` | Mevcut anahtarın yeni alan için gönderim yetkisi kontrol edilir; sır sohbete yazılmaz |
| `MAIL_TEST_RECIPIENT` | Önce mevcut kendi adresiyle teslim denenir; başarılı gerçek teslimden sonra kısıt açıkça kaldırılır |

Google Cloud'daki mevcut Web application istemcisine yeni origin ve `<HTTPS_SITE>/api/auth/google/callback` eklenir. Mevcut yerel Google giriş adresleri korunur. Resend link takibi şifre yenileme gibi hesap mesajları için açılmaz. Geçişten sonra kullanıcı yeni site adresinde yeniden giriş yapabilir; eski origin'in oturum çerezi yeni alana taşınmaz. Yerel geliştirme `.env` dosyasının site origin'i değiştirilmez.

## 5. Son kullanıcı kontrolleri

- Yeni HTTPS adreste ana sayfa, keşfet ve oturum açma.
- Yeni adresten Google girişi ve uygulamaya dönüş.
- Kullanıcının kendi adresine bir şifre yenileme isteği; mesajdaki bağlantının yeni siteyi açması ve yeni şifreyle giriş.
- Kullanıcının kendisine ait yeni hesabıyla doğrulama mesajı ve bağlantısı; Google ile girişten ayrı yerel kayıt akışı.
- Alıcı kısıtı kaldırıldığında, kullanıcının kendisine ait ikinci adresinde teslim kontrolü. Başkalarına test e-postası gönderilmez.

Bu kontroller sırasında gerçek mesajları kullanıcı uygulamadan başlatır. Resend'in günlük/aylık hesap kotası ve gönderim durumu panelden kontrol edilir; alan adının doğrulanması sınırsız gönderim veya gelen kutusuna kesin teslim anlamına gelmez. Sonuçlar `docs/Canli_Yayin.md` ve devir dosyasına kaydedilir.
