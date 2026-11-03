# Oyuncu karakteri

3 Kasım 2026 · İlk çalışan sürüm

`GET /api/me/character`, yalnızca oturum sahibinin temel oyun tercihlerini döndürür. Yanıt önbelleğe alınmaz. Temel özet her istekte mevcut puanlardan hesaplanır. İsteğe bağlı Gemini yorumu ayrıca eklendi; kurulumu ve `0004_character_ai` migration'ı için [Gemini notları](Gemini_Kurulumu.md).

## Kurallar

- En az 3 farklı oyun puanı gerekir. 0–2 puanda ilerleme görünür, yorum üretilmez.
- Yorumlara yalnızca 4–5 yıldız verilen oyunlar katkı sağlar. Sıralama ağırlığı: 4 yıldız = 1, 5 yıldız = 2. Eşitlikte önce dayanak oyun sayısı, ardından sabit başlık anahtarı kullanılır.
- Tür, tema ve etiketler açık bir eşleştirme listesiyle okunur. Örneğin “Duygusal anlatı” hikâye başlığına, “Rekabet” rekabet başlığına katkı sağlar. İnceleme metni, oyun açıklaması, kütüphane durumu ve oynama süresi değerlendirilmez.
- Bir oyun, aynı başlığa birden fazla etiketi uysa bile yalnızca bir kez katkı verir. Bir oyun farklı başlıkları destekleyebilir.
- Tek dayanak oyun “ilk ipucu”, iki veya daha fazla dayanak oyun “ortak tercih” olarak gösterilir. Tüm dayanak oyunlar ve kullanıcının puanları görünür; oyun detayına gidilebilir.
- 1–3 yıldızdan sevilen özellik çıkarılmaz. Yüksek puan yoksa veya etiketler eşleşmiyorsa açıklayıcı boş durum gösterilir. Eşleşmeyen oyun sayısı ayrıca belirtilir.
- Puan düzenleme/silme sonucu bir sonraki istekte değiştirir. Kütüphaneden çıkarma puanı silmez. Arşivlenmiş oyunların puanları kullanıcının geçmişinin parçası olarak korunur.
- Bu ilk sürüm oyun tercihlerini anlatır; kişilik veya psikolojik durum hakkında çıkarım yapmaz. Yüzdeler, kesin kişilik tipleri ve yapay zekâ servisi kullanılmaz.

## Uygulama

- `backend/app/character.py`: açık kurallar, hesaplama ve oturum korumalı API.
- `frontend/src/pages/CharacterPage.tsx`: başlangıç, sonuç, yükleniyor, hata ve yeniden deneme durumları.
- Sayfaya dönme veya “Yeniden hesapla” güncel puanları okur. Sonuç herkese açık profil API'sine eklenmez.
- Yeni oyunlar eklenirken tutarlı tema/etiket seçilmeli; bilinmeyen etiketlerden tahmin üretilmez. Kural listesi gerektiğinde genişletilir.

## Kontroller

Algoritma testleri veri eşiğini, düşük puanları, bilinmeyen etiketleri, tekrar etiketleri, ağırlıkları ve eşitlikleri denetler. PostgreSQL testi oturum sahibine özel sonuç, tekrar puanlama, arşivleme, puan değiştirme ve silmeyi doğrular. Tarayıcı testleri 320, 390, 768 ve 1440 px genişlikte başlangıç/sonuç ekranlarını, dayanak bağlantısını ve bağlantı hatasından kurtulmayı kapsar. Test verileri ayrı PostgreSQL şemalarında tutulur.

Sonraki adım: profil düzenleme, avatar ve görünürlük ayarları. Yönetici paneli ayrı geliştirme adımıdır.
