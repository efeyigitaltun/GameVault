# Oyuncu listeleri ve katalog görünümü

6 Aralık 2026 tarihli `8e40c73` sürümü liste yorumlarını ve liste sahibi moderasyonunu canlıya aldı. [Güncel yayın kaydı](Topluluk_ve_Mavi_Tema.md). Aşağıdaki bölüm önceki sürümün tarihsel kaydıdır.

Canlı: 6 Aralık 2026. Uygulama sürümü `2afe79f`, adres: https://gamevault-e.me. Render dağıtımı `dep-dcaahvek1f9s739b331g`, Türkiye saatiyle 03:14:53 başlangıcıyla 38 saniyede başarılı / Live oldu. Kullanıcı bu sürümün canlıya alınmasını açıkça istedi.

- Keşfet sayfasında topluluk listeleri ve tüm listelere bağlantı bulunur. Kütüphanem içindeki “Oyun listelerim” bağlantısı kişisel listelere gider.
- Üye, 1–100 oyundan oluşan sıralı listeler oluşturur. Bir hesap en fazla 100 liste oluşturabilir. İlk beş oyun, liste kartında bir kapak kolajı oluşturur.
- Listeler başlangıçta özeldir. “Herkesle paylaş” seçeneği kullanıcı adını, liste başlığını, açıklamayı ve oyun seçimini yayımlar. Bu seçim profil/kütüphane gizliliğinden ayrıdır.
- Yalnızca liste sahibi düzenleyebilir veya silebilir. Silme onayında liste ve liste puanlarının kaldırılacağı açıklanır; oyunlar ve kütüphane etkilenmez.
- Diğer üyeler açık listelere 0,5–5 arasında yarım yıldızlarla puan verir. Aynı üyenin yeni puanı eski puanını günceller. Kendi listesini puanlayamaz. Puan geri alınabilir.
- Arşivlenen oyunlar liste sahibine görünür, diğer okuyuculardan gizlenir. Liste sahibi mevcut arşiv kayıtlarını koruyabilir; yeni arşiv oyunu eklenemez.
- Başarısız kaydetmede form ve seçili oyunlar korunur. Misafir listeleri okuyabilir; oluşturma ve puanlama için giriş gerekir.

## Teknik kayıt

`0012_player_lists` geçişi üç yeni tablo ekler: `player_lists`, `player_list_games`, `player_list_ratings`. Mevcut tablolar ve oyun puanları değiştirilmez. Yeni listeler varken veri kaybına yol açan geri dönüş engellenir. Mevcut tam veritabanı yedeği yeni tabloları da kapsar.

| İşlem | Uç nokta |
|---|---|
| Topluluk / kendi listeleri | GET `/api/lists?scope=public` / `scope=mine` |
| Liste detayı | GET `/api/lists/{id}` |
| Oluştur / düzenle / sil | POST `/api/me/lists`, PUT/DELETE `/api/me/lists/{id}` |
| Liste puanı kaydet / kaldır | PUT/DELETE `/api/me/lists/{id}/rating` |

Yazma istekleri oturum, kaynak adresi ve CSRF kontrolü yapar. Oluşturma/düzenleme 15 dakikada 30, puan verme 15 dakikada 100 istekle sınırlıdır. Oyun sırası, tekil oylar ve yarım puan adımları veritabanında da denetlenir.

## Arayüz

Dikey kapakların kaynakları: [Oyun_Kapaklari.md](Oyun_Kapaklari.md). Hazır kapaklar sürüm eşleştirmesiyle kullanılır; yönetici yeni görsel yüklediğinde eski hazır kapak öncelik kazanmaz.

Yıldız dolguları beyazdır. Açık filtre kontrolleri ve destekleyen tarayıcılarda açılır listeleri krem/koyu gri renktedir. Dokunmatik ekranlarda başlık görünür; farede üzerine gelince veya klavye odağında kapak üzerinde görünür.

Ana ekranda fare ve klavye aynı seçimi kullanır. Arka plana tıklamak ok tuşlarını kapatmaz. Tarayıcı ses izni için ilk ok tuşu yeterlidir; önceden fareyle tıklamak gerekmez. Hiç kullanıcı etkileşimi olmadan ses çalınması tarayıcı tarafından engellenebilir. Sessize alma tercihi korunur.

