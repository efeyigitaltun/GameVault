# Gizlilik ve paylaşılan profil

3 Kasım 2026

**Profil → Profili düzenle → Gizliliği düzenle** penceresinde profil ve kütüphane için **Yalnızca ben** / **Herkese açık** seçilir. Ayarlar kendi penceresinde kaydedilir. Kaydetme veya vazgeçme sonrasında ad/biyografi taslağı korunarak profil düzenlemeye dönülür. Hata durumunda seçilen değerler korunur.

## Görünürlük kuralları

| Profil | Kütüphane | Diğer kullanıcılar ve konuklar |
|---|---|---|
| Yalnızca ben | Yalnızca ben | Profil, fotoğraf ve kütüphane görüntülenmez |
| Herkese açık | Yalnızca ben | Kullanıcı adı, görünen ad, biyografi ve profil görseli görünür; kütüphane, durumlar ve sayılar dönmez |
| Herkese açık | Herkese açık | Yukarıdakilere ek olarak arşivlenmemiş kütüphane oyunları, durumları ve bu oyunlara verilen kişisel puanlar görünür |

Profil gizliyken kütüphane herkese açık olamaz. Arayüz profil gizlenince kütüphane seçimini kapatır; sunucu tutarsız isteği reddeder, veritabanı da bu kuralı check constraint ile korur.

E-posta, hesap kimliği/rolü, doğrulama/oturum bilgileri ve oyuncu karakteri/Gemini yorumu paylaşılan profil API'sinde bulunmaz. Oyun sayfalarında yayımlanmış incelemeler ve mevcut genel puan ortalamaları bu ayarlardan bağımsızdır; form bunu açıklar. Kendi hesabı olan kullanıcı kişisel `/api/me` verisine ve profil fotoğrafına her zaman kendi oturumuyla erişebilir.

Bu aşamada herkese açık profil bağlantısı `/oyuncu/{kullanici_adi}` adresindedir. Kendi profilindeki **Paylaşılan görünümü aç** bağlantısından veya gerçek bir oyun incelemesindeki kullanıcı adına tıklayarak ulaşılır. Bu sayfa konuklara da açıktır; özel düzenleme/silme kontrolleri içermez. Profil gizliyse veya bulunamıyorsa aynı genel ekran görünür. Yayın henüz yapılmadığı için bu bağlantılar mevcut yerel uygulamada çalışır.

## Sunucu

| Uç | Davranış |
|---|---|
| `PUT /api/account/privacy` | `{ "isPublic": false, "libraryIsPublic": false }`; oturum sahibi için strict boolean, Origin ve CSRF kontrolü |
| `GET /api/players/{username}` | Yalnızca aktif ve herkese açık hesabın izin verilen profil alanları |
| `GET /api/players/{username}/library` | Profil ve kütüphane açıksa arama/durum/sıralama/sayfalama; özel profil 404, açık profilde özel kütüphane 403 |
| `GET /api/players/{username}/avatar?v=…` | Profil açıksa normalize edilmiş yükleme; her istekte görünürlük kontrolü |

Her başarılı paylaşım yanıtı ve gizlilikten kaynaklanan erişim reddi `Cache-Control: no-store` taşır. Gizli, bulunmayan ve devre dışı hesapların profil uçları aynı 404 yanıtını verir. Kütüphane gizliyken oyunlar, toplamlar ve durum sayıları dönmez. Arşivli oyunlar paylaşılan görünümde ve onun sayılarında bulunmaz; sahip kendi geçmişini görmeye devam eder. Fotoğraf yanıtı `nosniff` ve kısıtlayıcı CSP başlıklarını korur; kullanıcı adından dosya yolu oluşturulmaz.

Paylaşılan fotoğraf adresi kişisel `/api/account/avatar/image` adresinden ayrıdır. Paylaşım kapatıldıktan sonraki yeni istekler, önceden bilinen paylaşım/fotoğraf adreslerinde de reddedilir. Önceden görüntülenmiş veya indirilmiş içerik geriye dönük olarak geri alınamaz.

## Migration ve varsayılanlar

`0006_profile_privacy`, `library_is_public` sütununu ve `ck_profile_library_visibility` kısıtını ekler. Önceden arayüzde kullanılmayan `is_public` bayrağını mevcut hesaplarda `false` yapar ve yeni hesap varsayılanını da `false` olarak değiştirir. Böylece yeni paylaşım uçları açılırken eski hesap bilgileri kendiliğinden yayımlanmaz. Ad, biyografi, fotoğraf, oyun ve incelemeler korunur. Her iki paylaşım seçimi ilk açılışta **Yalnızca ben** olur.

## Kontroller

Sunucu testleri konuk/başka hesap/sahip erişimini, tutarsız veya sahte kullanıcı kimlikli yazmaları, CSRF/Origin'i, izin verilen alanları, gizli kütüphane sayılarını, fotoğraf erişiminin kesilmesini, arşivleri, devre dışı hesapları ve migration sonrası açık onay gerekliliğini denetler. Mevcut kütüphane API'siyle paylaşılan okuma aynı filtreleme yardımcısını kullanır; sahip ve herkese açık görünüm ayrı kurallarla test edilir.

Tarayıcı testleri 320, 390, 768 ve 1440 px genişlikte ayrı, oturumsuz konuk penceresi açar. Profil açma, kütüphane paylaşma/gizleme, fotoğraf erişimi, arama, taslak koruma, hata sonrası yeniden deneme ve tekrar gizleme kontrol edilir. Testler izole PostgreSQL şemasında çalışır; kullanıcının gerçek paylaşım tercihleri açılmaz.

Sonraki geliştirme adımı yönetici paneli ve oyun yönetimi.
