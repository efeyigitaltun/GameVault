# Saydam arayüz ve oyun durumları

6 Aralık 2026. İnceleme sürümü; henüz canlıya alınmadı.

- Mavi ana tema korunur. Açık kartlar beyaz/mavi saydam yüzey, koyu lacivert yazı ve yumuşak gölge kullanır. Ortak turuncu vurgu `#ff6433` olarak canlandırıldı. Metin veya düğmenin tamamına opacity verilmez; yalnızca arka plan saydamdır.
- Oyun hakkında ve bir bakışta kartları açık yüzeye geçti. İnceleme ve istatistik kartlarıyla ortak saydamlık kullanılır.
- Üst gezinme yuvarlak köşeli, cam etkili ayrı bir çubuktur. Aktif bağlantı dolgu ve turuncu çizgiyle gösterilir. Mobil menü ve alt çubuğun köşeleri yumuşatıldı.
- Kendi profilinde kimlik/biografi/eylem alanı, dört istatistik kartı, hesap bilgileri ve gizlilik ayrı bölümlerdir. Başka oyuncunun profilinde yalnızca mevcut paylaşım izinleri içindeki bilgiler görünür; e-posta veya özel istatistik eklenmez. Avatar değiştirme ve profil düzenleme akışları korunur.
- Kütüphanede özet, filtreler, arama ve oyun kontrolleri ayrılır. Kişisel ve paylaşılan oyun kartları açık saydam yüzeyler kullanır. Durum filtrelerinin sayıları ve önceki kayıtlar korunur.
- Haftanın keşfinde geniş arka plan, küçük dikey kapak, oyun adı ve platformlar bulunur. Yanındaki beş kapak popülerlik sırasından gelir; öne çıkan oyun tekrar edilmez. Dar ekranlarda bu satır yatay kayar. Seçilen oyun ve katalog filtrelerine dönüş bağlantısı korunur. İkinci liste isteği başarısız olursa ana keşif kartı kullanılabilir.

## Bitirdim kuralı

`games.supports_completion` açıkça yönetilen bir özelliktir. Rekabetçi/sürekli oynanan oyunlarda “Bitirdim” seçilemez. Bitirilebilir hikâye veya kampanyası olan çevrimiçi/kooperatif oyunlarda kullanılabilir; yalnızca oynanış modu üzerinden karar verilmez.

`0015_completion_support` geçişi bu alanı ekler. Yeni oyunlar varsayılan olarak kapalıdır; yönetici “Bitirilebilir hikâye veya kampanya var” kutusuyla açar. Mevcut katalog için sürüm eşleşmeli başlangıç verisi [0015_completion_support.json](../backend/migrations/data/0015_completion_support.json) dosyasındadır. Eşleşmeyen özel oyunlar için yönetici seçim yapabilir.

API `supportsCompletion` değerini katalog, oyun detayı, kütüphane ve yönetici yanıtlarında verir. Sunucu da uygun olmayan `completed` isteğini 422 ile reddeder; arayüzü atlayarak kaydedilemez. Hatalı istek önceki durumu değiştirmez. Önceden kaydedilmiş “Bitirdim” kayıtları silinmez veya başka duruma çevrilmez; seçenek eski kayıt olarak gösterilir ve yeniden seçilemez. Kullanıcı diğer durumlardan birine geçebilir. Yeni ortam değişkeni gerekmez.

## Doğrulama

- 68 arayüz kontrolü masaüstü, tablet, telefon ve dar ekranda geçti. Son görsel rötuşlardan sonra ilgili 24 kontrol yeniden geçti.
- 46 API/veritabanı testi geçti: yeni kural, yönetici yetkisi, çevrimiçi kampanya istisnası, eski kayıtların korunması, geçişler, katalog filtreleri, gizlilik ve topluluk özellikleri.
- Altı gerçek tarayıcı senaryosu geçti: dört ekran boyutunda kişisel kütüphane/puanlama, yönetici düzenleme ve kampanyasız oyunlarda bitirme engeli.
- Derleme, kaynak biçimi ve değişen Python dosyalarının Ruff kontrolü başarılı. Lint hatası yok; mevcut beş uyarı değişmedi.
- Geçici test veritabanı ve posta kutusu temizlendi. Kullanıcı Docker’ın revizyonlar için açık bırakılmasını istedi; Docker Desktop kapatılmadı. Canlı veri test için kullanılmadı.

Önizlemeler çalışma klasöründe `work/glass-refresh/ui/` altındadır. Canlıya alma ayrı kullanıcı talebiyle yapılır.
