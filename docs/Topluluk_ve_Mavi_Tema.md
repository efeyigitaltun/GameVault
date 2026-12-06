# Mavi tema ve topluluk düzenlemeleri

Canlı: 6 Aralık 2026. Uygulama sürümü `8e40c73`, adres: https://gamevault-e.me. Render dağıtımı `dep-dcabs8p7lnhs73b073cg`, Türkiye saatiyle 04:45:07 başlangıcıyla 48,5 saniyede başarılı / Live oldu. Kullanıcının açık canlıya alma talebiyle yayımlandı.

## Görünüm ve davranış

- Oyun detayında mavi tema geri getirildi. Geniş oyun görseli mavi zemine yumuşak geçer. İstatistik ve yorum kartları açık renkli, yazıları koyu laciverttir.
- Uzun inceleme, yanıt ve liste yorumları beş satırla kısaltılır. “Devamını oku” / “Daha az göster” metnin tamamını açıp kapatır. Spoiler metni önce ayrıca açılmalıdır.
- İnceleme ve yanıtlarda gerçek avatar kullanılır. Profil gizliyse diğer okuyucular başharf görür; kendi yorumunda seçtiğin avatar görünür. Gizli profilin fotoğrafı yayımlanmaz.
- Beğeni bir üyeden inceleme başına bir kez sayılır. Tekrar tıklama geri alır. Toplam sayı açıktır; beğenenlerin kimlik listesi yayımlanmaz. Başarısız istekte görüntülenen durum değişmez.
- Listeye yorum yazılabilir. Yazar düzenleyip silebilir; liste sahibi de kendi listesindeki yorumu kaldırabilir. Yorumlar 1–2000 karakterdir, spoiler seçeneği vardır, sayfa başına 20 yüklenir. Konuk okuyabilir; yazmak için giriş gerekir. Özel listeye başkaları erişemez.
- Oynama durumu, yuvarlak köşeli açık renk seçim alanı, durum noktası ve okla sunulur. Destekleyen tarayıcılarda seçenek penceresi de aynı görünümü kullanır; diğerlerinde yerel erişilebilir seçim menüsü korunur.
- Ortak eylem düğmeleri 12 px köşe, yumuşak gölge ve turuncu alt çizgi kullanır. Beyaz yıldız dolguları korunur.
- GTA VI için hazır resmi kapak %7,5 büyütülerek gömülü mor çerçeve kırpılır. Sonradan yüklenen yönetici görseline bu kırpma uygulanmaz.

## Veritabanı ve API

`0013_community_feedback`, `review_likes` ve `player_list_comments` tablolarını ekler. Kullanıcı, inceleme veya liste silinince bağlı kayıtlar yabancı anahtarlarla kaldırılır. Dolu topluluk tablolarını kaybettirecek geri dönüş engellenir. Tam PostgreSQL yedeği bu tabloları da kapsar.

| İşlem | Uç nokta |
|---|---|
| Kendi beğendiğin incelemeler | GET `/api/me/review-likes?game={slug}` |
| Beğen / geri al | PUT / DELETE `/api/me/reviews/{id}/like` |
| Liste yorumlarını oku | GET `/api/lists/{id}/comments?offset=0&limit=20` |
| Yorum ekle | POST `/api/me/lists/{id}/comments` |
| Kendi yorumunu düzenle | PUT `/api/me/list-comments/{id}` |
| Yorumu kaldır | DELETE `/api/me/list-comments/{id}` |

Yazma isteklerinde oturum, kaynak adresi ve CSRF kontrolü vardır. Beğeni işlemleri 15 dakikada 100, yorum ekleme/düzenleme 30 istekle sınırlıdır. Arşivlenen oyuna yeni beğeni eklenemez; eski beğeni geri alınabilir. Liste gizliye alınsa da yorum yazarı eski yorumunu API üzerinden geri çekebilir.

## Konsol bilgileri

`0014_console_platforms`, ilk Steam aktarımındaki PC ağırlıklı kayıtlara konsol ilişkileri ekler. Böylece PlayStation, Xbox ve Nintendo bilgileri hem detayda hem filtrelerde çalışır. Kaynak ve sürüm listesi [0014_console_platforms.json](../backend/migrations/data/0014_console_platforms.json) dosyasındadır; 56 oyun için veri hazırlanmıştır. Yayındaki 62 oyun salt okunur karşılaştırıldı; Sekiro'nun GOTY sürüm adı eşleştirildi.

