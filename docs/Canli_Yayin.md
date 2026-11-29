# Canlı deneme yayını

**Adres:** https://gamevault-ef.onrender.com

**Kontrol tarihi:** 29 Kasım 2026

**Kod:** `268f802` (ilk canlı kontrolün esas aldığı son gönderilen sürüm)

Kullanıcı Render'da GameVault projesini ve Docker web servisini oluşturdu, özel ortam ayarlarını içe aktardı ve dağıtımın başarılı olduğunu bildirdi. Canlı adres bağımsız HTTP ve oturumsuz tarayıcı kontrolleriyle doğrulandı. React ve FastAPI aynı HTTPS adresini, veriler ise Neon PostgreSQL 18'i kullanıyor.

## Geçen canlı kontroller

- Ana sayfa, giriş, keşfet ve doğrudan profil sayfası isteği HTML döndürüyor. JavaScript/CSS dosyaları erişilebilir. Gerçek tarayıcıda korumalı profil adresi giriş ekranına yönleniyor.
- `/api/health` veritabanı bağlantısını sağlıklı bildiriyor; katalog 5 oyunu gösteriyor.
- Konuk oturumu kişisel bilgi döndürmüyor. Hesap ve yönetici API'leri oturumsuz isteği 401 ile reddediyor.
- Özel `.env` adresi, olmayan API ve eksik görsel dosyası 404 döndürüyor. API isteği yanlışlıkla React ekranına düşmüyor.
- `nosniff` ve içerik güvenlik başlıkları mevcut. Oturum kontrolü yanıtı `no-store` kullanıyor.
- 1365 × 768 ve 390 × 844 ayrı oturumsuz Chromium denemeleri geçti: kilitli profil uyarısı, Keşfet'ten giriş ekranına geçiş, konuk olarak devam, beş oyun kartı, oyun detayı ve profil koruması. JavaScript sayfa hatası görülmedi. Masaüstü ana menü ve mobil keşfet görüntüleri ayrıca incelendi.
- Kullanıcı canlı sitede Google hesabıyla giriş yaptı ve **“giriş oldu”** diyerek gerçek Google girişinin başarılı olduğunu doğruladı. Google Cloud ve Render ayarlarının ardından sağlayıcıdan uygulamaya dönüş böylece kullanıcı tarafından da denendi.
- Kullanıcı canlı siteden şifre yenileme bağlantısı istedi, gelen e-postayla şifresini yenileyip yeni şifresiyle giriş yapma adımlarını tamamladı ve **“yaptım sorun yok”** diyerek sonucu doğruladı. Resend HTTPS teslimi, canlı bağlantıyla yenileme ve e-posta/şifreyle giriş birlikte kullanıcı tarafından test edildi.
- `9ba7c38` sürümü kullanıcı tarafından manuel yayımlandı. Render istemci çözümleyicisi canlıda etkin; değişen sahte XFF/gerçek-IP/Forwarded başlıkları üç başarısız anonim girişte aynı IP sayacını kullandı. Sahte CF istemci başlığı altyapıda 403 ile reddedildi. Gerçek hesap hedeflenmedi, yeni hesap/e-posta oluşturulmadı; yalnızca giriş deneme sayaçları değişti. [Ayrıntılar](Istek_Sinirlari.md).
- Günlük şifreli Neon yedeği GitHub Actions'ta etkinleştirildi. İlk elle başlatılan iş `46287805650` başarılı; indirilen artifact'in bütünlüğü, yerel anahtarla açılması ve ayrı yerel PostgreSQL'e geri yüklenmesi doğrulandı. Geçici dosya/veritabanı temizlendi. Gece zamanlamasının ilk çalışması henüz gözlenmedi. [Yedekleme ve kurtarma kaydı](Otomatik_Sifreli_Yedekleme.md).

Otomatik salt okunur kontrol sonuçları ve görüntüler özel `work/` klasöründedir. Bu otomatik tarayıcı/GET kontrolleri yeni hesap oluşturmadı, parola denemesi yapmadı, e-posta göndermedi veya kullanıcı verilerini değiştirmedi. Kullanıcı gerçek Google girişini ve e-postayla şifre yenileme sonrası normal girişi ayrıca doğruladı. Gerçek kullanıcı oturumunun Secure/HttpOnly çerezleri otomatik canlı kontrolde incelenmedi; anonim Google başlangıç çerezinin bu özellikleri doğrulandı.

## Henüz tamamlanmayanlar

