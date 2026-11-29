# Şifremi unuttum ve yerel test e-postası

29 Kasım 2026

Giriş ekranındaki **Şifremi unuttum** bağlantısı artık çalışır. Kullanıcı hesabındaki e-postayı yazar, e-postadaki bağlantıyı açar ve yeni şifresini iki kez girer. Başarıda giriş ekranına döner. Otomatik oturum açılmaz ve tüm eski oturumları iptal edilir. Puan, profil, avatar ve kütüphane bilgileri değişmez. Sonraki adımlarda [e-posta doğrulama](Eposta_Dogrulama.md) ve [Google girişi](Google_Giris.md) de tamamlandı.

## Bu aşamada e-postalar nerede?

Kullanıcı yerel test kutusuyla ilerlemeyi seçti. Mailpit, uygulamanın gönderdiği gerçek SMTP e-postalarını bilgisayarda yakalar. **Gmail/Outlook gelen kutusuna teslim etmez.**

- Uygulama: `http://127.0.0.1:5173/giris`
- Şifremi unuttum: `http://127.0.0.1:5173/sifremi-unuttum`
- Test posta kutusu: `http://127.0.0.1:8025`
- Yerel SMTP: `127.0.0.1:1025`

Test kutusunda şifre yenileme bağlantıları bulunduğu için ekranını/kopyasını herkese açık paylaşma. Kutudaki otomatik test e-postaları gerçek hesaplara ait değildir; silinen test şemasına ait bağlantılar daha sonra çalışmaz. Bu kutu yalnızca localhost'a açılır, dış ağlara servis edilmez. Mesajlar container yeniden oluşturulduğunda kaybolabilir.

## Kurulum

Proje kökünde, Docker Desktop açıkken:

```powershell
backend/.venv/Scripts/python.exe scripts/prepare_mail_env.py
docker compose --profile mail up -d --wait db mailpit
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765
```

İkinci terminal:

```powershell
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

`prepare_mail_env.py` sadece eksik satırları ekler, mevcut ayar/parola/anahtarları değiştirmez veya göstermez. Ayarlar kökteki `.env` içinde yer alır:

```dotenv
PUBLIC_APP_URL=http://127.0.0.1:5173
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
MAIL_FROM=noreply@gamevault.example.com
MAIL_SECURITY=none
MAIL_USERNAME=
MAIL_PASSWORD=
```

API ayarlar değişince yeniden başlatılmalıdır. Mailpit Compose'da isteğe bağlı `mail` profilindedir. Günlük kapatma: Vite/API terminallerinde Ctrl+C, ardından `docker compose --profile mail stop db mailpit`; kullanıcı mola istiyorsa Docker Desktop da kapatılır.

## Güvenlik ve ürün kuralları

- Aynı genel yanıt kayıtlı, kayıtsız, pasif ve yerel şifresi olmayan hesaplarda kullanılır. Kullanıcının hesap varlığı açıklanmaz.
- İstek, e-postayı göndermeden önce 202 ile kabul edilir. Mesaj **gönderilecek** der; bu yanıt dış sağlayıcının teslim onayı değildir.
- Hesap sorgusu/SMTP arka plan görevinde çalışır; public istekte hesap varlığına göre SMTP bekleme farkı oluşturulmaz.
- Bağlantı 15 dakika geçerli, rastgele 256 bit ve tek kullanımlıktır. DB'de açık token yerine SHA-256 özeti saklanır.
- Kullanıcı başına tek güncel bağlantı vardır. Yeni e-posta başarıyla gönderilince eski bağlantı geçersiz olur. SMTP hatasında önceki bağlantı korunur.
- Token URL'nin `#token=...` fragment'indedir; HTTP erişim loguna/Referer'a gitmez. Yeni şifre sayfası token'ı bellekte tutup URL'den temizler. Bu nedenle aynı sekmeyi yenileyince e-postadaki bağlantıyı yeniden açmak gerekir.
- Bağlantı adresi kullanıcıdan gelen Host/Origin'den değil sabit `PUBLIC_APP_URL` ayarından oluşturulur.
- Yeni şifre kayıt politikasıyla aynı, 15–128 karakterdir. İstemci tekrarı kontrol eder; sunucu gerçek uzunluğu ve token'ı ayrıca doğrular.
- Şifre yenileme hesabı veya profili herkese açmaz, e-postayı doğrulanmış saymaz, Google hesabı için yerel şifre oluşturmaz.
- Başarıdan sonra tüm sunucu oturumları silinir ve kullanıcı normal giriş yapar. Şifre değişikliği bildirimi ayrıca e-postayla gönderilir; bu bildirimde şifre bulunmaz.
- Link oluşturma ve kullanma aynı kullanıcı satır kilidini paylaşır. Eşzamanlı iki kullanımdan yalnızca biri başarıya ulaşabilir.
- 15 dakikada IP başına 20 bağlantı isteği, e-posta başına 3 istek, IP başına 20 şifre kaydetme denemesi. Limit kayıtlı olmayan adreslere de uygulanır.
- Origin kontrolü zorunludur. Bu anonim iki uçta oturum CSRF token'ı aranmaz; sıfırlama için e-postadan gelen güçlü token zorunludur.
- Eksik e-posta ayarı herkese aynı 503 hatasını verir. SMTP/DB hatalarında ham hata, token, e-posta gövdesi veya kimlik bilgisi loglanmaz; yalnızca hata sınıfı yazılır.

