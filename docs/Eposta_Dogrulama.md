# E-posta doğrulama

29 Kasım 2026

Yeni kayıtta posta hizmeti ayarlıysa doğrulama e-postası hazırlanır. Kayıt otomatik giriş yapmaz; önceki kayıt sonrası başarı ve ayrı giriş akışı korunur. Eski hesaplar **Profil → E-postanı doğrula → Doğrulama bağlantısı gönder** yolunu kullanır. E-postadaki bağlantı açılır ve **E-postamı doğrula** düğmesine basılır. Profildeki durum **Doğrulandı** olur, gönderme alanı gizlenir.

Postalar bu aşamada kullanıcının seçtiği yerel Mailpit test kutusuna gelir: `http://127.0.0.1:8025`. Gerçek Gmail/Outlook teslimi henüz kurulmadı. SMTP ve çalışma komutları [şifre yenileme belgesindeki](Sifre_Yenileme.md) ile aynıdır. Yeni gizli ayar veya bağımlılık gerekmez.

## Davranış ve güvenlik

- Bağlantı 24 saat geçerlidir, rastgele 256 bit token içerir ve tek kullanımlıktır. Yalnızca SHA-256 özeti saklanır.
- Doğrulama token'ı şifre yenileme token'ından ayrı tabloda saklanır. Birinin bağlantısı diğer işlem için kullanılamaz.
- Token, kullanıcı kimliği ve gönderildiği e-posta adresiyle bağlıdır. Hesabın adresi değişmişse önceki bağlantı kabul edilmez.
- Profildeki istek oturum, izinli Origin ve CSRF ister. Adres/hesap istek gövdesinden seçilemez; sunucu mevcut hesabı kullanır.
- Hesap başına 15 dakikada en fazla 3 yeniden gönderim isteği, IP başına 20 istek ve 20 doğrulama denemesi vardır. İlk kayıt e-postası ayrıca mevcut kayıt deneme sınırıyla korunur.
- Yeniden başarılı gönderimde önceki link geçersiz olur. SMTP başarısızsa eski kullanılabilir bağlantı korunur. Zaten doğrulanmış hesaba tekrar e-posta gönderilmez.
- Bağlantı sabit `PUBLIC_APP_URL` ayarından üretilir. Token `#token=...` fragment'indedir, HTTP erişim loguna ve Referer'a girmez. Sayfa açılınca URL'den temizlenir, bellekte tutulur. Tam yenileme sonrası e-postadaki link tekrar açılmalıdır.
- GET veya sayfayı açmak hesabı değiştirmez. Açık onay düğmesi POST yapar; e-posta tarayıcısı/önizlemesi doğrulamayı kendiliğinden tüketmez.
- Doğrulama için açık oturum şart değildir. Linki açan konuk otomatik giriş yapmaz. Başka hesapla açık oturum varsa hesap değiştirilmez; yalnızca linkin ait olduğu hesabın adresi doğrulanır.
- Mevcut şifre, oturumlar, rol, avatar, kütüphane ve gizlilik ayarları korunur. Profil paylaşımı açılmaz.
- Profilde önceden ad/biyografi kaydedilmiş olsa bile başka sekmede doğrulamadan sonra pencere odağı/görünürlüğü yenilenince doğrulama etiketi güncellenir.
- Kayıt sırasında SMTP hatası hesabın oluşmasını engellemez veya hesabı doğrulanmış yapmaz. Profilde yeniden bağlantı istenebilir. Gönderim 202 kabul yanıtıdır, teslim garantisi değildir.
- Üretim öncesi kalıcı posta kuyruğu/yeniden deneme ve gerçek sağlayıcı ayarları hâlâ gereklidir. Mevcut görevler uygulama belleğindedir.
- Bu aşamada doğrulanmamış mevcut hesapların giriş/kütüphane gibi çalışan özellikleri kısıtlanmadı. Doğrulanmamış hesaplara hangi işlemlerin kapatılacağı ayrı bir ürün kararıdır. E-posta değiştirme henüz yapılmadı; [Google girişi](Google_Giris.md) sonraki adımda tamamlandı. Gerçek gönderime geçiş için [SMTP kurulum notları](Gercek_Eposta_Kurulumu.md) kullanılabilir.

