# Turuncu başlıklar, sade metinler ve eksik oyun süreleri

7 Aralık 2026. Kullanıcının “canlıya al” talebiyle yayımlandı.

## Görünüm ve metinler

- Mavi tema korunur. Keşfet, Kütüphanem, Oyun listeleri, Oyuncu Karakterim, Profil, oyuncu profili ve Yönetim sayfa başlıkları sıcak turuncu (`#ffc18a`) kullanır. Keşfet'teki Haftanın keşfi ve Topluluk listeleri başlıkları da aynı renktedir. Oyun adları, ana oyun menüsü ve açık kutulardaki koyu metinler korunur.
- Oyun detayındaki geniş görsel üstte saydam başlayıp kademeli açılır; altta daha erken ve geniş bir aralıkta maviye karışır. Başlık ve kontrollerin arkasında okunaklılık korunur. Görseli gizleme ve özel arka plan önceliği değişmez.
- Keşfet sloganı “Oyunları keşfet” olur. Kütüphane, listeler, ana menü, giriş ve karakter sayfasındaki tekrarlanan açıklamalar kısalır. Haftanın keşfindeki tekrar eden iki etiket ve oyun açıklamasındaki üst slogan kaldırılır. Gizlilik açıklamaları, işlem sonuçları, hata metinleri ve kullanım için gerekli yönlendirmeler kalır.

## Tamamlanan süreler

Katalogda süresi boş olan 10 bitirilebilir oyun kontrol edildi. Değerler yaklaşık ana hikâye/ana kampanya süreleridir. Serbest inşa, çevrimiçi rekabet ve bütün ek içerikler aynı ölçüm değildir. Özellikle ARK, Valheim ve Satisfactory'de ayarlar ve oynama biçimi süreyi büyük ölçüde değiştirir. Kaynaklar 7 Aralık 2026'da kontrol edildi; kaynak bağlantısı yönetimde tutulur, oyun sayfasına tekrar eklenmez.

