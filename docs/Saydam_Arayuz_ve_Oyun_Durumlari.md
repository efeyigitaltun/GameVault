# Saydam arayüz ve oyun durumları

Canlı: 6 Aralık 2026. Kaynak sürüm `29373ab`, adres: https://gamevault-e.me. Render dağıtımı `dep-dcacg8h7lnhs73b251i0`, Türkiye saatiyle 05:27:47 başlangıcıyla 41,2 saniyede başarılı / Live oldu. Kullanıcının açık canlıya alma talebiyle yayımlandı.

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

Önizlemeler çalışma klasöründe `work/glass-refresh/ui/` altındadır. Bu sürüm kullanıcının sonraki açık talebiyle canlıya alındı.


## Canlı kontrol

Dağıtımda seçilen tam commit `29373ab57155f208ca1366087f66a15b250ddeb1`. Otomatik yayın kapalı kaldı. Sağlık kontrolü PostgreSQL için başarılı; katalogdaki 62 oyun korunuyor. Eşleşen 61 gerçek oyunun `supportsCompletion` alanı başlangıç verisiyle tek tek karşılaştırıldı. Apex için kapalı, Elden Ring, It Takes Two ve GTA VI için açık olduğu doğrulandı. Bilinmeyen özel oyunlar yönetici seçimine bırakıldı.

Tarayıcıda yeni keşif satırının geniş GTA VI görseli, küçük kapağı, platform etiketleri ve beş yan oyun bağlantısı yüklendi. Apex durum seçiminde tamamlandı seçeneği yoktu; Elden Ring'de vardı. Kendi profilindeki yeni hesap/gizlilik bölümleri ve düzenleme düğmesi, kütüphane araması açıldı. Tarayıcı hata kaydı yoktu. Üretimde puan, inceleme, beğeni, kütüphane, liste, yorum veya hesap kaydı değiştirilmedi. Sunucu yazma kuralı yayından önce ayrı test veritabanında doğrulanmıştı.

Canlının yüklediği dosyalar `index-ChrVwKdY.css` ve `index-CDkvV6Yo.js`. GitHub main ve asıl proje klasörü kaynak sürümle eşitlendi; 20 özel ayar/belge dosyası hash kontrolüyle korundu. Docker ve yerel önizleme, kullanıcının talebi doğrultusunda açık bırakıldı. Bu kayıt için yapılan belge commit'i yeni uygulama dağıtımı gerektirmez.
