# Oyun araması

12 Aralık 2026: Arama, oyun adlarının yaygın kısaltmalarını ve devam oyunu numaralarının farklı yazımlarını eşleştirir.

| Arama | Eşleşen ad örneği |
| --- | --- |
| Hades 2 / Hades2 | Hades II |
| GTA / GTA6 / GTAVI | Grand Theft Auto / Grand Theft Auto VI |
| COD | Call of Duty |
| NFS | Need for Speed |
| TLOU2 | The Last of Us Part II |
| GOW | God of War |
| RDR2 | Red Dead Redemption 2 |
| AC Unity | Assassin’s Creed Unity |
| BG3 | Baldur’s Gate 3 |
| MGS5 | Metal Gear Solid V |
| FF16 | Final Fantasy XVI |
| POE2 | Path of Exile 2 |
| AOE4 | Age of Empires IV |

Keşfet, liste düzenleyicinin oyun araması, kişisel/paylaşılan kütüphane ve yönetim paneli aynı eşleştirmeyi kullanır. Mevcut tür/platform filtreleri, sayfalama ve erişim kuralları korunur.

Yaygın seri kısaltmaları `backend/app/search.py` içindeki `SERIES_ALIASES` sözlüğündedir. Yeni bir kısaltma buraya eklenebilir. En az üç harfli, sözlükte olmayan baş harf kısaltmaları da desteklenir. Kısa ve anlamı belirsiz iki harfli kısaltmalar yalnızca sözlükte tanımlanmışsa genişletilir. Her olası takma adın otomatik tanınacağı varsayılmamalıdır.

1–50 arasındaki Romen ve normal rakamlar karşılıklı eşleşir. Numara tam sözcük olarak aranır; Hades 2, Hades 20 ile karışmaz. Apostrof, kısa çizgi ve fazla boşluklar eşleştirmeyi engellemez. Türkçe harf normalleştirmesi korunmuştur. `%` ve `_` gibi karakterler SQL jokeri sayılmaz.

Veritabanındaki adlar ve `search_title` alanları değiştirilmedi; şema geçişi veya katalog yenilemesi gerekmez. Arama koşulu sorgu sırasında oluşturulur. Yeni oyunlar da aynı kurallardan yararlanır.

## Kontrol

- `backend/tests/test_search.py`: 63 PostgreSQL testi geçti. Kısaltmalar, bitişik yazımlar, Romen/normal rakamlar, farklı devam oyunları ve özel karakterler kontrol edildi.
- Değiştirilen API, 723 oyunluk gerçek katalog üzerinde salt okunur bağlantıyla yerelde çalıştırıldı. 16 arama örneği, filtreleme, sayfalama ve sorgu uzunluğu sınırı doğrulandı.
- Veritabanına yazılmadı. Docker veya yerel servis açılmadı. Değişen uygulama dosyalarında Ruff kontrolü başarılı.

## Yayın durumu

Kod hazır ve test edildi. Bu kayıt hazırlanırken Render’a yeni uygulama sürümü dağıtılmadı; canlı aramanın değişmesi için bu kodun yayımlanması gerekir.
