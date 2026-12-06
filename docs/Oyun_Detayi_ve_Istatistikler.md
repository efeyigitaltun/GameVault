# Oyun detayı ve topluluk istatistikleri

6 Aralık 2026 tarihli `8e40c73` sürümünde mavi tema geri getirildi; açık istatistik/yorum kartları, avatarlar, beğeniler ve konsol bilgileri canlıya alındı. [Güncel yayın kaydı](Topluluk_ve_Mavi_Tema.md). Aşağıdaki bölüm önceki sürümün tarihsel kaydıdır.

Canlı: 6 Aralık 2026. Uygulama sürümü `2f72636`, adres: https://gamevault-e.me. Render dağıtımı `dep-dcab4eojo6nc73aov7e0`, Türkiye saatiyle 03:54:19 başlangıcıyla 38,9 saniyede başarılı / Live oldu. Kullanıcının açık canlıya alma talebiyle yayımlandı.

## Görünüm

- Detay sayfasında geniş oyun arka planı, koyu nötr zemin, solda dikey kapak ve sağda oyun bilgileri bulunur. Mobilde tek sütuna geçer.
- Platformlar ayrı küçük etiketlerle gösterilir. Kütüphaneye ekleme/durum güncelleme, puanlama, inceleme yazma ve yanıt işlemleri korunur.
- Genel bakış / İncelemeler sekmeleri fare ve klavyeyle kullanılabilir.
- Ana menüde siyah klavye odağı çerçevesi kaldırıldı. Beyaz seçili satır aynı zamanda klavye göstergesidir; fare başka satıra geçince eski satırda çerçeve kalmaz. Diğer bağlantı ve düğmelerin klavye göstergeleri korunur.
- GTA VI artık resmi dikey kapağını kullanır. 61 oyun için geniş resmi görseller hazırlandı. [Kaynaklar](Oyun_Kapaklari.md).

## Gerçek veriler

Oyun detayı API yanıtına `statistics` alanı eklendi. Yeni tablo veya migration yok; mevcut kayıtlar salt okunur sorgularla sayılır.

| Alan | Hesaplama |
|---|---|
| Ortalama ve puan sayısı | Mevcut gerçek Review puanları; puansız oyunda arayüz — gösterir. Örnek puanlar istatistiğe katılmaz. |
| Yıldız dağılımı | 0,5–5 arasında 10 ayrı aralık. Metinsiz puanlar da dahil. |
| İnceleme sayısı | Metin içeren gerçek incelemeler. |
| Paylaşılan kütüphaneler | Aktif hesap, açık profil ve açık kütüphane birlikte gerekir. Oynamak istiyorum / Oynuyorum / Bitirdim / Ara verdim / Bıraktım ayrı sayılır. |
| Açık listede | Aktif hesapların bu oyunu içeren herkese açık listeleri. Liste paylaşımı profil gizliliğinden bağımsızdır. |

Özel kütüphane durumları ve özel listeler sayıya katılmaz. İsim, e-posta veya kişisel kayıt listesi döndürülmez. Arşiv oyunlarının geçmiş puanları korunur; paylaşılan koleksiyon sayıları sıfır gösterilir, görünürlük kuralları aşılmaz. Beğeni, oynama saati veya dış sitelerin kullanıcı sayıları üretilmedi.

## Kontroller

- 46 Python testi: yeni dağılım ve gizlilik kontrolleri ile katalog, kişisel kayıtlar, paylaşım, listeler ve yanıtlar geçti.
- Dört ekran boyutunda 44 farklı arayüz kontrolü geçti. Menü odağı, GTA VI kapağı, hazır görsel/yeni yükleme önceliği, geniş arka planlar, istatistikler, sekmeler ve mevcut işlemler kapsandı.
- Gerçek API ile inceleme ve yarım puan kaydetme, spoiler yanıtı yazma/düzenleme/silme masaüstü, mobil ve dar ekranda doğrulandı. Yalnızca ayrı geçici veritabanı kullanıldı.
- Derleme, Prettier ve Ruff kontrolleri başarılı. Lint hatası yok; önceki beş uyarı sürüyor.
- Geçici test konteynerleri kaldırıldı; Docker Desktop kapatıldı. Canlı kullanıcı kaydı, e-posta ve Gemini isteği oluşturulmadı.

Önizleme görsellerindeki örnek sayılar test verileridir; canlı sitede kayıtların gerçek sayıları gösterilir.

## Canlı kontrol

GTA VI sayfasında 600 × 1067 dikey kapak ve 1920 × 1080 geniş arka plan yüklendi. Gerçek istatistik kartları ile inceleme sekmesi doğrulandı. Ana menüde ok tuşuyla seçim çalıştı ve klavye odağı çerçevesinin `outline-style: none` olduğu doğrulandı. Sağlık ve detay API’leri HTTP 200; dağılım 10 aralık içeriyor. Mevcut veriler değiştirilmedi; yeni puan, inceleme, liste, e-posta veya Gemini isteği oluşturulmadı. Docker açılmadı.