Geçiş yalnızca tam slug ve başlık eşleşmesine uygulanır. Yöneticinin mevcut platformları silinmez, tekrar kayıt oluşturulmaz. Remastered Spider-Man, Director’s Cut Death Stranding ve Complete Edition Horizon için eski temel sürüm platformları eklenmez. Geri dönüşte platform gerçekleri silinmez; bu geçiş şemayı değiştirmez. Boş veritabanında örnek oyunlara konsol bilgisi uydurulmaz.

Kaynaklar oyun başına JSON içinde kaydedildi. Sürüm ayrımları ve yeni konsol sürümleri için ayrıca [PlayStation Forza Horizon 5](https://www.playstation.com/en-us/games/forza-horizon-5/), [Age of Empires II](https://www.ageofempires.com/games/aoeiide/), [IO Interactive](https://ioi.dk/hitman), [Valheim SSS](https://valheim.com/faq/), [Rockstar GTA VI](https://www.rockstargames.com/VI/out-now) kontrol edildi. Bulut sürümleri ve doğrulanmamış gelecek portlar eklenmedi; örneğin Phasmophobia Switch 2 ve ETS2 konsol sürümleri bu kayıtta yoktur. GTA VI için yalnızca duyurulan PS5 ve Xbox Series X|S korunur.

## Doğrulama

- 47 API/veritabanı testi geçti: sahiplik, özel liste erişimi, avatar gizliliği, CSRF, tekil beğeni, yorum doğrulama/sayfalama, silme zinciri, geçiş güvenliği ve konsol filtreleri.
- 52 farklı arayüz kontrolü masaüstü, tablet, mobil ve dar ekranda doğrulandı. İlk masaüstü metin yüksekliği beklentisi gereğinden büyüktü; düzeltilip ilgili kontroller tekrar çalıştırıldı. Son renk geçişinden sonra 16 ilgili kontrol yeniden geçti.
- Gerçek API ile iki uçtan uca test geçti. İnceleme, beğeni, kendi avatarı, spoiler yanıtları; iki hesap arasında liste puanı ve yorum ekleme/düzenleme/liste sahibi tarafından kaldırma masaüstü ve mobilde denendi.
- Derleme, kaynak biçimi ve değişen Python dosyalarının Ruff kontrolü geçti. Lint hatası yok; önceden var olan beş uyarı sürüyor.
- Ayrı geçici PostgreSQL ve Mailpit kullanıldı. Canlı kullanıcı verisi değiştirilmedi; test konteynerleri temizlendi ve Docker Desktop kapatıldı.

Görsel önizlemeler çalışma klasöründeki `work/community-polish/ui/` altındadır. Yeni ortam değişkeni gerekmez. Yayın başlangıcında mevcut işlem iki Alembic geçişini uyguladı. Canlı API üzerinden yeni yorum tabloları ve konsol ilişkileri doğrulandı.


## Canlı doğrulama

Render’da seçilen tam kaynak commit `8e40c73e9fb71d1957684075b3cded7fccac3f42`; otomatik yayın kapalı kaldı. Ana sayfanın yüklediği dosyalar `index-DCjgLmLG.css` ve `index-BNDTikh2.js`. Sağlık API’si PostgreSQL için başarılı döndü; 62 oyun korunuyor. Hazırlanan 56 oyunun konsol ilişkileri tek tek kontrol edildi. Nintendo Switch 2 filtresi 17 oyun döndürdü.

GTA VI kapağı canlıda 600 × 1067 olarak yüklendi; gömülü kenarlığı kırpan %7,5 ölçek doğrulandı. Mavi görünüm ve 12 px düğme köşeleri görüldü. Apex incelemesinde mevcut oyuncu avatarı yüklendi; spoiler açıldığında beğeni ve yanıt kontrolleri göründü. Mevcut açık listede boş yorum durumu, yorum formu ve spoiler seçeneği açıldı; tarayıcı hata kaydı yoktu. Beğeni, yorum, puan, liste veya hesap kaydı oluşturulmadı; e-posta ve Gemini isteği gönderilmedi. Yazma akışları yayından önce ayrı test veritabanında doğrulanmıştı.

GitHub main ve bilgisayardaki asıl proje klasörü kaynak sürümle eşitlendi. Özel ayarlar ve mevcut belgelerden oluşan 20 dosya hash kontrolüyle korundu. Bu yayın sırasında Docker açılmadı. Bu kaydı ekleyen belge commit’i yeni uygulama dağıtımı gerektirmez.