1. Render adres çözümlemesi ve sahte başlık koruması canlıda doğrulandı. İki ayrı gerçek internet ağından fiziksel deneme ayrıca yapılabilir; farklı istemcilerin ayrı sayılması yerel testlerde geçti. Başka altyapı/CDN veya doğrudan özel ağ çağrısı eklenirse güven sınırı yeniden değerlendirilir.
2. Şifreli yedek ve indirilen GitHub artifact'inden kurtarma denemesi tamamlandı. Günlük 03:17 Türkiye saati/30 gün saklama etkin; ilk zamanlanmış işin ve sonraki işlerin sonucu düzenli izlenmeli. Public depoda 60 günlük hareketsizlik zamanlamayı kapatabilir. [Otomatik şifreli yedek](Otomatik_Sifreli_Yedekleme.md).
3. Gerçek alan adı ve Resend gönderici DNS doğrulaması bekliyor. Canlı e-posta denemesi tamamlandı fakat gönderim hâlâ yalnızca özel deneme adresine açık; bütün kullanıcılara gönderim açılmadı.
4. Google uygulamasının testing/test users veya yayın durumu panelden ayrıca doğrulanmalı. Mevcut başka bir hesaba Profil'den açık Google bağlama ve yeni hesap e-posta doğrulama akışları canlıda ayrıca denenmedi; temel Google ve e-posta/şifre girişleri tamamlandı.

## Google'ı canlıda açma sırası

Google Cloud'da mevcut GameVault **Web application** OAuth istemcisi kullanılacak. Mevcut yerel adresler korunarak aşağıdakiler eklenecek:

| Alan | Eklenecek değer |
| --- | --- |
| Authorized JavaScript origins | `https://gamevault-ef.onrender.com` |
| Authorized redirect URIs | `https://gamevault-ef.onrender.com/api/auth/google/callback` |

Kullanıcı Google Cloud'a canlı adresleri ekleyip kaydettiğini bildirdi. Ardından Render servisi → Environment bölümüne, özel `.env.render-google` dosyasındaki iki alanı içe aktarıp **Save and deploy** seçti. `/api/auth/google` artık `enabled=true` dönüyor ve API sağlık kontrolü 200. Dosya mevcut yerel istemcinin `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` değerlerini içerir; yeni anahtar oluşturulmadı. Dosya Git dışında, özel `.env.hosting` de gerçek yayın origin'iyle güncellendi.

Canlı giriş başlangıcı bir kez oturumsuz çağrılarak doğrulandı: istemci kimliği özel dosyayla eşleşiyor, callback tam olarak canlı HTTPS adresini kullanıyor, yetkilendirme kodu + PKCE S256 + state/nonce mevcut. Geçici akış çerezi Secure, HttpOnly ve SameSite=Lax; yanıt `no-store`. Tam Google yönlendirme URL'si, state/nonce, çerez değeri ve anahtarlar yazdırılmadı. Bu kontrol yalnızca süresi dolacak anonim bir başlangıç kaydı oluşturdu; Google hesabına giriş yapılmadı ve kullanıcı hesabı oluşturulmadı. Sağlayıcının izin ekranından dönerek gerçek hesapla giriş, daha sonra kullanıcı tarafından doğrulandı.

Kullanıcı gerçek Google hesabını seçerek canlı girişin başarılı olduğunu doğruladı. Mevcut başka bir hesaba Google bağlama akışı Profil üzerinden ayrıca denenebilir. Google uygulamasının testing/test users veya yayın durumu henüz panelden doğrulanmadı. Yeni site adresi değişirse Google callback ve açıkça ayarlanmış origin değerleri birlikte güncellenir. [Google OAuth web istemcisi rehberi](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred).

## Tamamlanan kullanıcı denemesi: canlı e-posta

`/sifremi-unuttum` canlı sayfası 200 dönüyor. Özel deneme alıcısına ait hesabın Neon'da aktif olduğu ve yerel parolası bulunduğu salt okunur sorguyla doğrulandı; e-posta adresi/parola özeti yazdırılmadı. Kullanıcı bu sayfada Resend deneme adresiyle bağlantı isteme, e-postayı alma, canlı bağlantıyla şifre yenileme ve yeni şifreyle giriş adımlarını tamamladığını doğruladı. Asistan ayrıca test mesajı göndermedi; yeni şifre veya bağlantı/token sohbete aktarılmadı. Başarılı sıfırlama, mevcut Google dahil uygulama oturumlarını kapatır. Yerel bilgisayardaki ayrı veritabanının parolası bu işlemden etkilenmez.

## Çalışma düzeni

Yerel uygulama ayrı yerel veritabanını kullanmaya devam eder; Neon ile otomatik eşitlenmez. Dolu Neon'a ilk aktarım aracı tekrar çalıştırılmaz. Kaynak kod değişiklikleri GitHub üzerinden yayımlanır. `render.yaml` otomatik dağıtımı kapalı tanımlar; bu servis elle oluşturulduğundan paneldeki gerçek Auto-Deploy tercihi henüz doğrulanmadı. Sonraki push öncesi otomatik dağıtım durumu dikkate alınmalı.

Bu belge ilk canlı kontrol anını gösterir; başarılı HTTP yanıtı bütün oturum ve harici sağlayıcı akışlarının tamamlandığı anlamına gelmez.
