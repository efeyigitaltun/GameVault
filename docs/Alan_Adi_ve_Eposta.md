# Alan adı ve herkese e-posta gönderimine geçiş

29 Kasım 2026. Site `https://gamevault-ef.onrender.com` adresinde çalışıyor. Canlı Google girişi ve Resend HTTPS üzerinden kendi deneme adresine şifre yenileme kullanıcı tarafından doğrulandı. Özel yayın ayarlarında `MAIL_TRANSPORT=resend`, deneme göndericisi ve alıcı kısıtı mevcut. Anahtarlar yazdırılmadan kontrol edildi; bu hazırlıkta ayar değiştirilmedi veya mesaj gönderilmedi.

3 Aralık 2026 güncellemesi: GitHub öğrenci avantajları aktif. Kullanıcı Namecheap hesabında `gamevault-e.me` alan adını aldı; Domain List ekranında Active ve 3 Aralık 2027 bitiş tarihi görüldü. Önceki `gamevault-ef.me` adı yalnızca adaydı; gerçek alan adı `gamevault-e.me`.

Render hizmetinde `gamevault-e.me` ve `www.gamevault-e.me` eklendi. Kullanıcı DNS kayıtlarını elle düzenledi: `A @ → 216.24.57.1`, `CNAME www → gamevault-ef.onrender.com`; TTL Automatic. Kullanıcı Render'ın Verified dediğini bildirdi. İlk kontroldeki eski GitHub kayıtları ve iki DNS sunucusu arasındaki fark, yayılım sonrasında giderildi. 3 Aralık 2026 saat 17.12 (Türkiye) kontrolünde Namecheap'in iki yetkili DNS sunucusu da yalnızca doğru Render kayıtlarını döndürdü.

HTTPS artık doğrulandı: her iki alan adının sertifikası standart sertifika ve alan adı kontrolünden geçti. `https://gamevault-e.me/` HTTP 200 döndürüyor; `https://www.gamevault-e.me/` HTTP 301 ile ana adrese yönlenip HTTP 200 döndürüyor. `/api/health` PostgreSQL bağlantısıyla başarılı, katalog API'sinde 61 oyun var. Tarayıcıda ana ekran, giriş ekranı ve konuk olarak Keşfet akışı açıldı; ilk sayfadaki 24 oyun kartının 24 kapak görseli de yüklendi. Kontrol kaydı: `work/domain-20261203/connection-check.json`.

3 Aralık kontrolünde giriş ve posta ayarlarına dokunulmadı. 4 Aralık'ta uygulama adresi ve Google dönüşü aşağıdaki kayıtla yeni alana geçirildi. Kullanıcı 4 Aralık’ta yeni alandaki Google girişinin tamamlandığını doğruladı. Resend gönderici alanı da doğrulandı ve canlı gönderici değiştirildi. Kullanıcı yeni göndericiden e-posta teslimini, şifre yenilemeyi ve yeniden girişi tamamladığını bildirdi. Kullanıcının açık onayıyla tek deneme adresi kısıtı da kaldırıldı; normal hesap e-postaları tüm alıcılara açık.

## 1. Alan adını edin

