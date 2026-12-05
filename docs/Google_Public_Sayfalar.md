# Google uygulama bilgileri için herkese açık sayfalar

5 Aralık güncellemesi: Ayrı Production istemcisi ve gerçek giriş tamamlandı; [güncel Google geçiş kaydını](Google_Uretim_Gecisi.md) kullan. Aşağıdaki notlar bu sayfaların ilk hazırlık aşamasını anlatır.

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

## Tamamlanan yayın ve Google bağlantıları

`b927da4cfb1186f8244b6a90f2448fd1ed447b16` ana dala gönderildi ve Render'da `dep-dc9bpnc0916s738qsctg` ile yayımlandı (4 Aralık 2026 16.15 Türkiye, Deploy succeeded / Live). Önceki canlı `9ba7c38` sürümüne göre uygulama farkı yalnızca yukarıdaki sayfalar ve gezinme bağlantılarıdır; asıl klasördeki daha önce hazırlanmış geniş kod düzenlemeleri bu yayına alınmadı.

Üç HTTPS sayfası bağımsız HTTP 200/içerik kontrolünden geçti; HTML metinleri JavaScript olmadan yanıtta mevcut. Gerçek tarayıcıda sayfalar arası gezinme doğrulandı. Canlı sağlık ucu PostgreSQL ile başarılı, katalog 61 oyun. Canlı 1280×720 ana menü ve yeni bağlantılar ekrana sığıyor. Mobil boyut kontrolleri yerel önizlemede yapıldı; canlı sekmede viewport değiştirme uygulanmadığı için canlı 320 px kontrolü ayrıca doğrulanmış sayılmadı. Yerel önizlemenin ortak bağımlılık bağlantısındaki font erişim uyarısı üretim derlemesini etkilemedi; canlıda Anton fontu yüklendiği gözlendi.

Google Branding'deki üç alan bu gerçek adreslerle dolduruldu. **Branding changes saved!** bildirimi görüldü; Audience ekranında **Publish app** artık etkin. Uygulama hâlâ External / Testing; Production'a geçilmedi, marka doğrulaması başlatılmadı ve yeni OAuth anahtarı oluşturulmadı. Mevcut temel `openid email` girişi için test listesi istisnası sürüyor. Resmî üretim geçişinde yerel ve canlı Google projeleri ayrılmalı; mevcut Google girişini bozacak callback/anahtar değişikliği yapılmadı.

Aynı sayfa ve bağlantı değişiklikleri asıl proje klasörüne de işlendi. Asıl `main`, yayımlanan kayda Git çalışma dosyaları değiştirilmeden eşitlendi; önceki 117 değiştirilmiş/takip dışı dosyanın içerikleri byte düzeyinde karşılaştırılıp korundu. Asıl klasörün frontend derlemesi de geçti. Geçici arayüz önizlemesi kapatıldı; Docker veya yerel API başlatılmadı.
