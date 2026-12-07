# Sade oyuncu karakteri, mobil menü ve yönetilebilir arka plan

7 Aralık 2026. Kullanıcının “canlıya al” talebiyle yayımlandı.

## Kullanıcı arayüzü

- Oyun detayındaki hikâye saati durur; “Süre kaynağı” bağlantısı ve “Oyuncu incelemelerine bak” düğmesi kaldırılır. İnceleme sekmesi kullanılmaya devam eder. Kaynak bilgisi veri doğruluğu ve yönetim için korunur.
- “Oyun hakkında” kutusu komşu kutunun yüksekliğine uzamaz; kısa ve uzun metne göre büyür.
- Oyuncu Karakterim yalnızca yorum oluşturma/güncelleme ve son kayıtlı oyun yorumunu sunar. Tekrarlanan temel tercih özeti, hesaplama açıklaması ve ham JSON önizlemesi kaldırılır. Sayfanın ana metinlerinde sağlayıcı veya yapay zekâ etiketi kullanılmaz.
- Son yorumun tarihi, kısa özeti ve dayanak oyunları görünür. Güncel yorum tekrar üretilmez; puanlar değişince güncelleme açılır. Başarısız güncelleme son yorumu silmez. En az 3 puan gereksinimi, hesap gizliliği, istek sınırı ve kullanıcı düğmeye basmadan harici çağrı yapılmaması korunur. Veri kullanımına dair kısa not ve Gizlilik bağlantısı sayfada kalır; sağlayıcı ayrıntıları mevcut gizlilik metnindedir.
- Kütüphane başlığındaki Oyun Keşfet ve Oyun Listelerim bağlantıları kaldırılır; gezinme menüsü kullanılabilir. Boş kütüphanenin yardımcı yönlendirmesi korunur.
- Mobil alt bar 60 piksel + cihaz güvenli alanıdır; dokunma hedefleri 44 piksel kalır. Koyu mavi cam zeminin opaklığı azaltılır. Bildirimler yeni yüksekliğin üzerinde durur.
- Mobil açılır menü açık gri/beyaz cam yüzeyler, yuvarlak bağlantılar ve tek kimlik kartı kullanır. Keşfet ve Oyun listeleri sonundaki oklar kaldırılır. Konuk kilitleri, giriş uyarısı, klavye odağı ve Esc önceliği korunur.

## Yönetim paneli

Tüm katalog bilgileri oyun formundan yönetilir: başlık, oluşturulurken bağlantı adı, tema, oynanış modu, kampanya desteği, ana hikâye saati/kaynağı, kısa ve uzun açıklama, ana tür, platformlar, diller, etiketler, oyun kapağı, ayrı arka plan, popülerlik sırası ve haftanın keşfi/açıklaması. Arşivleme/geri alma mevcut ayrı işlemdir. Bağlantı adı mevcut bağlantıları korumak için oluşturulduktan sonra sabittir. Gerçek kullanıcı puanları ve topluluk istatistikleri bu formdan elle değiştirilmez.

Platformlar seçim kutularıyla seçilir; mevcut özel platformlar korunur. Listede olmayan bir platform eklenebilir. En fazla 12 platform ve 64 karakter sınırı sunucuda da uygulanır. Hikâye süresinin kaynak adresi yönetimde kalır; oyun sayfasında gösterilmez.

Kapak ve arka plan bağımsızdır. Arka plan oyun detayının geniş üst görseli ile haftanın keşfinde kullanılır. Yüklenen arka plan, hazır dosyadan önceliklidir; yeni oyunlara da eklenebilir. Üç seçenek vardır:

| Seçenek | Davranış |
| --- | --- |
| Otomatik görsel | Hazır eşleşen arka plana veya oyunun görseline döner. Önceki özel arka plan kaydedince kaldırılır; form bunu açıklar. |
| Yüklediğim görsel | Seçilen yeni dosyayı veya mevcut kayıtlı dosyayı kullanır. |
| Arka plan görselini gizle | Görseli kullanıcıya göstermez; yüklenen dosyayı saklar. Sonradan Yüklediğim görsel seçilerek geri açılabilir. |

Kapak ve arka plan önizlenir, dosya seçiminden vazgeçilebilir. Değişiklikler yalnızca Oyunu Kaydet ile uygulanır. Her dosya en fazla 5 MB; JPG/PNG/WebP kabul edilir. Arka plan en az 640 × 360 piksel olmalı; 1920 × 1080 önerilir. Sunucu EXIF/metaveriyi kaldırır ve geniş görseli en fazla 2560 × 1440 WebP olarak saklar. Kart kapağı için 600 × 900 gibi dikey görsel önerilir.

