# Footer ve mobil menü sesi

14 Aralık 2026: İç sayfalara ortak footer eklendi. GameVault logosu, Keşfet / Oyun listeleri ve mevcut Hakkında / Gizlilik / Kullanım koşulları bağlantıları yer alır. Koyu, hafif saydam zemin ve turuncu logo mevcut temayla uyumludur. Mobilde footer bağlantıları sabit gezinme çubuğunun üstünde kalır. Ana ekranın tam ekran oyun menüsü ve kısa bilgi bağlantıları korunmuştur.

Mobil ana ekranda menü sesi ve ses açma/kapatma düğmesi kaldırıldı. 899 piksel ve altındaki ekranlar ile dokunmatik, hassas olmayan işaretçili cihazlarda AudioContext oluşturulmaz. Ekran mobil boyuta geçtiğinde açık ses bağlamı kapatılır. Masaüstünde ses ve kayıtlı sessiz tercih korunur.

## Kontrol

- TypeScript ve üretim derlemesi başarılı.
- Değiştirilen uygulama dosyaları lint ve biçim kontrolünden geçti.
- Masaüstü, tablet, mobil ve 320 piksel ekranlarda toplam 16 arayüz testi geçti. Footer bağlantıları, yatay taşma, mobil alt çubuğun bağlantıları örtmemesi, mobilde ses bağlamı oluşturulmaması ve masaüstü ses/klavye davranışı kontrol edildi.
- Testler yerel, sahte API yanıtlarıyla çalıştı. Veritabanı ve Docker kullanılmadı; test sunucusu test bitiminde kapandı.

Kod hazır; bu kayıt hazırlanırken canlıya dağıtılmadı.