## API ve veritabanı

| Uç | Erişim / sonuç |
|---|---|
| `POST /api/account/email-verification` | Oturum/Origin/CSRF; adres mevcut hesaptan. 202 istek alındı veya 200 zaten doğrulandı. Yanıtta `message` ve `isEmailVerified` |
| `POST /api/auth/verify-email` | Origin + `{ "token": "..." }`; 200 doğrulandı, 400 geçersiz/kullanılmış/eski link, 422 bozuk veri, 429 deneme sınırı |

Yeni sayfa: `/eposta-dogrula`. Eksik linkte giriş/profil üzerinden yeni link isteme açıklaması, ağ hatasında yeniden deneme, başarıda giriş veya profile dönüş bağlantısı vardır.

Yeni migration: `0008_email_verification`. `email_verification_tokens` tablosunda `user_id` PK/FK, benzersiz `token_hash`, gönderilen `email` ve indeksli `expires_at` alanları bulunur. Mevcut hesapların `is_email_verified` değeri kendiliğinden değiştirilmez.

```powershell
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
```

API yeniden başlatılmalıdır; arayüz Vite ile güncellenir.

## Dosyalar

- `backend/app/email_verification.py`: gönderim ve doğrulama.
- `backend/app/auth.py`: kayıt sonrası isteğe bağlı ilk e-posta.
- `backend/app/auth_models.py`, `backend/migrations/versions/0008_email_verification.py`: tablo/model.
- `frontend/src/components/EmailVerificationRequest.tsx`: profilden bağlantı isteme.
- `frontend/src/pages/EmailVerificationPage.tsx`: bağlantıyı onaylama.
- `frontend/src/pages/AccountPage.tsx`: doğrulama etiketi ve canlı durum.
- `frontend/src/auth/AuthContext.tsx`: pencere/sekme tekrar görünür olunca oturum yenileme.

## Testler

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q --tb=short
npm --prefix frontend run build
npm --prefix frontend run test:e2e -- verification-ui.spec.ts email-verification.spec.ts --project=desktop --project=tablet --project=mobile --project=narrow --project=verification --no-deps
```

Backend testlerinde doğrulama e-postası varsayılan olarak taklit edilir; gerçek `.env` SMTP bilgileri kullanılmaz. Özelliğe özel testler e-postayı yakalayıp hash/süre, tek kullanım, adres değişikliği, hesap ayrımı, Origin/CSRF, SMTP hatası, rate limit, farklı amaçtaki token ve eşzamanlı kullanımı denetler.

Tarayıcı testleri yalnızca rastgele test şemasındaki `VerifyDemo` hesabını kullanır. Mailpit'e gerçek SMTP gönderir ve gelen linki konuk penceresinde açar. Onay öncesi hesabın doğrulanmadığını, onay sonrası konuğun giriş yapmadığını, açık profil taslağındaki durumun güncellendiğini ve dört boyutta sayfanın sığdığını kontrol eder. Kullanıcının gerçek hesabı doğrulanmaz veya değiştirilmez.

29 Kasım kontrolünde 115 sunucu testi ve 5 yeni doğrulama tarayıcı senaryosu geçti. Derleme başarılı, lint'te yeni hata yok; önceki 5 uyarı sürüyor. Alembic model farkı yok.

Mevcut kayıt/giriş/profil/avatar/gizlilik akışı masaüstünde ve 320 px ekranda ayrıca geçti. Regresyon kontrolünde fotoğraf yüklemenin testteki 5 saniyelik beklemeye takıldığı görüldü; bekleme, yükleme isteğinin zaten kullandığı 15 saniyelik bütçeyle eşleştirildi. Giriş formu ve şifre yenileme kontrolleri de geçti. Tüm eski E2E paketi yeniden çalıştırılmadı.

Kaynak: [OWASP e-posta doğrulama rehberi](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html).
