# Yönetici paneli

3 Kasım 2026

Adres: `/yonetim`. Yalnızca etkin `admin` hesabı erişir. Masaüstünde üstte **Yönetim**, mobilde **Menü → Yönetim** bağlantısı görünür.

## Yapılabilen işlemler

- Oyun ekleme ve düzenleme: ad, kalıcı bağlantı adı, ana tür, tema, platform, dil, etiket, açıklamalar ve oynanış modu.
- Tema ve oynanış modu açılır listelerden seçilir. Tema için hikâye, rekabet, aksiyon, keşif, strateji, gizem, hayatta kalma, iş birliği, rahatlatıcı ve yaratıcılık seçenekleri vardır. Mod için tek oyunculu, çevrimiçi/yerel çok oyunculu, kooperatif ve tek/çok oyunculu seçenekleri sunulur. Eski bir oyunun farklı değeri varsa düzenleme sırasında mevcut seçim olarak korunur.
- Hazır kapak seçimi veya bilgisayardan JPG/PNG/WebP yükleme ve önizleme. Kapak ve oyun birlikte kaydedilir; ayrıntılar [oyun kapağı yükleme](Oyun_Kapagi_Yukleme.md) belgesinde.
- Keşfet'in popülerlik sırası için sıralama önceliği belirleme. Bu değer puanı veya oyuncu sayısını değiştirmez.
- Haftanın keşfini değiştirme. Aynı anda yalnızca bir oyun seçilebilir; önceki seçim aynı işlemde kaldırılır.
- Oyun adıyla arama, yayın durumuna göre filtreleme ve sayfalama.
- Onay penceresiyle arşivleme ve yayına geri alma.

Yeni oyun örnek puan veya sahte inceleme almaz. İlk gerçek puan gelene kadar `0 oyuncu puanı` gösterir. Örnek oyunlar panelde etiketlidir.

Arşivleme oyunu herkese açık katalogdan ve paylaşılan kütüphanelerden kaldırır. Oyuncuların kendi kütüphane, puan ve inceleme kayıtları silinmez. Geçmişi olan oyuncu arşivlenmiş detayı okuyabilir; yeni kayıt yapamaz. Yayına geri alma eski puanları korur; haftanın keşfi otomatik seçilmez. Kalıcı silme uç noktası yoktur.

## Yetkiler

Menü bağlantısını gizlemek tek başına koruma değildir. Bütün `/api/admin/*` istekleri oturumdaki hesabın güncel rolünü ve etkinliğini kontrol eder. Kayıt ve profil düzenleme istekleriyle `admin` olunamaz. Yazma işlemlerinde izinli Origin ve CSRF belirteci de zorunludur. Hesap rolü düşürülünce mevcut oturumun yönetici erişimi bir sonraki istekte kesilir.

Katalog yazmaları PostgreSQL transaction advisory lock ile sıraya alınır. Haftanın keşfi için mevcut benzersiz indeks korunur. Kapak alanı dosya yolu veya dış URL kabul etmez; paketli şablon veya sunucunun doğrulayıp yeniden ürettiği yükleme kullanılır. 29 Kasım güncellemesiyle özel kapak desteği eklendi; güncel şema başlığı `0010_game_covers`.

## İlk yönetici hesabı

Uygulama gerçek bir hesabı kendiliğinden yükseltmez. Önce hangi etkin hesabın yönetici olacağı belirlenir. Proje kökünde aşağıdaki komut yalnızca **önizleme** yapar:

```powershell
backend/.venv/Scripts/python.exe -m app.admin_account --username KULLANICI_ADI --role admin
```

Seçilen hesaba açıkça yetki vermek için `--apply` eklenir. Yetkiyi geri almak için aynı komutta `--role user --apply` kullanılır. Komut mevcut hesabın parolasını veya e-postasını göstermez. Rol yönetimi web API'sine açılmamıştır.

Rol değiştikten sonra sayfayı yenilemek yeterlidir. Yönetici hesabı için ayrıca farklı bir şifre oluşturulmaz; kendi mevcut girişi kullanılır.

## API

| İstek | İşlem |
|---|---|
| `GET /api/admin/games?q=&status=all&limit=20&offset=0` | Arşivdekiler dahil liste |
| `POST /api/admin/games` | Yeni oyun |
| `PUT /api/admin/games/{slug}` | Oyun bilgilerini düzenleme |
| `PUT /api/admin/games/{slug}/archive` | `{ "isArchived": true/false }` ile arşivle/geri al |

Bağlantı adı kayıttan sonra değişmez. Puan, örnek oyun durumu ve incelemeler bu formla değiştirilemez.

## Doğrulama

Sunucu testleri konuk/üye engelini, rol taklidini, CSRF kontrolünü, kayıt doğrulamayı, keşif seçiminin devrini, arşiv geçmişini ve yetki iptalini izole PostgreSQL şemalarında denetler. Tarayıcı testleri yönetici işlemlerini 1440, 768, 390 ve 320 px genişliklerde gerçek API ile çalıştırır; kayıt hatasında taslağın korunmasını ve klavye odağının geri dönmesini kontrol eder.

Tarayıcı testindeki bilinen yönetici hesabı sadece `app.e2e_server` tarafından rastgele ve doğrulanmış test şemasında oluşturulur. Normal API başlangıcında veya gerçek veritabanında bu hesap oluşturulmaz.


## Arka plan, hikâye süresi ve platform kontrolleri

7 Aralık 2026 tarihinde yayımlanan `a2c62f7` sürümünde arka plan ayrı yüklenebilir/gizlenebilir, hikâye saati düzenlenebilir ve platformlar seçim kutularıyla yönetilebilir. [Ayrıntılı özellik ve kontrol kaydı](Sade_Karakter_Mobil_Menu_ve_Arka_Plan.md). Canlı form kaydetmeden açılarak doğrulandı.


## 9 Aralık 2026 · Yorum denetimi

Yönetim ekranında Oyun kataloğu ve Yorum denetimi bölümleri bulunur. Denetimde oyun incelemeleri, inceleme yanıtları, liste yorumları ve liste yanıtları ayrı filtrelenir; metin veya oyuncu adıyla aranır. Her kaldırma işlemi hedef metni gösteren onay penceresinden geçer. İnceleme metni kaldırılırken puanı korunur; ilgili beğeni ve yanıtlar kaldırılır. Liste yorumu kaldırılırsa altındaki yanıtlar da kaldırılır. İşlemler sunucuda yönetici rolü, Origin ve CSRF kontrolü ister. Normal kullanıcı ve konuklar denetim uçlarına erişemez.

Yeni uçlar: `GET /api/admin/moderation`, `DELETE /api/admin/moderation/{kind}/{id}`. Yeni liste yanıtı türü için `0019_list_comment_replies` geçişi gerekir. Geçiş canlı veritabanına uygulandı; yorum denetimi canlıda açılarak doğrulandı. Ayrı PostgreSQL testlerinde 41 kontrol, dört ekran boyutunda 28 yorum/yanıt/sayfalama kontrolü geçti. Docker ve geçici test servisleri kapatıldı.