## Sunucu ve veritabanı

`0017_game_backdrops`, oyunlara `backdrop_mode`, `backdrop_version`, `backdrop_image` ekler. Mevcut oyunlar auto ile başlar; mevcut kapak, hesap ve kişisel kayıtlar değişmez. Harici depolama, yeni anahtar veya ortam değişkeni gerekmez. Yüklenmiş arka plan varsa geri geçiş önce dışa aktarılmasını ister; dosyalar sessizce silinmez.

Yeni çok parçalı uçlar: `POST /api/admin/games-with-artwork` ve `PUT /api/admin/games/{slug}/with-artwork`. Metadata ile yalnız kapak, yalnız arka plan veya ikisi birlikte gönderilebilir. Eski with-cover uçları çalışır. Eski istemcinin arka plan alanını içermeyen düzenlemesi mevcut arka planı korur. Dosyalar geçersizse oyun başlığı/kapak/arka plan/haftanın keşfi dahil hiçbir değişiklik kaydedilmez.

Görseller yöneticinin yetkisi, Origin ve CSRF denetimlerinden geçer. Arşivdeki arka plan, anonim ziyaretçiye verilmez; geçmiş kaydın sahibi veya yetkili yönetici erişebilir. Gizlenen özel arka plan sadece yönetim önizlemesinde görülebilir.

## Doğrulama

- 92 API/veritabanı testi geçti; son gizleme/geri açma ve dosyalı geri geçiş korumasından sonra 6 arka plan testi yeniden geçti (toplam 93 farklı kontrol).
- 63 farklı arayüz kontrolü dört ekran boyutunda geçti. Masaüstünde mobil menü testi uygulanmadığından 1 planlı atlama var. Son form açıklaması sonrası 4 ilgili kontrol yeniden geçti.
- Gerçek yerel API ile 10 uçtan uca senaryo geçti: kişisel kayıtlar, dört ekran boyutunda kapak/arka plan/hikâye saati/platform kaydetme ve düzenleme; yorum oluşturma, son yorum, eski puanlar ve başarısız güncelleme. Sağlayıcı çağrısı taklit edildi; gerçek Gemini/e-posta çağrısı yapılmadı.
- Üretim derlemesi, değişen kaynakların biçim kontrolü ve yeni Python dosyalarının Ruff kontrolü başarılı. Lint hatası yok; önceki 5 uyarı değişmedi.
- Geçici test konteynerleri temizlendi. Docker Desktop kullanıcı isteğiyle açık kalır. Geliştirme testleri canlı ortamı değiştirmedi.

Önizleme ekranları ve test kayıtları Git dışında `work/simple-character/` altındadır.

## Canlı yayın kontrolü · 7 Aralık 2026

- Uygulama kaynağı `a2c62f7`, Render dağıtımı `dep-dcbdese7bikc73dar73g`. Türkiye saatiyle 18:57:37 başlangıcıyla 44,5 saniyede başarılı / Live oldu. Auto-Deploy kapalı kaldı.
- Sağlık ve PostgreSQL başarılı; açık katalogda 62 oyun var. Cyberpunk 2077 hikâye süresi 26 saat ve kaynak metadata bilgisi korunuyor. Yeni arka plan alanları auto/null olarak dönüyor; `0017_game_backdrops` geçişiyle uyumlu.
- Canlı JavaScript `index-B1eAfZqg.js`, CSS `index-iALvuA3w.css`. Karakter sayfasında son kayıtlı yorum ve güncelleme düğmesi var; eski temel özet ve JSON alanı yok. Mobil menü açık cam yüzeyli ve oksuz; alt gezinme inceltilmiş durumda.
- Kütüphane mevcut 4 oyunla açıldı; iki başlık kısayolu kaldırıldı. Cyberpunk detayında süre var, kaynak bağlantısı ve inceleme kısayolu yok. Masaüstünde açıklama kutusu içerik yüksekliğinde. Yönetimde düzenleme formunun hikâye süresi/kaynağı, platform kutuları ve ayrı arka plan seçenekleri açıldı; kaydetmeden vazgeçildi.
- Canlı kontrol yeni kayıt, dosya yükleme veya e-posta/yorumlama çağrısı oluşturmadı. Son tarayıcı konsolunda hata yok. Geçici masaüstü boyut ayarı sıfırlandı; kullanıcı oturumu ve açık Docker/yerel önizleme korundu.