## Doğrulama

- API: `backend/tests/test_game_lists.py` sahiplik, gizlilik, CSRF, yarım yıldız, puan güncelleme/silme, arşiv görünürlüğü, sıralama, doğrulama, silme zinciri ve geri dönüş koruması.
- Arayüz: `frontend/ui-tests/` masaüstü, tablet, mobil ve dar ekran; ilk tuşta ses, fare/klavye geçişi, beyaz yıldızlar, dikey kapak, filtre renkleri, liste oluşturma/düzenleme/yayımlama/silme ve liste puanlama.
- Testler ayrı, geçici PostgreSQL üzerinde çalıştırılır. Canlı hesap ve kayıtlar test için değiştirilmez.

Son kontrol sonucu (6 Aralık 2026): mevcut 245 Python testi başarılı; düzeltme sonrası 13 yeni liste API testi de başarılı. 36 farklı arayüz kontrolü dört ekran boyutunda doğrulandı (32 kontrolün tam çalıştırılması ve eklenen dört kütüphane kontrolü). Gerçek API ile iki ayrı test hesabı arasında liste oluşturma ve yarım yıldızlı puanlama, masaüstü ve mobilde tek uçtan uca testte geçti. Derleme, Prettier ve yeni Python dosyalarının Ruff kontrolleri başarılı. Lint: hata yok; önceki beş uyarı devam ediyor. Geçici test konteynerleri kaldırıldı ve Docker Desktop kapatıldı.

## Canlı kontrol

Ana sayfa ve liste ekranı açıldı; liste oluşturma penceresinde oyunlar yüklendi ve varsayılan özel paylaşım doğrulandı. Kaydetmeden kapatıldı. Katalogda 600 × 900 kapaklar, sol alttaki gerçek puan rozetleri ve krem açılır filtreler doğrulandı. Ana menüde ilk ok tuşu seçimi değiştirdi; arka plana tıklama sonrası ok tuşu çalışmaya devam etti. Apex inceleme penceresindeki yıldız dolgusu beyaz (`rgb(255,255,255)`) ve mevcut puan 4 olarak doğrulandı; kaydetmeden kapatıldı. Yeni liste, oyun puanı veya kullanıcı kaydı oluşturulmadı; e-posta ve Gemini isteği gönderilmedi. Sağlık ve liste API kontrolleri HTTP 200 döndü. Sesin ilk tuşla açılması tarayıcı testlerinde doğrulandı; canlı kontrolde fiziksel ses duyumu ölçülmedi.

GitHub main ve bilgisayardaki asıl proje klasörü `2afe79f` sürümüne eşitlendi. Özel ayarlar ve mevcut belgeler hash kontrolüyle korundu. Auto-Deploy kapalı kaldı. Docker açılmadı.


## 9 Aralık 2026 · Liste yorumlarına yanıtlar

Liste yorumunun altındaki Yanıtla düğmesi yanıtları ve formu açar. Kullanıcı kendi yanıtını düzenleyebilir veya onaylayarak kaldırabilir; spoiler metni isteğe bağlı gizlenir. Yanıtlar ana yorumun ve listenin gizliliğini izler. Yorum/liste kaldırılınca yanıtları da kaldırılır. Liste sonradan özel yapılsa da yanıt sahibi kendi eski yanıtını geri çekebilir. Görünen ad güncel profilden, profil bağlantısı sabit kullanıcı adından alınır.

`0019_list_comment_replies` yalnızca yeni yanıt tablosunu ekler; mevcut yorumlara dokunmaz. Dolu yanıt tablosu için downgrade engellenir. Geçiş canlıda uygulandı; mevcut yorumun yanıt alanı ve numaralı sayfa geçişi açılarak doğrulandı. Keşfet, listeler, kişisel/açık kütüphane ve yönetim sayfaları ortak numaralı sayfalamayı kullanır; arama/filtreler sayfa değişiminde korunur. Detay sayfasının üst görsel maskesi çok hafif başlayıp ilk yüzde 12 içinde tamamen görünür olur.
