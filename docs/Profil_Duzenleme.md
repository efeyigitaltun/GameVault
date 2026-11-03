# Profil düzenleme

3 Kasım 2026 · Görünen ad ve biyografi

Profil sayfasındaki **Profili düzenle** düğmesi mevcut bilgilerle bir form açar. Görünen ad 1–80 karakter ve tek satır olmalıdır; biyografi isteğe bağlıdır ve en fazla 500 karakterdir. Başta ve sonda kalan boşluklar kayıtta temizlenir, biyografinin içindeki satır sonları korunur.

**Kaydet** başarılı olduğunda form kapanır, profil güncellenir ve “Profilin kaydedildi” bildirimi görünür. Bilgiler sayfa yenileme ve yeniden girişten sonra korunur. Biyografi boş kaydedilerek temizlenebilir. Görünen ad değişikliği girişte kullanılan kullanıcı adını değiştirmez.

**Vazgeç**, Escape, kapatma düğmesi ve pencerenin dışına tıklama kaydedilmemiş taslağı bırakır. Kaydetme sürerken form ve kapatma işlemleri kilitlenir. Hata olursa taslak korunur; kullanıcı tekrar deneyebilir. Uyarılar beyaz zemin, koyu mavi yazı ve turuncu alt çizgi kullanır.

## Sunucu

- `PUT /api/account/profile`: oturum sahibinin `displayName` ve `bio` alanlarını günceller; güncel hesap bilgisini döndürür.
- Oturum, izinli Origin ve CSRF başlığı gerekir. Kullanıcı kimliği oturumdan alınır.
- E-posta, kullanıcı adı, rol, avatar veya görünürlük gibi ek alanlar reddedilir. Başka hesap seçilemez.
- `GET /api/account`, kayıt/giriş ve oturum yanıtları `bio` alanını da içerir. Hesap yanıtları önbelleğe alınmaz.
- Mevcut `profiles.display_name` ve `profiles.bio` sütunları kullanılır; bu adımda migration gerekmez.
- Metinler React tarafından normal metin olarak gösterilir; HTML çalıştırılmaz.

## Kontroller

PostgreSQL testleri oturum, CSRF/Origin, hesap ayrımı, sınır değerleri, geçersiz/korunan alanlar, Unicode, kalıcılık ve biyografiyi temizlemeyi kapsar. Tarayıcı kontrolleri aynı test hesaplarını kullanarak 320, 390, 768 ve 1440 px genişlikte kaydetme, vazgeçme, hata sonrası taslağı koruma, kayıtta kapatmayı engelleme, odak geri dönüşü ve düz metin gösterimini denetler. Kullanıcının gerçek profil bilgileri testlerde değiştirilmez.

Hazır avatar/fotoğraf yükleme ve gizlilik de eklendi; [avatar notları](Avatar_ve_Fotograf.md), [gizlilik ve paylaşılan profil](Gizlilik_ve_Paylasilan_Profil.md). Sonraki adım yönetici paneli.
