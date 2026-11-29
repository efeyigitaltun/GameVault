# Google ile giriş

29 Kasım 2026

Uygulama ve testler hazır. Kullanıcı Google Cloud istemcisini oluşturdu ve bilgileri yerel `.env` dosyasına kaydetti. API yeniden başlatıldı; yerel yapılandırmada Google girişi etkin. Gerçek Google hesabıyla giriş/bağlama için son kullanıcı denemesi bekleniyor. Mevcut e-posta/şifre girişi çalışmaya devam eder.

## Kullanıcı açısından

- Giriş ve kayıt ekranlarında **Google ile devam et** bulunur. Mobilde de görünür.
- İlk Google girişinde hesap oluşturulur ve oturum açılır. E-posta/şifreyle normal kayıt ise eskisi gibi ayrıca giriş gerektirir.
- Yeni Google hesabına `Oyuncu_…` biçiminde benzersiz bir kullanıcı adı verilir. Görünen ad Profil’i düzenle alanından değiştirilebilir. Google fotoğrafı alınmaz; mevcut avatar seçimi/yükleme kullanılabilir.
- Aynı Google hesabıyla tekrar giriş aynı GameVault hesabını açar.
- E-postası daha önce normal kayıtla kullanılmışsa hesaplar kendiliğinden birleştirilmez. Kullanıcı önce şifresiyle giriş yapar, Profil’de **Google hesabını bağla** düğmesini kullanır.
- Bağlanacak Google hesabının e-postası mevcut GameVault hesabıyla aynı olmalıdır. Kütüphane, puanlar, görünen ad, avatar, gizlilik ve yetkiler korunur. Google e-postayı doğruladığından bu adreste doğrulama durumu güncellenir.
- İptal, bağlantı hatası, yanlış Google hesabı ve süresi dolmuş bağlantı için açıklama/yeniden deneme vardır. Google bilgileri eksikse düğme kapalıdır ve nedeni görünür.

## Google Cloud kurulumu

