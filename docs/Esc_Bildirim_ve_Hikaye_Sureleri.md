# Esc, bildirimler ve ana hikâye süreleri

7 Aralık 2026. Bu çalışma incelemeye hazırdır; henüz canlıya alınmadı.

## Kullanım

- Keşfet, oyun detayı, kütüphane, profil, karakter, listeler, yönetim ve giriş sayfalarında Esc ana oyun menüsüne (`/`) döner. Oturum veya konuk durumu değişmez.
- Açık pencere veya seçim kutusunda ilk Esc o bileşene aittir. Kaydetme sürerken kilitli pencere Esc ile kapatılamaz. Sonraki Esc ana menüye döner.
- Bitirilebilir kampanyası olmayan oyunun istatistiklerinde “Bitirdim” satırı gösterilmez. Eski kişisel kayıtlar ve gerçek toplamlar değiştirilmez.
- Başarı bildirimleri sağ altta küçük, kapatılabilir saydam kartlardır. Telefonda ve tablette alt gezinme menüsünün üzerinde kalırlar. Başarı kartı 8 saniye sonra kapanır; bağlantı veya kapatma düğmesi odaktayken/üzerindeyken bekler. Metin alanı alttaki düğmelere tıklamayı engellemez. Konuk giriş uyarısı da aynı bileşeni kullanır; hata mesajları ilgili formun içinde kalır.
- Oyun detayındaki “Bir bakışta” bölümünde ana hikâye için yaklaşık saat ve kaynak bağlantısı gösterilir. Yan görevler, DLC ve yüzde yüz tamamlama süresi değildir. Süre oyun tarzına göre değişir; roguelike oyunlarda temel bitirme hedefini ifade eder.
- Yönetici oyun formunda kampanya seçeneği açıkken süre ve kaynak bağlantısını birlikte ekleyebilir veya ikisini de boş bırakabilir. Sıfır/negatif/aşırı süreler, kaynak olmadan saat, saat olmadan kaynak ve HTTP(S) dışındaki bağlantılar reddedilir.

## Veritabanı ve yayın

`0016_story_times` iki isteğe bağlı alan ekler: `main_story_hours` ve `story_time_source`. Başlangıç verisi yalnızca bağlantı adı, oyun adı ve kampanya desteği eşleşen oyunları günceller. Hesaplara, puanlara, yorumlara, listelere veya kütüphane kayıtlarına dokunmaz. Eski istemcinin bu alanları içermeyen sıradan düzenlemesi mevcut süreyi silmez; kampanya kapatılırsa süre de temizlenir.

Yeni ortam değişkeni veya servis anahtarı gerekmez. Canlıya alınırken mevcut Alembic başlangıç adımı geçişi uygular. Yeni bir açık yayın talebi gelene kadar Render ve main değiştirilmez.

## Kaynaklı başlangıç verisi

Kaynaklar 7 Aralık 2026 tarihinde kontrol edildi. GOG ve Deku Deals sayfalarında gösterilen HowLongToBeat “Main / Main Story” ölçüleri ile belirtilen rehberlerin ana hikâye tahminleri kullanıldı. Farklı kaynakların tahminleri değişebilir; uygulama kendi kullanıcılarının ölçtüğü bir süre olduğunu iddia etmez. Doğrulanmış değer bulunmayan oyunlarda “Süre bilgisi henüz yok” gösterilir. Kurmaca örnek oyunlara süre uydurulmaz.

