# Turuncu başlıklar, sade metinler ve eksik oyun süreleri

7 Aralık 2026. Yerel inceleme sürümü; henüz canlıya alınmadı.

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
- Canlı veritabanı yalnızca herkese açık katalogdan okunarak incelendi. Bu çalışma kapsamında canlı veri yazımı, yayın, e-posta veya yorumlama çağrısı yapılmadı. Süreler canlıya bir sonraki uygulama yayını sırasında uygulanır.

Test kayıtları Git dışında `work/orange-refresh/` altındadır.