| Oyun | Yaklaşık süre | Kaynak |
| --- | --- | --- |
| Age of Empires II: Definitive Edition | 44 saat | [Kaynak](https://www.dekudeals.com/items/age-of-empires-ii-definitive-edition) |
| ARK: Survival Ascended | 276,5 saat | [Kaynak](https://www.dekudeals.com/items/ark-survival-ascended) |
| Battlefield V | 6 saat | [Kaynak](https://www.dekudeals.com/items/battlefield-v-standard-edition) |
| Grand Theft Auto VI | 52 saat | [Kaynak](https://gameschart.com/guides/gta-6-how-long-to-beat/) |
| HITMAN World of Assassination | 22,5 saat | [Kaynak](https://wlistdb.com/game/hitman-world-of-assassination) |
| Marvel’s Spider-Man Remastered | 17 saat | [Kaynak](https://platprices.com/gb/game/107207-marvels-spider-man-remastered) |
| Satisfactory | 111 saat | [Kaynak](https://www.dekudeals.com/items/satisfactory) |
| Total War: WARHAMMER III | 32,5 saat | [Kaynak](https://www.dekudeals.com/items/total-war-warhammer-iii) |
| V Rising | 50,5 saat | [Kaynak](https://www.dekudeals.com/items/v-rising) |
| Valheim | 111 saat | [Kaynak](https://www.dekudeals.com/items/valheim) |

GTA VI için GamesChart'ın 4 Aralık tarihli oyuncu kayıtlarından derlediği 52 saat kullanıldı. Ana hikâye ile bazı yan içerikleri birlikte sayan 80 saatlik röportaj tahmini ana hikâye değeri olarak alınmadı. HITMAN World of Assassination için üçlemeyi kapsayan 22 saat 26 dakika, yarım saate yuvarlandı; yalnızca HITMAN 3'ün 8 saati kullanılmadı. Bunlar resmi sabit bitirme süreleri değildir.

## Verilerin korunması

`0018_missing_story_times` yalnızca bağlantı adı ve başlığı eşleşen, bitirilebilir ve iki süre alanı da boş oyunları doldurur. Yöneticinin mevcut süresi, farklı sürümler ve hikâyesiz oyunlar değişmez. Yeni tablo veya ortam değişkeni yoktur. Geri geçiş yalnızca sürüm kaydını geri alır; araştırılmış veya düzenlenmiş süreleri silmez. Yönetim formundan süre ve kaynak değiştirilebilir.

## Kontroller

- 24 sunucu/veritabanı testi geçti. Yeni geçişin tekrar çalışması, yönetici değerini koruması, farklı sürüm/hikâyesiz oyunları atlaması ve kayıtlı hesap/kütüphane/incelemenin değişmemesi doğrulandı.
- Dört boyutta 59 arayüz kontrolü geçti; masaüstündeki mobil menü testi planlı olarak atlandı. Derleme, biçim ve Ruff kontrolleri başarılı. Lint hatası yok; önceki 5 uyarı değişmedi.
- Masaüstü keşfet/oyun detayı ve mobil karakter ekranı görselleri incelendi. Geçici test veritabanı kaldırıldı; kullanıcının Docker ve yerel servisleri açık kalır.
- Canlı veritabanı yalnızca herkese açık katalogdan okunarak incelendi. Geliştirme testleri canlı veri yazımı, yayın, e-posta veya yorumlama çağrısı oluşturmadı. Aşağıdaki yayın sırasında süre geçişi uygulandı.

Test kayıtları Git dışında `work/orange-refresh/` altındadır.

## Canlı yayın · 7 Aralık 2026

Yayımlanan renk revizyonu: Kullanıcı başlık turuncusunu soluk bulduğu için `--color-heading`, `#ffc18a` yerine daha canlı `#ff7a35` olarak değiştirildi. Renk düzeltmesi `75871ea` ile canlıya alındı. Render `dep-dcbeflifngtc73brsphg`, 7 Aralık 2026 saat 20:07:34 Türkiye saati başlangıcıyla 40,2 saniyede başarılı / Live oldu. Canlı başlık rengi `rgb(255, 122, 53)` olarak doğrulandı. Sağlık ve PostgreSQL kontrolü başarılı. Veritabanı değişikliği yok; Auto-Deploy kapalı, yerel servisler açık kaldı.

- Kaynak `5769452`, Render dağıtımı `dep-dcbe5bt6e07s73dvnvi0`. Türkiye saatiyle 19:45:36 başlangıcıyla 1 dakika 2 saniyede başarılı / Live oldu. Auto-Deploy kapalı kaldı.
- Sağlık/PostgreSQL başarılı; katalogda 62 oyun var. Yukarıdaki 10 oyunun saat ve kaynak adresi canlı API ile birebir karşılaştırıldı. `0018_missing_story_times` geçişinin sonuçları doğrulandı.
- Canlı dosyalar: `index-DW1tu6vp.js` ve `index-D0aRUO0K.css`. Keşfet başlıklarında `rgb(255, 193, 138)` görüldü. GTA VI'da “Yaklaşık 52 saat”, kaynak bağlantısının yokluğu ve yeni geniş görsel geçişi doğrulandı.
- 390 piksel mobil görünümde sade karakter metni ve son kayıtlı yorum açıldı; yatay taşma yok. Geçici ekran boyutu sıfırlandı, son konsol hatasız. Uygulama içi tarayıcıdaki ilk bağlantı hatası yeni sekmede açılarak aşıldı; mevcut hesap oturumu korundu.
- Canlı kontrolde form kaydı, puan değişikliği, e-posta veya yorum oluşturma isteği yapılmadı. Docker ve yerel servisler kullanıcı isteğiyle açık kaldı. GitHub main ve asıl proje klasörü eşitlendi.

Son renk ayarı · Kullanıcı isteğiyle turuncu bir ton açıldı: `#ff914d`, kaynak `4a00e88`. Render `dep-dcbeigifngtc73bs7kug`, 7 Aralık 2026 saat 20:13:38 Türkiye saati başlangıcıyla 39,4 saniyede Live. Canlı başlık `rgb(255, 145, 77)` ve sağlık/PostgreSQL başarılı. Yerel servisler açık kalır.
