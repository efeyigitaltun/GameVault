# İlk çalışan arayüz

1 Kasım 2026

Bu belge ilk arayüz tesliminin kaydıdır. Güncel API bağlantısı ve çalıştırma adımları [sunucu notlarındadır](Backend_Ilk_Adim.md). Sabit oyun verileri sonraki adımda frontend'den kaldırılıp PostgreSQL'e taşındı.

Konuk Keşfet → Oyun detayı akışı, mevcut Figma tasarımından React ve TypeScript'e aktarıldı. Bu adım yerel geliştirme içindir; FastAPI, veritabanı ve kullanıcı oturumu gerektirmez.

## Bu adımda çalışanlar

- Masaüstü üst menüsü; mobil hamburger menüsü ve sabit alt gezinme.
- Haftanın keşfi, dört örnek oyun kartı ve her oyuna ait ayrı URL.
- Büyük/küçük harfe duyarsız arama, tür/platform filtreleri ve popülerlik/puan/ad sıralaması.
- URL'de filtre saklama; detaydan dönerken seçimin korunması.
- Mobil filtre taslağı: Kapat/Escape vazgeçer, Uygula seçimleri kaydeder. Panelde Temizle taslağı sıfırlar; katalogdaki Temizle aramayı da sıfırlar.
- Sonuç bulunamadı, bilinmeyen oyun ve bilinmeyen sayfa görünümleri.
- Konuk kişisel menülerinde kilit ve giriş uyarısı; kaydetme/inceleme işlemleri gerçek kayıt yapmaz.
- Klavye odağı, atlama bağlantısı, pencerelerde Tab döngüsü, Escape ve kapatınca önceki odağa dönüş.

## Dosyalar

| Yol | Amaç |
|---|---|
| `frontend/src/styles/tokens.css` | Ortak renk, yüzey, kenarlık, gölge ve boşluklar |
| `frontend/src/components/` | Eylem butonları, oyun kartı, pencere |
| `frontend/src/pages/` | Keşfet ve oyun detayı |
| `frontend/src/data/games.ts` | Tipler, örnek veriler ve katalog işlemleri |
| `frontend/src/App.tsx` | Ortak menü, konuk uyarıları ve sayfa yolları |
| `frontend/public/assets/` | Figma'dan indirilen özgün SVG kapak ve ikonlar |
| `frontend/tests/catalog.spec.ts` | Kullanıcı akışlarını doğrulayan Playwright testleri |

Tekrarlanabilir kurulum için `frontend/package-lock.json` depoda tutulur. Başka bilgisayarda `npm ci` kullanılır. Inter yazı tipi npm paketinden yerel sunulur; Google Fonts bağlantısı kullanılmaz. Yazı tipi lisansı `frontend/public/licenses/` altında bulunur.

## Tasarım kaynakları

- [Masaüstü konuk keşfet](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl?node-id=39-224)
- [Masaüstü konuk oyun detayı](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl?node-id=39-258)
- [Mobil konuk keşfet](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl?node-id=79-2518)
- [Mobil konuk oyun detayı](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl?node-id=79-2537)
- [Mobil filtreler ve görünür kart/menü bileşenleri](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl?node-id=103-4341)

Masaüstü, mobil ve küçük öne çıkan kapaklar tasarımdaki ayrı SVG çıktılarıyla eşlendi. Dinamik oyun kapakları en-boy oranını koruyarak uyarlanır. Geçici Figma indirme adresleri uygulama içinde kullanılmaz. Bazı mobil kök ekran okumaları zaman aşımına uğradı; mobil bileşenler, filtre ekranı ve oyun detayı için alınan ayrıntılı kod bağlamı kullanıldı. Masaüstü Figma render'ı ve uygulamanın dört genişlikteki render'ları kontrol edildi; birebir piksel karşılaştırması yapılmadı.

## Doğrulama

`npm run build`, TypeScript denetimini ve üretim paketini oluşturur. `npm run test:e2e`, Chromium'da dört genişlikte gerçek gezinme, yenileme, arama, birleşik filtreler, sıralama, konuk kısıtları, klavye davranışı, görsel yüklenmesi ve yatay taşmayı denetler. Test çıktıları `frontend/test-results/` altında üretilir ve Git'e eklenmez.

İlk teslimde üretim derlemesi başarılı; 23 tarayıcı senaryosu geçti. Mobil filtre penceresi testi, masaüstü yerel açılır seçimleri kullandığı için masaüstü projesinde uygulanmaz (1 atlama). Bu sonuçlar Chromium içindir; Firefox/Safari ve gerçek cihaz kontrolleri sonraki doğrulamaya kalır.

## Sonraki adım

Birlikte arayüzü gözden geçirdikten sonra FastAPI ve PostgreSQL kurulur. Örnek verileri oyun API'sine taşır; yükleniyor, ağ hatası ve yeniden deneme durumlarını gerçek isteklerle bağlarız. Giriş ve kişisel özellikler bunu izler. Yönetici paneli bu adımda uygulamaya eklenmedi.

## Resmî kurulum kaynakları

- [Vite başlangıç](https://vite.dev/guide/)
- [React Router kurulumu](https://reactrouter.com/start/declarative/installation)
- [Playwright test yapılandırması](https://playwright.dev/docs/test-configuration)
