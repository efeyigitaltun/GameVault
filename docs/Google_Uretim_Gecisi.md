# Google girişini canlı ve yerel ortam için ayırma

Son kontrol: 5 Aralık 2026

## Mevcut durum

Canlı site: https://gamevault-e.me. Ayrı bir Google Cloud projesi ve web istemcisi oluşturuldu. Kullanıcı yeni anahtarı kaydettiğini bildirdi. İlk ortam güncellemesinden sonra Client ID'nin eski kaldığı görüldü; kullanıcıya doğru Production ID'si verildi. Düzeltme sonrasında **Render'da yeni `409474893964-…` Client ID'si kayıtlı olarak doğrulandı**. Yeni dağıtım `dep-dc9vkdm8bjmc738fb7ig` **Live**; uygulama kodu `b927da4` olarak kaldı. Secret değeri okunmadı veya karşılaştırılmadı.

Canlı siteden gerçek **Google ile devam et** düğmesiyle Google hesap seçimine ulaşıldı. Google'a giden istekte yeni Production Client ID'si, `https://gamevault-e.me/api/auth/google/callback` ve yalnızca `openid email` kapsamı görüldü. Hesap seçimi kullanıcıya bırakıldı. Kullanıcı Google girişini tamamladığını bildirdi; ardından **`https://gamevault-e.me/profil` ekranında mevcut `Awake0` hesabının açıldığı doğrulandı**. Profilde e-posta doğrulanmış, **“Google hesabın bağlı”** yazısı ve **3 puan kaydı** görüldü. Böylece yeni istemci ve kullanıcı tarafından girilen secret ile gerçek giriş ve uygulamaya dönüş başarılı oldu. Secret'ın kendisi okunmadı.

Denemeden önce açık olan `efeyigit` hesabı normal çıkış akışıyla kapatıldı. Kullanıcı Google'da başka mevcut hesabı (`Awake0`) seçti; bu, eski hesabın kaybolduğu veya yeniden oluşturulduğu anlamına gelmez. Test sırasında elle hesap bağlama, veri veya rol değişikliği yapılmadı. Profilde görülen sayılar kaydedildi; tüm veritabanının önce/sonra karşılaştırması veya yönetici işlemleri yeniden test edilmedi.

Kullanıcı, yeni uygulamayı Testing durumundan Production durumuna geçirmeyi açıkça onayladı. Audience ekranındaki son onay gönderildi. Kısa bir tarayıcı bağlantı kesintisinden sonra **`In production` durumu ve `Back to testing` düğmesi görüldü**; yayın geçişi doğrulandı. Bu durum, Google marka doğrulamasının tamamlandığı anlamına gelmez.

## Yeni canlı ortam ayarları

| Alan | Değer |
| --- | --- |
| Google hesabı | efeyigitaltun0@gmail.com |
| Proje adı | GameVault Production |
| Proje kimliği | gamevault-production |
| Proje numarası | 409474893964 |
| Uygulama adı | GameVault |
| Audience | External |
| İstemci adı / türü | GameVault Production Web / Web application |
| Client ID (gizli değildir) | `409474893964-i5pm2sl3csoihjhppa6kgdunb61in8d5.apps.googleusercontent.com` |
| JavaScript origin | `https://gamevault-e.me` |
| Redirect URI | `https://gamevault-e.me/api/auth/google/callback` |
| İzinler | `openid`, `https://www.googleapis.com/auth/userinfo.email` |
| Authorized domain | `gamevault-e.me` |

Gmail, Drive, Calendar veya profil kapsamı eklenmedi. Yerel geliştirme adresleri yeni üretim istemcisine eklenmedi.

Kaydedilen uygulama bağlantıları:

- Hakkında: https://gamevault-e.me/hakkinda.html
- Gizlilik: https://gamevault-e.me/gizlilik.html
- Kullanım koşulları: https://gamevault-e.me/kullanim-kosullari.html

## Kullanıcının tamamlayacağı gizli anahtar adımı

Yeni istemci oluşturulduğunda gösterilen Client secret okunmadı, sohbete yazılmadı veya dosyaya alınmadı. 5 Aralık'ta oluşturma penceresi artık açık değildi. İstemci sayfasının **Information and summary** panelinde Google, mevcut secret'ın tekrar görüntülenemediğini veya indirilemediğini açıkça belirtti. Aynı panelde **Add secret** seçeneği bulundu; kullanıcı yeni anahtar oluşturma ve Render'a kaydetme adımına yönlendirildi, ardından kaydettiğini bildirdi. Secret'ın kendisi kontrol edilmedi. Gizli anahtar veya JSON dosyası projeye, Git'e veya sohbete eklenmemeli.

