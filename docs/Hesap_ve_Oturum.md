# Kayıt, giriş ve oturum

1 Kasım 2026

Bu adımda e-posta/şifreyle kayıt, giriş, oturumu yeniden yükleme ve sunucudan çıkış tamamlandı. Giriş/kayıt ekranları Figma'dan masaüstü ve mobil arayüze aktarıldı. Yerel başlangıç: `http://127.0.0.1:5173/` oyun menüsü.

## Kullanıcı akışı

- Kayıtta 3–24 karakterlik kullanıcı adı (A–Z, a–z, rakam, alt çizgi), e-posta ve 15–128 karakterlik şifre alınır.
- Kayıt kullanıcı/profil oluşturur; oturum açmaz veya oturum çerezi göndermez. “Hesabın oluşturuldu. Devam etmek için giriş yap.” bildirimiyle giriş ekranı açılır. Kullanıcı e-posta/şifresiyle ayrıca giriş yapar. Aynı e-posta veya kullanıcı adı farklı harf büyüklüğüyle tekrar kaydedilemez.
- `/` adresinde oyun menüsü açılır. Kayıtlı oturumu olan kullanıcı adını/avatarını ve tüm bölüm bağlantılarını görür; yöneticiye Yönetim de açılır. Konuk kullanıcı Keşfet veya Giriş yap üzerinden giriş ekranına geçer, oradaki Konuk olarak devam et bağlantısıyla kayıt olmadan `/kesfet` alanına ulaşır. Kişisel menüler kilitlidir; seçilince giriş uyarısı ve ilgili bölüme dönüşü koruyan giriş bağlantısı gösterilir.
- Girişte açık bir `sonraki` adresi varsa güvenli yerel hedef korunur; yoksa oyun menüsüne dönülür. Ana logo da oyun menüsüne gider. Menü fare/dokunma, Tab, yukarı/aşağı ok ve Enter ile kullanılabilir.
- Giriş hatasında hesabın varlığına göre farklı mesaj verilmez. Formdaki boş/geçersiz alanlar kendi altında açıklanır.
- Yenileme ve tarayıcıyı yeniden açmada oturum en fazla 7 gün korunur. Girişte eski tarayıcı oturumu değiştirilir.
- Çıkış onayı iptal edilebilir. Çıkış isteği başarısız olursa kullanıcıya başarı gösterilmez; yeniden deneme sunulur. Başarılı çıkış sunucudaki oturum kaydını siler.
- Konuk menüsündeki beyaz/turuncu uyarıdan Giriş yap'a geçilebilir. Başarılı girişten sonra istenen izinli iç sayfaya dönülür; dış adrese yönlendirme kabul edilmez.
- Profil, oturum sahibinin gerçek kullanıcı adı/e-posta bilgisini gösterir. Sonraki geliştirmede [kütüphane ve puanlama](Kutuphane_ve_Incelemeler.md) bağlandı; oyuncu karakteri hesaplaması henüz eklenmedi.

29 Kasım güncellemesi: [Şifre yenileme](Sifre_Yenileme.md) ve [e-posta doğrulama](Eposta_Dogrulama.md) yerel test kutusuyla çalışır. Yeni normal kayıt bağlantıyı onaylayana kadar `false` kalır. Şifre yenilemek e-postayı doğrulanmış yapmaz. [Google girişi ve açık hesap bağlama](Google_Giris.md) kodu/testleri hazır; gerçek istemci bilgileri yerel ayarlara eklendi, API’de etkin ve kullanıcı Google adımını başarıyla denediğini bildirdi. Google ile oluşturulan veya açıkça bağlanan hesapta Google’ın doğruladığı aynı e-posta doğrulanmış kabul edilir.

## Sunucu

`0002_accounts` migration'ı `users`, `profiles`, `auth_sessions`, `auth_throttles` tablolarını ekler. Mevcut oyun verisi korunur. Güncelleme komutu:

```powershell
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.lock -e "backend[test]"
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
npm --prefix frontend ci
```

| Uç | Görevi |
|---|---|
| `POST /api/auth/register` | Kullanıcı/profil oluştur; başarı mesajı döndür, oturum açma |
| `POST /api/auth/login` | Bilgileri doğrula, yeni oturum aç |
| `GET /api/auth/me` | Mevcut kullanıcı/CSRF belirteci; konukta null |
| `POST /api/auth/logout` | Oturumu sunucudan sil, çerezi temizle |
| `GET /api/account` | Yalnızca oturum sahibinin hesap bilgisi |
| `PUT /api/account/profile` | Görünen ad ve biyografiyi kaydetme; oturum, Origin ve CSRF gerekli |

Şifreler pwdlib üzerinden Argon2id ile özetlenir. Rastgele 256 bitlik oturum belirtecinin yalnızca SHA-256 özeti veritabanındadır. Oturum çerezi `HttpOnly`, `SameSite=Lax`, `Path=/api` özelliklerine sahiptir. Kimlik belirteci localStorage'a yazılmaz.

Değiştiren auth isteklerinde izinli Origin zorunludur. Çıkış ayrıca oturuma bağlı `X-CSRF-Token` başlığını doğrular. Bu belirteç CSRF eşleştirmesi için JSON'dan alınır ve frontend belleğinde tutulur. GET oturum kontrolü çerezi değiştirmez; geç gelen bir kontrol yanıtı yeni girişin çerezini silemez.

Başarısız girişler de sayılacak şekilde PostgreSQL'de 15 dakikalık deneme pencereleri tutulur: hesap başına 10, istemci adresi başına 50 giriş; adres başına 10 kayıt denemesi. Sınır aşımında 429/Retry-After döner. Süresi dolmuş veya pasif kullanıcıya ait oturumlar kabul edilmez.

HTTP yalnızca yerel geliştirme içindir. Geliştirme dışındaki yapılandırmada `AUTH_COOKIE_SECURE=true` ve HTTPS Origin listesi zorunludur. Örnek ayarlar `.env.example` içindedir. İzinli Origin'ler açık adres listesiyle sınırlandırılır; genel CORS izni verilmez. Şifreler/oturum belirteçleri hata yanıtlarına veya uygulama loglarına yazılmaz.

## Kontrol sonucu

- 16 gerçek PostgreSQL/API testi geçti: benzersizlik, özet/çerez özellikleri, oturum değiştirme, süre aşımı, pasif hesap, CSRF/Origin, deneme sınırı ve çıkış sonrası eski çerezin reddedilmesi dahil.
- Katalog ile birlikte 43 Chromium tarayıcı senaryosu geçti; mobil filtre testi masaüstünde uygulanmadığından 1 atlama var. Son mobil/profil düzenlemeleri 8 hesap senaryosuyla tekrar doğrulandı.
- Üretim derlemesi başarılı; Alembic model–migration karşılaştırmasında eksik işlem yok.
- Tarayıcı testleri artık ayrı 8766/5174 portlarında, rastgele `test_gamevault_…` şemasında çalışır. Oluşturulan test hesapları asıl kullanıcı tablolarına eklenmez; test şeması bitişte temizlenir.

## Kaynaklar

- [FastAPI: pwdlib/Argon2 şifre doğrulama](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/) — yalnızca şifre özetleme yaklaşımı kullanıldı; oturumlar JWT değildir.
- [OWASP: şifre ve giriş önerileri](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP: oturum yönetimi](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP: CSRF önleme](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
