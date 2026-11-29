# Oyun kapağı yükleme

29 Kasım 2026

Yönetici panelinde **Yeni oyun ekle** ve **Düzenle** formlarına kapak yükleme eklendi. Önceki hazır görsel şablonları da kullanılabilir.

## Kullanım

1. Yönetici hesabınla `/yonetim` sayfasına gir.
2. Yeni oyun aç veya mevcut oyunda Düzenle’ye bas.
3. **Oyun kapağı → Kapak görseli yükle** alanından dosya seç. Önizleme görünür ve şablon seçimi Yüklenen kapak olur.
4. **Oyunu kaydet** ile görsel ve oyun bilgileri birlikte kaydedilir.

Kaydetmeden Vazgeç’e basmak veritabanını değiştirmez. Görsel seçiminden vazgeçmek önceki kapağa/şablona döner. Kayıt hatasında form ve seçilen görsel yeniden denemek için korunur. Yüklenmiş kapağı kaldırmak için hazır şablon seçip kaydetmek yeterlidir. Bir oyunun tek güncel kapağı saklanır.

Kapak Keşfet kartları, oyun detayı, haftanın keşfi, kişisel/paylaşılan kütüphane ve yönetici listesinde kullanılır. Farklı alanlar kendi çerçevesine göre görseli kırpar; yatay görsel önerilir. Ayrı mobil/banner görsel yükleme ve kullanıcıya kırpma konumunu ayarlatma bu adımda eklenmedi.

## Dosya kuralları

- Hareketsiz JPG, PNG veya WebP.
- En fazla 5 MB; en az 320 × 180 piksel.
- En fazla 16 megapiksel ve 8192 piksel kenar uzunluğu.
- SVG/GIF ve dış görsel adresi kabul edilmez; yüklenen dosyanın içeriği sunucuda açılıp doğrulanır.
- Sunucu EXIF yönünü uygular, oranı koruyarak en uzun kenarı en fazla 1600 piksele indirir, WebP olarak yeniden üretir. EXIF/GPS ve kaynak dosya metadatası saklanmaz.

## Kayıt ve erişim

`0010_game_covers` migration’ı `games` tablosuna nullable `cover_version` ve `cover_image` ekler. Görsel PostgreSQL bytea içinde saklanır; katalog listeleri görsel baytlarını yüklemez. Kapak sürümü normalleştirilmiş görselin SHA-256 özetidir.

Yükleme, yeni oyun ve oyun düzenleme işlemleriyle tek transaction’da kaydedilir. Hatalı dosya, çakışan bağlantı adı veya geçersiz oyun bilgisi önceki kapağı/kataloğu/haftanın keşfini değiştirmez. Hazır şablona geçişte eski görsel baytları kaldırılır. Farklı bir kapak kaydedilince eski sürüm adresi 404 döner.

Yalnızca etkin yönetici oturumu, izinli Origin ve CSRF belirteciyle yükleme yapılabilir. Yetki iptali sonraki istekte geçerlidir. Dosya adı sunucuda yol olarak kullanılmaz; dış URL indirilmez. Toplam multipart istek gövdesi parser’dan önce 5 MB + 68 KB ile sınırlandırılır; parser yalnızca bir dosya ve bir oyun alanı alır, oyun JSON’u en fazla 64 KB’dir. Böylece ayrıca geçici yükleme deposu/boşa kalan taslak dosyası oluşmaz.

Yayındaki oyunun kapağı konuklara açıktır. Arşivlenmiş kapağı yalnızca o oyunda kütüphane veya puan/inceleme geçmişi bulunan oturum sahibi okuyabilir. Yönetici önizlemesi ayrı yönetici yetkili uçtan çalışır. Görsel yanıtları `no-store`, `image/webp`, `nosniff` ve kısıtlı CSP ile sunulur; arşivleme sonrası eski önbellekten sunum yapılmaz.

## API

| İstek | İşlev |
|---|---|
| `POST /api/admin/games-with-cover` | Yeni oyun + kapak, multipart `game` JSON metni ve `cover` dosyası |
| `PUT /api/admin/games/{slug}/with-cover` | Oyun bilgisi + yeni kapak, aynı multipart yapısı |
| `GET /api/admin/games/{slug}/cover/{version}.webp` | Yalnızca yönetici için önizleme; arşivde de çalışır |
| `GET /api/games/{slug}/cover/{version}.webp` | Katalog/kişisel geçmiş görünürlüğünü uygulayan görsel |

Mevcut JSON `POST /api/admin/games` ve `PUT /api/admin/games/{slug}` uçları korunur. `cover: "upload"` mevcut yüklenen kapağı korur; yeni dosya olmadan ilk kez upload seçmek 422’dir. Şablon anahtarı seçmek yüklenen kapağı kaldırır. Yönetici yanıtındaki `coverUrl` yalnızca okunur; yazma isteğine eklenmez. Herkese açık yanıttaki altı `artwork` alanı yüklenen kapağın erişim adresini kullanır.

## Kurulum ve kontrol

```powershell
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.lock -e "backend[test]"
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
```

`python-multipart` bağımlılığı eklendi. Yerel yedek alınıp `pg_restore --list` ile doğrulandı. Migration öncesi/sonrası hesaplar, Google bağlantıları, kütüphane, incelemeler ve mevcut katalog alanları karşılaştırıldı; kayıtlar korundu. Alembic model farkı yok. API yeniden başlatıldı; gerçek kullanıcı tablolarına test oyunu eklenmedi.

- **160 sunucu testi geçti.** Yeni testler üç dosya biçimi, metadata/yön düzeltme, animasyon reddi, yetki/CSRF, boyut/piksel sınırı, multipart doğrulama, atomik kayıt, sürüm değiştirme, kapağı koruma/kaldırma ve arşiv erişimini kapsar.
- Yönetici tarayıcı akışı 1440, 768, 390 ve 320 px boyutlarında geçer. Yükleme/önizleme, hatadan sonra yeniden deneme, metin düzenlerken kapağı koruma, kayıtlı kapağı değiştirme, vazgeçme ve hazır şablona dönme denetlenir.
- Derleme başarılı, lint hatası yok; önceki 5 uyarı sürer.

Kaynak: [FastAPI dosya yükleme belgesi](https://fastapi.tiangolo.com/tutorial/request-files/). Bu projede istek boyutunu parser’dan önce sınırlandırmak ve yetki kontrolünü önce yapmak için form, Request üzerinden okunur.