Öğrenci paketi onaylanmışsa [Namecheap'in GitHub öğrenci teklifi](https://nc.me/landing/github) üzerinden uygunluğu kontrol et. Doğrudan üniversite e-postasıyla daha önce okul tanınmadı hatası alınmıştı. GitHub öğrenci teklifi üzerinden de uygunluk veya kayıt sorunu çıkarsa bu açıkça değerlendirilir; ücretsiz kayıt garanti edilmez. Teklifin ilk yılı ücretsizdir, sonraki yenileme ücretlidir. Son siparişte toplam tutar ve yenileme koşulları kullanıcı tarafından görülüp kabul edilir.

Alan adının kesin adı, kayıt sağlayıcısı ve DNS'in nerede yönetildiği belirlenmeden canlı yapılandırma değiştirilmez. Öğrenci onayı beklerken mevcut Render adresi çalışmaya devam eder; ücretsiz ortak alt alan adı, Resend için sahip olunan alan adı yerine geçmez. [Resend alan adı gereksinimi](https://resend.com/docs/dashboard/domains/introduction).

## 2. Siteyi Render'a bağla

Render → `gamevault-ef` hizmeti → **Settings → Custom Domains → Add Custom Domain**. Kesinleşen alan adını ekle, panelin gösterdiği web DNS kayıtlarını DNS sağlayıcısına uygula ve **Verify** ile doğrula. Yeni alan adı HTTPS ile çalıştıktan sonra uygulama adresine geçilir. Render TLS sertifikasını yönetir; ayrıca sertifika satın alınması gerekmez. Mevcut posta DNS kayıtları web sitesi kaydıyla karıştırılmaz. [Render özel alan adı kurulumu](https://render.com/docs/custom-domains).

## 3. E-posta göndericisini Resend'de doğrula

4 Aralık 2026: Resend hesabında `bildirim.gamevault-e.me` oluşturuldu; bölge **Ireland / eu-west-1**, alan kimliği `11a08e57-309f-4bea-9c15-10cbbe5bf146`. Planlanan gönderici `noreply@bildirim.gamevault-e.me`. Gönderim açık, gelen posta alımı kapalı; tıklama/açılma takibi seçilmedi. Aşağıdaki üç kayıt Namecheap Advanced DNS panelinden eklendi. İki yetkili DNS sunucusunda da TXT anahtarı ve iki CNAME hedefi doğrulandı. Resend **Verified / Ready** durumunu 4 Aralık 2026 saat 15.02’de gösterdi. Ardından Render `MAIL_FROM=noreply@bildirim.gamevault-e.me` olarak değiştirildi; deneme alıcısı kısıtı korundu. **Save and deploy** ile mevcut `9ba7c38` sürümünde dağıtım `dep-dc9ap149v7es739pj0qg` tamamlandı (15.05, Deploy succeeded). `.env.hosting` ve `.env.render-import` yalnızca gönderici açısından eşitlendi; yerel geliştirme `.env` dosyası ve diğer değerler korundu. `.env.mail-domain-import` uygulanan tek gönderici değerini içeriyor. Kullanıcı 4 Aralık 2026 tarihinde yeni göndericiden gelen mesajla şifresini yenileyip giriş yaptığını “oldu” diyerek doğruladı. Böylece gerçek teslim ve yeni alan adındaki yenileme bağlantısı kullanıcı tarafından denendi.

Resend panelinin bu alan için verdiği gerçek kayıtlar aşağıda. Host değerleri Namecheap'te `gamevault-e.me` alanına göre göreli yazılır; tüm TTL değerleri **Automatic**. Kayıtların paneldeki güncel değerleri esas alınır; eski SES/MX örnekleri bu kuruluma uygulanmaz.

| Tür | Host | Değer |
| --- | --- | --- |
| TXT | `resend._domainkey.bildirim` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCnjRiWm4I1X1G4h+B7VQnfuakpTH/JLbu+mgyPEylJUA9512JUXsEXtIT9qlevtvABV14xOtbjQu3UJF868/3r99D3Qc3srZNvxnjLDC/giCeg1+IXoGkXcI5G0lxdcW5wyVqOv4dlwhmHu9kaSSuPcUWHIY6Ys83MJZXoIJ3jqwIDAQAB` |
| CNAME | `rsend.bildirim` | `rsend-euw1.forge.rmta.net` |
| CNAME | `send.bildirim` | `send.forge.rmta.net` |

Resend ayrıca kök `_dmarc` için `v=DMARC1; p=none;` önerisi gösterdi. Bu öneri uygulanmadı; mevcut DMARC/SPF/MX kayıtları değiştirilmeden önce kontrol edilmeli. Web sitesinin `A @` ve `CNAME www` kayıtları ve mevcut yönlendirme SPF kaydı korundu. Resend'deki **I've already added the records** ile doğrulama başlatıldı; doğrulama tamamlanmadan canlı gönderici değişmeyecek.

Yeni gönderici için `bildirim.<alan-adi>` alt alan adı ve `noreply@bildirim.<alan-adi>` adresi kullanılabilir. Bu bir öneridir; gerçek alan adı alınmadan aktif ayara yazılmaz. Resend → **Domains → Add domain** ile gönderim alanını ekle.

Resend'in o alan adı ve bölge için gösterdiği **gönderim doğrulama** kayıtlarını DNS paneline aynen uygula. DKIM ve gönderim yetkilendirmesi tamamlanıp panelde gönderim doğrulanana kadar deneme alıcısı kısıtı kaldırılmaz. Sabit örnek DNS anahtarı veya eski bir rehberdeki bölge/değer kopyalanmaz. Yalnız gönderim için gelen kutusu açmak gerekmez; mevcut posta alım MX kayıtları korunur. [Resend doğrulanmış alan adları](https://resend.com/docs/dashboard/domains/introduction), [Namecheap DNS adımları](https://resend.com/docs/guides/dns/namecheap).

### Normal alıcılara geçiş tamamlandı

4 Aralık 2026: İlk denemede otomatik onay denetimi açık kullanıcı onayı olmadığı için kaydetmeyi reddetti; o aşamada değişiklik uygulanmadı. Kullanıcı daha sonra “onaylıyorum” diyerek tek deneme alıcısı kısıtının kaldırılıp tüm kullanıcılara hesap e-postalarının açılmasını açıkça onayladı. Bunun üzerine yalnızca `MAIL_TEST_RECIPIENT` boş bırakıldı ve **Save and deploy** uygulandı.

Dağıtım `dep-dc9bdp6c6qcc738enb30`, mevcut `9ba7c38` sürümüyle 4 Aralık 2026 Türkiye saati 15.49’da **Deploy succeeded / Live** oldu. Environment ekranı yeniden açıldı, yalnızca ilgili değer gösterilerek sunucuda kaydedilmiş `MAIL_TEST_RECIPIENT` değerinin gerçekten boş olduğu doğrulandı ve alan tekrar gizlendi. Gönderici `noreply@bildirim.gamevault-e.me`; `.env.hosting`, `.env.render-import` ve `.env.mail-domain-import` gerçekleşen ayarla eşitlendi. Yerel geliştirme `.env` dosyası ve diğer değerler korundu. Otomatik olarak kimseye e-posta gönderilmedi.

Önceki kendi adresinde gerçek teslim/şifre yenileme/giriş testi kullanıcı tarafından tamamlandı. Kısıt kaldırıldıktan sonra kullanıcı yeni kayıt/e-posta doğrulama denemesini tamamladığını bildirdi ve “E-POSTA ADRESİ DOĞRULANDI — İşlem tamamlandı. Hesabına devam edebilirsin.” sonucunun ekran görüntüsünü paylaştı (4 Aralık 2026). Böylece normal kayıt sonrası gerçek doğrulama bağlantısının çalışması da kullanıcı tarafından doğrulandı. Bu son denemede kullanılan e-posta adresi veya parola kaydedilmedi. Uygulamanın istek sınırları ve sağlayıcı kotası devam eder; bu ayar toplu mesaj gönderimi başlatmaz.

## 4. Uygulama ayarlarını birlikte geçir

4 Aralık 2026 tamamlanan geçiş: Mevcut Google Cloud projesi `campus-479407`, istemci adı `GameVault Local`. Bu istemciye `https://gamevault-e.me` JavaScript origin'i ve `https://gamevault-e.me/api/auth/google/callback` dönüşü eklendi. Önceki Render ve yerel adresler korundu; yeni anahtar veya istemci oluşturulmadı. Google panelinde **OAuth client saved** bildirimi görüldü ve istemci yeniden açılarak adreslerin kaydedildiği doğrulandı.

Render'a yalnızca aşağıdaki iki adres değişkeni eklendi ve **Save and deploy** ile mevcut `9ba7c38` sürümüne uygulandı. Dağıtım `dep-dc9agvh7lnhs73ddtm70` için **Deploy succeeded** görüldü (4 Aralık 2026, Türkiye saati 14.48). En yeni GitHub kodu derlenmedi/yayınlanmadı. `.env.hosting` ve `.env.render-import` dosyaları iki adres açısından eşitlendi; diğer değerler ve yerel geliştirme `.env` dosyası korundu. Git dışında kalan `.env.domain-import` bu iki adresi içerir; hazırlanan yapılandırma uygulamanın `Settings` doğrulayıcısından geçti.

Yeni alandaki giriş ekranından Google düğmesiyle hesap seçimine ulaşıldı. Google isteğinin dönüş adresi `https://gamevault-e.me/api/auth/google/callback`; origin reddi veya redirect URI uyuşmazlığı görülmedi. Hesap seçimi kullanıcıya bırakıldı; kullanıcı 4 Aralık 2026 tarihinde gerçek Google girişini tamamladığını ve siteye döndüğünü bildirdi. Yayın sonrası sağlık ucu PostgreSQL ile başarılı, Google girişi etkin ve katalogda 61 oyun bulunuyor. E-posta bağlantıları artık yeni `PUBLIC_APP_URL` ayarını kullanacak; gerçek teslim ve yenileme bağlantısı denemesi daha sonra kullanıcı tarafından başarıyla tamamlandı. Resend göndericisi bu giriş geçişinden sonra aşağıdaki e-posta kaydında güncellendi; deneme alıcısı kısıtı korunuyor.

DNS ve HTTPS doğrulandıktan sonra aşağıdakiler özel yerel yayın dosyasında hazırlanır ve Render'ın Environment ekranına uygulanır:

| Alan | Değişiklik |
| --- | --- |
| `PUBLIC_APP_URL` | `https://gamevault-e.me` |
| `AUTH_ALLOWED_ORIGINS` | `https://gamevault-e.me,https://gamevault-ef.onrender.com` |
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

## Herkese açık uygulama bilgileri

4 Aralık 2026: Hakkında, gizlilik ve kullanım koşulları sayfaları yayımlandı; ana ekran ve giriş/kayıt ekranlarından erişiliyor. Google Branding adresleri bu sayfalara geçirildi ve kaydetme bildirimi görüldü. Bu değişiklik `PUBLIC_APP_URL`, e-posta göndericisi veya oturum izinlerini değiştirmedi. [Sayfalar ve kontrol sonuçları](Google_Public_Sayfalar.md).