1. Audience ekranında yeni projenin `In production` olduğu doğrulandı.
2. Yeni `GOOGLE_CLIENT_ID` Render'da doğrulandı. `GOOGLE_CLIENT_SECRET` kullanıcı tarafından girildi; eşleşmesi başarılı gerçek Google girişiyle doğrulandı.
3. Ortam güncellemesi mevcut `b927da4` derlemesiyle Live oldu. Yeni kod derlemesi yapılmadı.
4. Gerçek Google girişinden mevcut `Awake0` hesabına dönüş doğrulandı. Profil ekranı kullanıcıya açık bırakıldı. E-posta/şifreyle açılmış ve Google'a henüz bağlanmamış hesaplar kendiliğinden bağlanmaz; bu ayrı ve açık bir bağlama işlemidir.
5. **Tamamlandı (5 Aralık):** Asıl proje klasöründeki Git dışında tutulan `.env.hosting` ve `.env.render-import`, Render'daki çalışan Production Google kimliği ve secret ile eşitlendi. `.env.hosting` içindeki iki alan güncellendi; `.env.render-import` içinde eksik olan iki Google alanı eklendi. Diğer ayarlar ve Google dışındaki dosya içeriği korunarak kontrol edildi. Yerel geliştirme `.env` dosyasının değişmediği dosya özetiyle doğrulandı. İki yayın dosyasının da Git tarafından yok sayıldığı ve takip edilmediği kontrol edildi.

   Aktarım için Render'ın **Export → Download .env** arayüzü kullanıldı. Değerler yalnızca yerel işlem belleğinde işlendi; sohbete veya komut çıktısına yazılmadı. İşlem tamamlanınca görev için indirilen `Downloads/gamevault-ef.env` geçici dosyası kaldırıldı. Gizli dosyalar bu worktree'ye alınmadı; Render ayarlarında yeni değişiklik veya dağıtım yapılmadı.

Render Environment: https://dashboard.render.com/web/srv-dc60j956e07s73cdgdrg/env

Google Audience: https://console.cloud.google.com/auth/audience?authuser=0&project=gamevault-production

Google Clients: https://console.cloud.google.com/auth/clients?authuser=0&project=gamevault-production

## Korunacak mevcut yapılandırma

- Yerel `.env` değiştirilmedi; geliştirme istemcisi ve anahtarı korundu. `campus-479407` istemcisinden yalnızca artık kullanılmayan canlı origin/callback kayıtları çıkarıldı; ayrıntılar aşağıda.
- `PUBLIC_APP_URL=https://gamevault-e.me`
- `AUTH_ALLOWED_ORIGINS=https://gamevault-e.me,https://gamevault-ef.onrender.com`
- Neon, Gemini, Resend ve yedekleme ayarları bu geçişten etkilenmemeli.
- Uygulama Google hesaplarını kalıcı `sub` kimliğiyle ilişkilendirir. Bu adımda veritabanı veya kullanıcı rolleri değiştirilmedi.

## Geliştirme istemcisinin temizlenmesi — tamamlandı

5 Aralık'ta yerel `.env` dosyasının eski geliştirme istemcisini ve `PUBLIC_APP_URL=http://127.0.0.1:5173` değerini kullandığı, gizli anahtar gösterilmeden doğrulandı. Başarılı Production geçişinden sonra `campus-479407` projesindeki **GameVault Local** istemcisi düzenlendi.

Kaldırılan kayıtlar:

- JavaScript origins: `https://gamevault-ef.onrender.com`, `https://gamevault-e.me`
- Redirect URIs: `https://gamevault-ef.onrender.com/api/auth/google/callback`, `https://gamevault-e.me/api/auth/google/callback`

Korunan redirect URI: **`http://127.0.0.1:5173/api/auth/google/callback`**. Yerel sunucu akışı için JavaScript origin alanı boş bırakıldı; bu akışta zorunlu değildir. Client ID, secret ve diğer proje özellikleri değiştirilmedi. Ayarlar kaydedilip istemci yeniden açıldığında yalnızca bu yerel callback'in kaldığı doğrulandı.

Ayrı Production istemcisinde `https://gamevault-e.me` origin'i ve `https://gamevault-e.me/api/auth/google/callback` kaydı korunmuş olarak görüldü. Render'a dokunulmadı veya yeni dağıtım yapılmadı. Yerel servisler/Docker başlatılmadı; yerel Google girişi bu temizlikten sonra yeniden denenmedi. Doğrulama, Google'da kalıcı adres kayıtları ve yerel public origin eşleşmesiyle sınırlıdır.

Yeni Production istemcisiyle **canlı Google girişi başarılı**; yerel yayın ayar kopyaları eşitlendi ve eski geliştirme istemcisindeki canlı adresler temizlendi. Google marka doğrulaması tamamlandı iddiası yoktur.
