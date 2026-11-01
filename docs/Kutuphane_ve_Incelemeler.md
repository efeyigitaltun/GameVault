# Kütüphane, puanlar ve incelemeler

1 Kasım 2026

Giriş yapan kullanıcı oyun detayından oyun ekleyebilir, durumunu değiştirebilir ve 1–5 yıldız verebilir. İnceleme metni isteğe bağlıdır; 5000 karakterle sınırlıdır. Metin herkese açık görünür. Spoiler işaretli metinler okuyucu açana kadar kapalıdır.

## Kurallar

- Her kullanıcı–oyun çifti için tek kütüphane kaydı ve tek puan/inceleme kaydı vardır. Tekrar kaydetmek mevcut kaydı günceller.
- Durumlar: Oynamak istiyorum, Oynuyorum, Bitirdim, Ara verdim, Bıraktım.
- Kütüphane durum filtreleri, isim araması, son eklenen/isim sıralaması ve 24 kayıtlık sayfalama içerir. Durum sayıları tüm kişisel kütüphaneye aittir; arama sonuç sayısı ayrı hesaplanır.
- Oyunu kütüphaneden çıkarmak için onay gerekir; puan ve inceleme korunur. Puan/inceleme silme ayrı onay ister. Vazgeç/Escape taslağı kaydetmez.
- Yalnızca yıldız vermek ortalamaya ve puan sayısına katılır; inceleme sayısını artırmaz. Ortalama yalnızca gerçek kullanıcı puanlarından hesaplanır. Gerçek puan yoksa mevcut gösterim verisi “Örnek puan” etiketiyle gösterilir.
- Gerçek inceleme olmadığında tasarım örnekleri ayrı ve açık etiketle görünür. Gerçek inceleme listesi son güncellenen 50 metinle sınırlıdır; toplam sayı ayrıca döner.
- Arşivlenmiş oyunlar keşifte görünmez. Önceden kütüphanesine ekleyen/puanlayan kullanıcı geçmiş detaya erişebilir. Yeni kayıt veya değişiklik kabul edilmez; kişisel kaydın silinmesi mümkündür.
- Başarısız kayıt istekleri başarı bildirimi üretmez. İnceleme taslağı tekrar denemek için pencerede kalır. Uyarılar beyaz zemin, koyu mavi metin ve turuncu alt çizgi kullanır.
- Profil dört gerçek sayıyı gösterir: kütüphane, bitirilen oyun, puanlanan oyun, metinli inceleme. Oyuncu karakteri sayfası farklı oyun puanı sayısını gösterir; karakter hesaplaması bu aşamaya dahil değildir.

## API

| Uç | Davranış |
|---|---|
| `GET /api/me/games/{slug}` | Oturum sahibinin durum ve puanı/incelemesi |
| `GET /api/me/library` | Kişisel liste; `q`, `status`, `sort`, `limit`, `offset` |
| `PUT /api/me/library/{slug}` | `{status}` ile ekle/güncelle |
| `DELETE /api/me/library/{slug}` | Yalnızca kütüphane kaydını kaldır |
| `PUT /api/me/reviews/{slug}` | `{rating, text, isSpoiler}` ile ekle/güncelle |
| `DELETE /api/me/reviews/{slug}` | Puanı ve metni birlikte kaldır |
| `GET /api/me/stats` | Kişisel oyun istatistikleri |

Kişisel GET yanıtları `no-store` kullanır. Yazma/silmede HttpOnly oturum, izinli Origin ve oturuma bağlı `X-CSRF-Token` gerekir. Kullanıcı kimliği istek gövdesinden alınmaz; fazladan alanlar reddedilir. Benzersizlik, puan aralığı, durum seçenekleri ve metin uzunluğu PostgreSQL kısıtlarıyla da korunur.

## Kurulum ve doğrulama

`0003_library_reviews`, mevcut hesap ve katalog tablolarını silmeden `user_library` ve `reviews` tablolarını ekler:

```powershell
backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
backend/.venv/Scripts/python.exe -m pytest backend/tests -q --tb=short
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

API testleri gerçek PostgreSQL'in geçici şemalarında sahiplik, farklı hesaba erişim, CSRF, geçersiz veri, mükerrer kayıt, gerçek ortalama ve arşiv geçmişini doğrular. Tarayıcı testleri dört genişlikte kalıcı kayıt, hata/tekrar deneme, düzenleme, spoiler, vazgeçme ve silme akışlarını çalıştırır. Gerçek kullanıcı verileri test için kullanılmaz.

Son doğrulama: 23 API testi ve 47 Chromium senaryosu geçti. Mobil filtre penceresi testi masaüstünde uygulanmadığından 1 senaryo atlandı. Üretim derlemesi başarılı; Alembic model–migration farkı yok. Lint hata üretmedi; mevcut React geliştirme kuralları için 5 uyarı sürüyor.

Uygulamada kayıtları tek sorguyla eklemek/güncellemek için [SQLAlchemy PostgreSQL upsert](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html#insert-on-conflict-upsert) kullanılır.
