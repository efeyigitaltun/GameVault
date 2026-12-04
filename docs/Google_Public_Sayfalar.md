# Google uygulama bilgileri için herkese açık sayfalar

4 Aralık 2026. Ana oyun menüsü korunarak üç bilgilendirme sayfası hazırlandı:

| Google alanı | Hazırlanan adres |
| --- | --- |
| Application home page | `https://gamevault-e.me/hakkinda.html` |
| Application privacy policy link | `https://gamevault-e.me/gizlilik.html` |
| Application terms of service link | `https://gamevault-e.me/kullanim-kosullari.html` |

Sayfalar statik HTML ve ortak `bilgi.css` kullanır. Oturum, API, JavaScript veya veritabanı bağlantısı olmadan okunabilir. Hakkında sayfası uygulamayı açıklar ve aynı gizlilik bağlantısını gösterir. Ana ekran ve giriş/kayıt ekranlarına da bu bağlantılar eklendi. Yeni takip kodu, çerez, izin veya Google anahtarı eklenmedi.

Metinlerde mevcut kodun davranışı esas alındı: Google girişi yalnızca `openid email`; Gemini isteğe bağlı oyun verileri alır, hesap kimliği ve inceleme metni almaz; yazılı incelemeler kullanıcı adı ve puanla herkese görünür; profil ve kütüphane paylaşımı ayrıca seçilir. Resend, Render, Neon ve şifreli GitHub yedekleri açıklanır. İletişim adresi, Google panelinde zaten kullanılan proje destek adresidir. Bu sayfalar uygulamanın veri kullanımını anlatır; Google marka doğrulaması veya hukuki uygunluk onayı alındığı iddia edilmez.

Ön kontroller: TypeScript/Vite derlemesi başarılı. Lint hatası yok; daha önce bulunan 5 uyarı sürüyor. Derlenen dosyalar gerçek `create_hosted_app` üzerinden veritabanı bağlantısı olmadan HTTP 200 ve güvenlik başlıklarıyla sunuldu. 320/390 px genişlikte bilgilendirme ve giriş/kayıt sayfalarında yatay taşma görülmedi. Masaüstü 1440×900 ve 1280×720 ana menü ekran yüksekliğini aşmadı. Yeni sayfalardan kimseye e-posta gönderilmedi.

Google paneline yalnızca gerçekten yayımlanıp erişimi doğrulanan adresler kaydedilecek. Mevcut `campus-479407` projesi bu hazırlık sırasında External / Testing. Marka doğrulamasına başvurulmadı, Publish app uygulanmadı ve yerel callback silinmedi. Üretim ve yerel geliştirme OAuth projelerinin ayrılması sonraki ayrı adımdır; bu işlem yeni kimlik bilgileri ve yerel/yayın ayarlarının birlikte geçirilmesini gerektirir.

Kaynaklar: [Google Branding gereksinimleri](https://support.google.com/cloud/answer/15549049?hl=en), [Google üretim ayarları](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance), [Gemini veri işleme koşulları](https://ai.google.dev/gemini-api/terms).