| Oyun | Yaklaşık saat | Kaynak |
| --- | ---: | --- |
| Baldur's Gate 3 | 73,0 | [Kaynak](https://www.gog.com/en/game/baldurs_gate_iii) |
| Celeste | 8,5 | [Kaynak](https://thebacklogbrief.com/games-for-short-play-sessions/) |
| Cyberpunk 2077 | 26,0 | [Kaynak](https://www.gog.com/en/game/cyberpunk_2077) |
| Danganronpa: Trigger Happy Havoc | 25,5 | [Kaynak](https://www.dekudeals.com/items/danganronpa-trigger-happy-havoc) |
| DARK SOULS III | 31 | [Kaynak](https://www.dekudeals.com/items/dark-souls-iii) |
| DAVE THE DIVER | 25 | [Kaynak](https://www.dekudeals.com/items/dave-the-diver) |
| Dead Cells | 14,0 | [Kaynak](https://www.gog.com/en/game/dead_cells) |
| DEATH STRANDING DIRECTOR'S CUT | 38 | [Kaynak](https://thebacklogbrief.com/death-stranding-order-evenings/) |
| Detroit: Become Human | 12 | [Kaynak](https://www.dekudeals.com/items/detroit-become-human) |
| Disco Elysium - The Final Cut | 23,5 | [Kaynak](https://www.gog.com/en/game/disco_elysium) |
| DOOM Eternal | 14,5 | [Kaynak](https://www.dekudeals.com/items/doom-eternal) |
| DREDGE | 9,5 | [Kaynak](https://www.gog.com/en/game/dredge) |
| Dying Light | 22,5 | [Kaynak](https://www.dekudeals.com/items/dying-light-platinum-edition) |
| ELDEN RING | 60 | [Kaynak](https://thebacklogbrief.com/games-sorted-by-hours-to-finish/) |
| Ghost of Tsushima DIRECTOR'S CUT | 20 | [Kaynak](https://www.pushsquare.com/guides/ghost-of-tsushima-how-long-does-it-take-to-beat) |
| Hades | 23 | [Kaynak](https://thebacklogbrief.com/games-for-short-play-sessions/) |
| Hogwarts Legacy | 26,5 | [Kaynak](https://www.dekudeals.com/items/hogwarts-legacy) |
| Hollow Knight | 27,0 | [Kaynak](https://www.gog.com/en/game/hollow_knight) |
| Horizon Forbidden West Complete Edition | 29 | [Kaynak](https://isthereanydeal.com/game/horizon-forbidden-west-complete-edition/stats/) |
| It Takes Two | 13 | [Kaynak](https://www.dekudeals.com/items/it-takes-two) |
| No Man's Sky | 32,5 | [Kaynak](https://www.gog.com/en/game/no_mans_sky) |
| Ori and the Will of the Wisps | 12 | [Kaynak](https://www.dekudeals.com/items/ori-and-the-will-of-the-wisps) |
| Outer Wilds | 17 | [Kaynak](https://www.dekudeals.com/items/outer-wilds) |
| Portal 2 | 8,5 | [Kaynak](https://thebacklogbrief.com/games-sorted-by-hours-to-finish/) |
| Red Dead Redemption 2 | 51 | [Kaynak](https://thebacklogbrief.com/games-sorted-by-hours-to-finish/) |
| Resident Evil 4 | 16 | [Kaynak](https://www.charlieintel.com/resident-evil/how-many-chapters-in-resident-evil-4-time-to-beat-full-chapter-list-234540/) |
| Sekiro: Shadows Die Twice - GOTY Edition | 30 | [Kaynak](https://www.dekudeals.com/items/sekiro-shadows-die-twice) |
| Slay the Spire | 12,0 | [Kaynak](https://www.gog.com/en/game/slay_the_spire) |
| Stray | 5 | [Kaynak](https://www.dekudeals.com/items/stray) |
| Subnautica | 29,5 | [Kaynak](https://www.dekudeals.com/items/subnautica) |
| Terraria | 51,5 | [Kaynak](https://www.gog.com/en/game/terraria) |
| The Binding of Isaac: Rebirth | 5,5 | [Kaynak](https://www.gog.com/en/game/the_binding_of_isaac_rebirth) |
| The Witcher 3: Wild Hunt | 56,5 | [Kaynak](https://www.gog.com/en/game/the_witcher_3_wild_hunt) |
| Undertale | 7,0 | [Kaynak](https://www.gog.com/en/game/undertale) |

## Kontroller

- 57 API/veritabanı kontrolü: yetki, veri geçişi, eski kayıtlar, kaynak/süre doğrulaması, katalog ve gizlilik.
- Dört ekran boyutunda 24 yeni arayüz kontrolü: sayfalardan Esc, pencere önceliği, kaydetme kilidi, konuk/üye oturumu, saat ve kaynak, istatistik satırı ve bildirim konumu. Önceki 32 ilgili arayüz kontrolü de geçti.
- Gerçek API ile yönetim panelinde dört ekran boyutunda saat/kaynak kaydetme ve düzenleme, kapak yükleme, arşivleme/geri alma ve kişisel kayıt akışları başarılı oldu.
- Derleme, Prettier ve değişen Python dosyalarının Ruff kontrolü başarılı; lint hatası yok, mevcut beş uyarı sürüyor.
- Testler ayrı geçici PostgreSQL ve posta kutusunu kullanır. Geçici test konteynerleri temizlenir; kullanıcının son talebine göre Docker Desktop açık bırakılır.

Yerel önizleme görselleri `work/escape-storytime/ui/` altındadır. Canlı oyuncu verileri testte kullanılmadı; gerçek e-posta veya Gemini çağrısı yapılmadı.
