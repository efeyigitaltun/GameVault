# Avatar ve profil fotoğrafı

3 Kasım 2026

**Profil → Profili düzenle → Profil fotoğrafı → Görseli değiştir** yoluyla veya doğrudan profil fotoğrafına tıklayarak seçim açılır. Altı hazır oyun avatarı (robot, büyücü, şövalye, astronot, hayalet, ejderha) veya bilgisayar/telefondan fotoğraf seçilir. Fotoğraf dairesel önizlemede yakınlaştırılıp yatay/dikey konumlandırılabilir. Seçim yalnızca **Görseli kaydet** ile kalıcı olur. **Vazgeç** görsel taslağını bırakır; **Başharfimi kullan** seçilip kaydedilirse eski görsel kaldırılır.

Profil düzenlemeden açılırsa kaydetme veya vazgeçme sonrasında aynı profil taslağına dönülür; yazılan ad ve biyografi korunur. Görsel kendi penceresinde ayrı kaydedilir; sonradan profil düzenlemeden vazgeçmek kaydedilmiş görseli geri almaz. Fotoğrafa tıklayarak doğrudan açılmışsa kapanışta profil sayfasına dönülür. Her iki giriş klavye ile kullanılabilir.

Kaydedilen görsel profilde, masaüstü üst menüde ve mobil menü penceresinde görünür. Kaydetme hatasında seçim ve kırpma ayarları korunur. Görsel yüklenemezse başharf gösterilir. Dosya seçimi cihazın standart seçicisini kullanır; metin dili tarayıcıya/işletim sistemine bağlı olabilir.

## Dosya ve saklama kuralları

- JPG, PNG ve WebP; en fazla 5 MiB, 16 milyon piksel ve 8192 piksel kenar uzunluğu. HEIC/GIF/SVG doğrudan desteklenmez.
- Tarayıcı seçilen alanı 512×512 PNG olarak gönderir. Önizleme ile kayıttaki kırpma aynı koordinat hesabını kullanır.
- Sunucu MIME türüne güvenmek yerine gerçek içeriği Pillow ile açar, piksel sınırlarını kontrol eder ve bozuk/desteklenmeyen dosyaları reddeder. Doğrudan yüklenen hareketli WebP de reddedilir; tarayıcıda kırpılan çıktı hareketsizdir.
- EXIF yönü uygulanır; yeni piksel görüntüsü 512×512 WebP olarak kodlanır. Orijinal dosya adı, EXIF/GPS ve diğer metadata kaydedilmez.
- `0005_avatars` migration'ı `profiles` tablosuna `avatar_key`, `avatar_version`, `avatar_image` ekler. Küçük normalize edilmiş görsel PostgreSQL `bytea` alanında tutulur; mevcut veritabanı yedeğine dâhildir. Fotoğraf baytları normal oturum sorgularında yüklenmez (`deferred`).
- Hazır avatar veya başharf seçimi kaydedildiğinde önceki fotoğraf baytları temizlenir. Dosya yoluyla erişim ve yükleme klasörü yoktur.
- Fotoğraflar Gemini'ye gönderilen tercih verisine eklenmez. Kişisel görsel ucu yalnızca oturum sahibine servis edilir. Profil açıkça herkese açık yapıldığında ayrı bir paylaşım ucu görünürlük kontrolüyle görseli sunar; [gizlilik notları](Gizlilik_ve_Paylasilan_Profil.md).

## API

| Uç | İşlem |
|---|---|
| `GET /api/avatars` | Hazır avatar listesi ve statik görsel adresleri |
| `PUT /api/account/avatar` | `{ "key": "robot" }` gibi izin verilen bir hazır avatarı kaydetme |
| `POST /api/account/avatar/upload` | Ham JPG/PNG/WebP gövdesi; akış okunurken 5 MiB sınırı uygulanır |
| `DELETE /api/account/avatar` | Başharfe dönme |
| `GET /api/account/avatar/image?v=…` | Yalnızca oturum sahibinin normalize edilmiş görseli |

Yazma işlemleri oturum, izinli Origin ve CSRF gerektirir. İstemci kullanıcı kimliği veya serbest görsel adresi seçemez. Hesap yanıtı `avatar: { key, url }` veya `null` içerir; fotoğraf baytları hesap JSON'una girmez. Yüklenen görsel `private, no-store` ve `nosniff` başlıklarıyla döner.

## Doğrulama

Sunucu testleri formatlar, kalıcılık, metadata temizleme, dosya/piksel sınırları, bozuk içerik, hesap ayrımı, CSRF ve eski fotoğrafın temizlenmesini kapsar. Tarayıcı testleri dört ekran genişliğinde seçim/vazgeçme, yükleme hatası sonrası kırpmanın korunması, gerçek kaydedilen pikselin seçilen alanla eşleşmesi, yenilemeden sonra görsel ve başharfe dönüşü denetler. Test fotoğrafı sentetik renk bloklarıdır; kullanıcının fotoğrafı test için yüklenmez.

Kaynaklar: [Pillow Image API](https://pillow.readthedocs.io/en/stable/reference/Image.html), [Starlette istek akışı](https://starlette.dev/requests/), [Canvas drawImage](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/drawImage).
