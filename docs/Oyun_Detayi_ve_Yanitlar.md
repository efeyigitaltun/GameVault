# Kapaklar, oyun detayı ve inceleme yanıtları

5 Aralık 2026

## Değişiklikler

- Kapaklar kartlarda, oyun detayında, haftanın keşfinde ve yönetici önizlemesinde kendi en-boy oranlarıyla gösterilir. Sabit görüntü yüksekliği zorlanmaz; görselin başlığı/kenarları kesilmez ve kutunun içinde siyah şerit oluşmaz. Görsel genişletilerek yapay biçimde netleştirilmez.
- Kullanıcının gösterdiği Balatro, Celeste ve Ghost of Tsushima kapakları canlı yönetici panelinden yenilendi. Eski 460×215 yerine resmî Steam sayfalarındaki 616×353 kapaklar yüklendi; canlıdan geri okunarak boyutları doğrulandı. Oyun puanları ve bilgileri değiştirilmedi. Diğer kapakların kaynak çözünürlüğü bu işlemle artmaz. Yeni yüklemeler için 1280×720 veya daha büyük yatay görsel önerisi forma eklendi.
- Genel bakış ve İncelemeler artık klavye ile de kullanılabilen gerçek sekmelerdir. Seçili sekme adresin `#about` / `#reviews` bölümünde kalır. Hakkında metni, etiketler ve oyun bilgileri ayrı kartlara yerleştirildi; incelemeler başlık, tarih, yıldız ve yanıt alanıyla gösterilir.
- Puanlar **0,5–5 aralığında, yarım yıldız adımlarıyla** seçilir. Yarım yıldızlar görsel olarak da gösterilir. Kütüphane, ortalama puan, temel tercih özeti ve Gemini girdisi bu değerleri korur. Gemini yorum metni/girdi sürümü güncellendiğinden eski raporlar gerektiğinde güncel değil olarak işaretlenir.
- Üyeler gerçek yazılı incelemelere yanıt verebilir. Yanıtlar herkese açıktır; kullanıcı yalnız kendi yanıtını düzenleyebilir veya silebilir. 2000 karakter sınırı, CSRF/kaynak kontrolü, spoiler gizleme ve hesap başına 15 dakikada 30 yeni yanıt sınırı bulunur. Konuklar okuyabilir; yazmak için giriş gerekir.
- Yanıtlar 20'şer yüklenir. İlk sürüm tek seviyeli yanıtları destekler. Arşivlenmiş oyunlara yeni yanıt/düzenleme yapılamaz; kullanıcı kendi yanıtını silebilir. Sadece puan içeren, yazısı olmayan bir kayıt tartışmaya açılmaz. İncelemenin silinmesi altındaki yanıtları da kaldırır; silme penceresinde bu belirtilir.
- Ana menüde seçim değiştikçe kısa, düşük sesli bir ton üretilir. Harici ses dosyası/servisi kullanılmaz. Tarayıcının ses kuralları nedeniyle ilk tıklama veya klavye etkileşimi gerekir. Ses düğmesiyle kapatma tercihi tarayıcıda saklanır. Aynı bölüme tekrar odaklanmak çift ses çıkarmaz.
- Seçili menünün beyaz zemini soldan sağa saydamlaşır; kırmızı alt çizgi korunur. Ses düğmesi küçük ekranlarda mevcut alt satırda yer alır.

## Veritabanı

`0011_review_discussions` geçişi eski tam sayı puanları koruyarak `numeric(2,1)` alanına taşır; aralık/adım kontrollerini ve `review_replies` tablosunu ekler. Hesap, kütüphane ve inceleme kayıtları silinmez. Başlangıçtaki Alembic geçişi yayın sırasında otomatik uygulanır. Yarım puanlar veya yanıtlar oluşmuşsa veri kaybına yol açacak downgrade durdurulur; önce veri aktarımı/uyumlu geri dönüş planı gerekir.

## Kontroller

Gerçek Neon veya yerel kullanıcı verileri yerine ayrı geçici PostgreSQL 18/Mailpit ortamı kullanıldı. Gerçek Google, Gemini ve e-posta anahtarları testlere verilmedi.