1. [Google Cloud Console](https://console.cloud.google.com/) içinde `GameVault` isimli bir proje oluştur veya mevcut uygun projeyi seç.
2. **Google Auth Platform** bölümünde başlangıç/Branding formunu doldur: uygulama adı `GameVault`, destek ve iletişim e-postası kendi adresin. Kişisel Gmail ile denemek için Audience bölümünde **External** seç; ilk aşamada test durumunda kalabilir. Test kullanıcı listesi istenirse deneyeceğin adresi ekle.
3. **Clients → Create client → Web application** seç. İstemci adı örneğin `GameVault Local` olabilir.
4. **Authorized redirect URIs** alanına şu adresi aynen ekle (sonunda ek `/` yok):

   ```text
   http://127.0.0.1:5173/api/auth/google/callback
   ```

   Bu sunucu akışında JavaScript origin alanı zorunlu değildir. Alanı doldurmak istersen origin `http://127.0.0.1:5173` olur. Dönüş adresini origin alanına yazma.
5. İstemciyi oluştur. Client ID ve Client secret değerlerini yalnızca bilgisayarındaki proje kökündeki `.env` içine ekle:

   ```dotenv
   GOOGLE_CLIENT_ID=istemci_kimligi.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=istemci_gizli_anahtari
   ```

   Bu alanlar `scripts/prepare_google_env.py` ile boş olarak hazırlandı; önceki PostgreSQL/Gemini/e-posta ayarları değiştirilmedi. Secret değerini sohbete, frontend dosyalarına veya `VITE_` değişkenine yazma. `.env` Git dışında tutulur.
6. API’yi yeniden başlat. Tarayıcıda **http://127.0.0.1:5173/** adresini kullan. `localhost` farklı bir origin olduğu için bu kurulumda Google başlangıcı oradan kabul edilmez. Yapılandırılmış `PUBLIC_APP_URL` ve dönüş adresi aynı kalmalıdır.
7. Mevcut hesabında önce normal giriş → Profil → Google hesabını bağla. Ardından çıkış yapıp Google ile devam et. Yeni hesap denemesi için başka bir Google adresi kullanabilirsin.

İstenen Google izinleri yalnızca `openid email` kapsamındadır. Gmail mesajları, Drive veya Google şifresi alınmaz. Servis hesabı ya da Gemini API anahtarı bu girişin yerine geçmez.

## Uygulama ve veritabanı

Migration: `0009_google_login`. Güncellemeden önce yerel özel yedek alındı; mevcut kullanıcıların yetki, aktiflik ve doğrulama durumlarının korunduğu karşılaştırıldı. Alembic model farkı yok.

```powershell
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.lock -e "backend[test]"
backend/.venv/Scripts/python.exe scripts/prepare_google_env.py
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
```

| Uç | İşlev |
|---|---|
| `GET /api/auth/google` | `enabled` ve yalnızca mevcut oturuma ait `linked` durumu; gizli bilgi içermez |
| `POST /api/auth/google/start` | Origin doğrulaması; `{nextPath, link}` ile tarayıcıya bağlı giriş başlatır. Bağlama için oturum ve CSRF gerekir |
| `GET /api/auth/google/callback` | Google dönüşünü doğrular, tek kullanımlık işlemi tüketir ve uygulamaya döner |

Yeni tablolar:

- `google_identities`: Google’ın değişmeyen `sub` kimliği → kullanıcı. Google kimliği ve kullanıcı bağlantısı ayrı ayrı benzersizdir. Bir kullanıcıya bir Google hesabı bağlanır.
- `google_login_states`: 10 dakikalık giriş/bağlama işlemleri. State, tarayıcı belirteci ve nonce hash olarak; PKCE doğrulayıcısı işlem süresince sunucuda tutulur. İşlem tamamlanınca kayıt atomik olarak silinir. Süresi geçenler sonraki başlangıçta temizlenir.

Giriş sonrası uygulamanın mevcut HttpOnly, SameSite=Lax, 7 günlük sunucu oturumu kullanılır. Google access/refresh/ID tokenları saklanmaz; frontend’e verilmez. `google-auth` kimlik imzasını, issuer, audience, iat/expiry alanlarını denetler; nonce ayrıca karşılaştırılır. Google’da e-posta değişse bile bağlı kimlik aynı kullanıcıya aittir; GameVault e-postası/profili sessizce değiştirilmez.

Bağlama, başlatan hesabın aynı geçerli oturumunu dönüşte de gerektirir. Başka hesaba ait Google kimliği taşınamaz. Pasif hesaba giriş yapılamaz. Farklı sekmede oturum açılmışsa Google dönüşü o oturumu başka kullanıcıyla değiştirmez. Profil/kütüphane varsayılan gizliliği yeni hesaplarda kapalıdır; yönetici yetkisi otomatik verilmez.

Başlatma 20/IP, callback 50/IP / 15 dakika ile sınırlıdır. Google ağ isteklerinde 10 saniyelik zaman aşımı vardır. Google hatasının ham metni, kod ve token kullanıcıya/loga yazılmaz. Callback middleware’i Uvicorn’a giden sorgu metnini temizler; dönüş yanıtında `no-store` ve `no-referrer` kullanılır. Yayında ters proxy’nin callback sorgusunu kaydetmemesi ayrıca ayarlanmalıdır.

## Kontroller ve kalanlar

- Tam sunucu paketi **145 testle geçti**. Ardından Google testlerine dört ek koruma senaryosu eklendi; Google dosyasındaki **34 test** yeniden geçti. Böylece 115 mevcut + 34 Google olmak üzere **149** farklı sunucu senaryosu doğrulandı.
- Google tarayıcı akışı: **3 senaryo geçti**; yeni/tekrar giriş, iptal, mevcut hesabı bağlama, e-posta uyuşmazlığı, yapılandırma/ağ hatası, kayıt düğmesi ve 320/390/768/1440 px görünümler.
- Tarayıcı testi gerçek Google’a gitmez. Yalnızca geçici test şemalı `app.e2e_server` içinde sahte sağlayıcı kullanılır; üretim uygulamasında sağlayıcıyı atlayan uç/ayar yoktur. İmza, yanlış audience/issuer ve süresi geçmiş imzalı token testleri gerçek `google-auth` doğrulayıcısından geçer.
- Testte görülen uzun kullanıcı adının 320 px profil alanında taşması düzeltildi.
- Normal kayıt/giriş, profil düzenleme, avatar/gizlilik, e-posta doğrulama ve Google akışlarını içeren son **8 tarayıcı testi** birlikte geçti. Derleme başarılı; lint hatası yok, önceki 5 uyarı sürüyor. Tüm eski tarayıcı paketi bu adımda yeniden çalıştırılmadı.
- Gerçek Google Cloud istemcisi yerel ayarlara eklendi; gerçek hesapla uçtan uca kullanıcı denemesi **bekliyor**. Ayarların etkin görünmesi veya test sağlayıcısının geçmesi canlı Google girişinin doğrulandığı anlamına gelmez.
- Google bağlantısını kaldırma/değiştirme ve Google hesabına sonradan yerel şifre koyma henüz eklenmedi. Şifre yenileme yalnızca önceden yerel şifresi olan hesaplara uygulanır.
- Yayında HTTPS, doğru public origin/callback kaydı ve Google uygulama bilgilerinin yayın ortamına göre tamamlanması gerekir. Google sertifikaları şimdilik her girişte yeniden alınır; daha yoğun kullanım için süreye uyan sertifika önbelleği eklenebilir.

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q --tb=short
npm --prefix frontend run test:e2e -- google-login.spec.ts --project=google --no-deps --workers=1
```

Kaynaklar: [Google sunucu giriş akışı](https://developers.google.com/identity/openid-connect/openid-connect), [Google istemci kurulumu](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [resmî Python kimlik doğrulayıcısı](https://google-auth.readthedocs.io/en/latest/reference/google.oauth2.id_token.html).