## Dosyalar ve API

- `backend/app/password_reset.py`: token üretme/kullanma, limit ve oturum iptali.
- `backend/app/mailer.py`: standart SMTP gönderimi, isteğe göre STARTTLS veya SSL.
- `backend/app/auth_models.py`: `PasswordResetToken` modeli.
- `backend/migrations/versions/0007_password_reset.py`: `password_reset_tokens` tablosu, eski veri korunur.
- `frontend/src/pages/PasswordRecoveryPage.tsx`: iki yeni ekran, doğrulama ve hata durumları.
- `frontend/src/pages/AuthPage.tsx`: aktif şifremi unuttum bağlantısı ve yenileme başarı bildirimi.
- `scripts/prepare_mail_env.py`, `.env.example`, `compose.yaml`: yerel kurulum.

| Uç | İstek | Sonuç |
|---|---|---|
| `POST /api/auth/forgot-password` | `{ "email": "adres@example.com" }` | Genel 202 kabul mesajı, varsa arka planda e-posta |
| `POST /api/auth/reset-password` | `{ "token": "…", "password": "…" }` | 200 başarı; geçersiz/eski token 400, politika 422, limit 429 |

## Gerçek e-posta ve yayın için sonraki hazırlık

Güncel bağlantı kontrolü ve sağlayıcı kurulum adımları: [Gerçek e-posta kurulumu](Gercek_Eposta_Kurulumu.md). SMTP bağlantısı, `python -m app.mail_check` ile mesaj gönderilmeden kontrol edilebilir. Gönderen hesabı henüz seçilmedi; Mailpit çalışmaya devam eder.

Gerçek gönderim için kullanıcı SMTP sağlayıcısı/alan adı seçmeli. `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`, `MAIL_USERNAME`, `MAIL_PASSWORD` o sağlayıcının ayarlarıyla değiştirilir. Şifre yalnızca yerel/güvenli sunucu ayarına girilir. `MAIL_SECURITY=starttls` veya `ssl` kullanılır. Kimlik bilgilerini TLS olmadan göndermeye izin verilmez.

Geliştirme dışında `PUBLIC_APP_URL` HTTPS, çerez Secure ve Origin listesi HTTPS olmalıdır. SMTP TLS zorunludur. Mevcut e-posta görevleri uygulama belleğinde yürür; kalıcı kuyruk/otomatik retry yoktur. API görevi kabul ettikten sonra kapanırsa e-posta kaybolabilir. Bu yerel aşamada tekrar bağlantı istemek yeterlidir. Yayın öncesinde kalıcı kuyruk, teslim takibi, sağlayıcı limitleri ve SPF/DKIM/DMARC ele alınmalıdır. Sağlayıcı seçilmeden gerçek teslim çalışıyor denmemelidir.

## Testler

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q --tb=short
npm --prefix frontend run build
npm --prefix frontend run test:e2e -- recovery-ui.spec.ts password-reset.spec.ts --project=desktop --project=tablet --project=mobile --project=narrow --project=recovery --no-deps
```

Tarayıcı testleri için DB ve Mailpit açık olmalıdır. Test sunucusu SMTP ayarlarını zorunlu olarak localhost'a yönlendirir; `.env` içindeki gerçek sağlayıcı ayarları testte kullanılmaz. `RecoveryDemo` hesabı yalnızca rastgele izole test şemasında oluşturulur; gerçek `Awake` veya diğer hesaplara dokunulmaz. Tam E2E sırası katalog/hesap → kişisel → Gemini → admin → recovery şeklindedir. Gerçek Gemini çağrısı yapılmaz.

29 Kasım kontrolünde 102 backend testi ve 5 yeni şifre yenileme tarayıcı senaryosu geçti. Mevcut hesap/profil kontrollerinde 7 senaryo ilk koşuda geçti; dar ekrandaki senaryo kısa bekleme nedeniyle takıldı. Ekran görüntüsünde doğru sayfanın açıldığı doğrulandı, iki bekleme API zaman bütçesiyle eşleştirildi ve dar ekran senaryosu tek başına geçti. Derleme başarılı, Alembic model farkı yok. Lint'te yeni hata yok; önceki 5 React uyarısı sürüyor. Tüm eski E2E paketi bu adımda yeniden çalıştırılmadı.

Kaynaklar: [OWASP şifre yenileme rehberi](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Mailpit Docker kurulumu](https://mailpit.axllent.org/docs/install/docker/).