- **245 Python testi geçti.** Eski puanların migration sonrasında korunması, yarım puanların uçtan uca taşınması, yanıt sahipliği, konuk/CSRF koruması, sayfalama, arşiv ve hız sınırı kontrol edildi.
- **84 tarayıcı testi geçti; 7 test ekran matrisi nedeniyle planlı atlandı.** Yeni akış masaüstü, 390 ve 320 piksel ekranlarda; menü sesi dört ekran projesinde sınandı. İlk 320×640 yerleşim sorunu düzeltilip paket yeniden çalıştırıldı.
- Son derleme ve biçim kontrolü başarılı. Lint hatası yok; önceki 5 uyarı sürüyor. Kullanılmayan eski yıldız/inceleme CSS kuralları temizlendi.
- Geçici konteynerler temizlendi ve Docker Desktop kapatıldı. Fiziksel cihazda sesin duyumu ve farklı tarayıcıların ses izinleri kullanıcı tarafından ayrıca denenebilir.

## Kapak kaynakları

[Balatro](https://store.steampowered.com/app/2379780/Balatro/), [Celeste](https://store.steampowered.com/app/504230/Celeste/), [Ghost of Tsushima DIRECTOR'S CUT](https://store.steampowered.com/app/2215430/Ghost_of_Tsushima_DIRECTORS_CUT/). Kaynak görseller çalışma alanında tutulur; görsel hakları ilgili sahiplerine aittir.

## Canlı yayın

Kullanıcının açık onayıyla **`9a52fcc3dc2f210004e980421ca26c52f0e525bf`** main dalına alındı ve Render'da özellikle bu commit seçildi. **`dep-dca69jjrjlhs738uhpn0`** dağıtımı 5 Aralık 2026 saat **22:23:58 Türkiye saati** başlangıcıyla **40,7 saniyede başarılı / Live** oldu. Asıl bilgisayar projesi de main dalında bu sürüme getirildi; özel ayarlar ve diğer dosyaların korunduğu kontrol edildi.

Canlı Celeste sayfasında mevcut 1 oyuncu puanı ve 1 inceleme korundu. Kapak 616×353 olarak, `contain` yerleşimiyle yüklendi. Genel bakış/İncelemeler sekmeleri ve yanıt listesinin yüklenmesi doğrulandı; yanıt kutusu kullanılabilir durumda. Masaüstü ve 390×844 görünümünde 4,5 yıldız seçildi ve **kaydetmeden vazgeçildi**. Yeni puan, inceleme veya yanıt gönderilmedi.

Mobilde yatay taşma görülmedi (390 piksel pencere / 375 piksel kullanılabilir alan / 375 piksel içerik). 1280×720 ana ekranda klavye seçimi, ses kontrolü ve soldan sağa saydamlaşan beyaz zemin doğrulandı; tarayıcı konsolunda hata görülmedi. Sesin gerçek cihazdaki duyumu ayrıca kullanıcı tarafından denenebilir. Ekran ölçüsü geçici kontrolün ardından varsayılana döndürüldü. Bu yayın için Docker açılmadı.


## Kullanıcı geri bildirimi sonrası arayüz düzeltmesi

- Puan düğmeleri kaldırıldı. Yerel `range` sürgüsü fare, dokunma ve klavye ile 0,5 aralıklı puan seçer. Yıldız ve sayı anında güncellenir. İlk seçimde puan önizlemesinin boyu değişip sürüklemeyi kesmesin diye önizleme alanı sabit yer ayırır.
- Ana ekranın ok, Home/End ve Enter kontrolü artık sadece menü odağına bağlı değildir. Boş alana tıklandıktan sonra son seçili bölümden devam edilir. Odaklanmış diğer bağlantı/düğmelerin Enter davranışı korunur; form alanlarının tuşlarına ve tarayıcı kısayollarına müdahale edilmez. Dinleyici ana ekrandan ayrılınca kaldırılır.
- Önceki sabit 16:9 alan, 460×215 kapaklara siyah şerit ekliyordu. Kartlar ve oyun detayında doğal oran; haftanın keşfi, inceleme penceresi ve yönetici önizlemelerinde otomatik yükseklik kullanıldı.
- Bu turda yalnız arayüz değişti; API ve veritabanı geçişi yok. Docker açılmadı. Yeni `npm run test:ui` komutu yerel örnek API yanıtlarıyla üretim derlemesini test eder. Gerçek hesap, e-posta veya canlı veri kullanmaz.
- Dört ekran boyutunda **16 arayüz testi geçti**: ilk girişte klavye, boş alana tıklama ve fareyle seçim sonrası ok/Enter, konuk kilitleri, alt satır düğmelerinin normal Enter davranışı, sürükleme, mobil dokunma, yarım puan kaydı/yeniden açma, hata sonrası taslağı koruma ve farklı kapak oranları. Derleme/biçim kontrolü başarılı; lint hatası yok, önceki 5 uyarı sürüyor. Önceki 245 Python ve 84 tarayıcı sonucu önceki özellik paketine aittir; bu turda yeniden çalıştırılmadı.


Arayüz düzeltmesinin yayını: Kullanıcının açık onayıyla **`ed3f3541675537fe89c62ed276405f05e417b92d`** main'e alındı. Render **`dep-dca6m65g1s2s73ao6g90`**, 5 Aralık 2026 **22:50:48 Türkiye saati** başlangıcıyla **55,5 saniyede başarılı / Live** oldu. Asıl proje de main dalında eşitlendi; özel ayarlar ve diğer dosyalar korundu.

Canlı kontrol: Apex, ARK, Age of Empires ve diğer 460×215 kapaklar 258,6×120,86 piksel; 616×353 Balatro kapağı 258,6×148,19 piksel olarak doğal oranında görüntülendi. Apex puan penceresinde sürgü fareyle 5'e taşındı ve ok tuşuyla 4,5 seçildi; kaydetmeden vazgeçildi ve mevcut 4 puan korundu. Ana ekranın boş alanına tıklandığında aktif elemanın BODY olduğu doğrulandı; aşağı tuşu Kütüphanem'i seçti. Yeniden boş alana tıklayıp Enter'a basınca Kütüphanem'e geçildi. Canlı kullanıcı verisi yazılmadı; konsol hatası görülmedi. Ana ekran açık bırakıldı, Docker kapalı.


## Yıldızların üzerinden puan seçimi

Kullanıcının sonraki isteğiyle görünen sürgü çizgisi kaldırıldı. Puan, beş büyük yıldızın üzerinde tıklama veya sürükleme ile seçilir; fare/parmak ilerledikçe yıldızlar yarım puan adımlarıyla dolar. Sayısal karşılık altında gösterilir. Başka yerde yalnızca fareyi gezdirmek puanı değiştirmez. Kontrolün odağı ve yarım puanlık klavye desteği korunur. Puan kaydetme API'si ve mevcut kayıtlar değişmedi.

Dört ekran boyutunda **16 izole arayüz testi geçti**. Yarım yıldız sınırları, fare basılıyken dolma, mobilde gerçek dokunma hareketi, klavye, kayıt/yeniden açma ve hata sonrası taslak korunması kontrol edildi. Derleme ve biçim kontrolü başarılı; lint hatası yok, önceki 5 uyarı sürüyor. Docker açılmadı. Önizleme, yerel örnek oyun verileriyle alındı.


Yıldız kontrolünün canlı yayını: Kullanıcı onayıyla **`f8103a1a289f7fbb1e0e2ca1b7aaf3f2ea23250a`** main'e alındı. Render **`dep-dca70jdg1s2s73ap6cg0`**, 5 Aralık 2026 **23:13:01 Türkiye saati** başlangıcıyla **42,6 saniyede başarılı / Live** oldu. Bilgisayardaki asıl proje main dalında eşitlendi; özel ayarlar ve diğer dosyalar korundu. Canlı Apex inceleme penceresinde yıldızlar fareyle sürüklenerek 4,5 seçildi; beşinci yıldızın yarı dolduğu ve sayısal karşılığın güncellendiği doğrulandı. Kaydetmeden vazgeçildi; mevcut 4 puan ve inceleme korundu. Konsol hatası görülmedi. Docker kapalı.
