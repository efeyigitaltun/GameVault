# GameVault teknik planı

31 Ekim 2026 · Planlama aşaması

## 5 Aralık 2026 güncel durum

Ana ürün özellikleri ve canlı yayın tamamlandı: hesaplar/Google girişi, e-posta doğrulama/şifre yenileme, kütüphane, inceleme, avatar, gizlilik, oyuncu karakteri/Gemini, yönetici paneli ve kapak yükleme çalışıyor. Canlı adres https://gamevault-e.me. Google Production ayrımı ve mobil taşma düzeltmesi doğrulandı; otomatik şifreli yedeklerin son beş zamanlanmış işi başarılı. Aşağıdaki eski tarihli plan ilk geliştirme sırasını korur; güncel sonuçlar [canlı yayın kaydındadır](../docs/Canli_Yayin.md).

## 3 Kasım 2026 durum güncellemesi

Çalışan yerel sürümde Keşfet/oyun detayı, kayıt/oturum, kütüphane, puan/inceleme, profil/avatarlı fotoğraf, paylaşım gizliliği, oyuncu karakteri ve isteğe bağlı Gemini yorumu tamamlandı. Yönetici panelinde oyun ekleme/düzenleme, hazır kapak seçimi, haftanın keşfi ve geçmişi koruyan arşivleme var. İlk yönetici hesabı açık atamayla etkinleştirilir; normal üyeler katalog yönetemez.

Sıradaki işler: Google ile giriş, e-posta doğrulama ve şifre yenileme; özel oyun kapağı yükleme; yayın ortamı ve son cihaz/tarayıcı kontrolleri. Aşağıdaki adım tablosu ilk planı korur; güncel uygulama ayrıntıları [ana README](../README.md) ve [yönetici notlarında](../docs/Yonetici_Paneli.md).

## Teknoloji kararı

İlk tercih FastAPI ve PostgreSQL. React deneyimine uygun olarak arayüzü TypeScript ile geliştireceğiz.

| Bölüm | Tercih | Görevi |
|---|---|---|
| Arayüz | React + TypeScript + Vite | Figma ekranlarını tekrar kullanılabilir bileşenlere dönüştürmek |
| Sayfa geçişleri | React Router | Giriş, keşfet, oyun detayı ve kişisel sayfaların adreslerini yönetmek |
| Tasarım | CSS değişkenleri ve CSS Modules | Renk, yazı, boşluk ve durumları ortak tanımlamak |
| Sunucu | FastAPI + Pydantic | İş kuralları, doğrulama, yetkilendirme ve API |
| Veritabanı | PostgreSQL | Kullanıcı, oyun, kütüphane ve incelemeleri saklamak |
| Veritabanı erişimi | SQLAlchemy + Alembic | Veriye erişmek ve tablo değişikliklerini sürümlemek |
| Yerel çalışma | Docker Compose | Önce PostgreSQL'i, ardından uygulamayı tekrarlanabilir şekilde çalıştırmak |

Bu, ayrı bir FastAPI sunucusu ve öğrenerek ilerleme hedefimize uygun bir öneri. React genel olarak bir framework ile başlamayı öneriyor; [Vite ile başlangıç](https://react.dev/learn/build-a-react-app-from-scratch) da resmî rehberde açıklanıyor. Arama motorlarından erişim ve sunucuda HTML üretimi öncelik hâline gelirse frontend seçimini ilk kurulumdan önce yeniden değerlendiririz. FastAPI, [doğrulama ve API belgelemesini](https://fastapi.tiangolo.com/features/) destekliyor; [ORM seçimini](https://fastapi.tiangolo.com/tutorial/sql-databases/) zorunlu tutmuyor. Tablo değişikliklerini [Alembic migration'larıyla](https://alembic.sqlalchemy.org/en/latest/tutorial.html) yöneteceğiz.

## İlk sürümün kapsamı

- Konuk: keşfet, arama, filtreler, oyun detayları, incelemeler ve izin verilen oyuncu profilleri.
- Üye: e-posta veya Google ile giriş, kütüphane, puan/inceleme, profil, hesap ayarları ve oyuncu karakteri.
- Yönetici: oyun ekleme, düzenleme, kapak seçimi ve arşivleme.
- Masaüstü, tablet ve mobil; yükleniyor, boş, hata ve erişim durumları.

Başlangıçta Figma'daki örnek oyunları geliştirme verisi olarak kullanırız. Gerçek oyun verileri yönetici panelinden girilir. Dış oyun API'si ve üretken yapay zekâ sonraki geliştirmeler için seçenek olarak kalır.

## Temel ürün kuralları

1. Konuk için kullanıcı kaydı açılmaz. Kişisel işlemler hem arayüzde hem API'de oturum gerektirir.
2. Bir kullanıcı bir oyunu kütüphanesine bir kez ekleyebilir. Durumlar: Oynamak istiyorum, Oynuyorum, Bitirdim, Ara verdim, Bıraktım.
3. Bir kullanıcı bir oyuna bir puan kaydı verir; sonradan düzenleyebilir. Puan 1–5, inceleme metni isteğe bağlıdır. Metinsiz puan, inceleme sayısına eklenmez.
4. Kütüphaneden çıkarma puanı/incelemeyi silmez. Yönetici arşivlemesi oyunu keşfetten kaldırır, kullanıcı geçmişini korur.
5. Taslak profil ve filtre seçimleri kaydedilmiş durumdan ayrılır. Vazgeçme kalıcı veriyi değiştirmez.
6. Gizli profil, başka kullanıcıya kütüphane ve tercih verisi döndürmez. Menü kilidi tek başına yetki kontrolü sayılmaz.
7. Google hesabının yerel şifresi yoksa mevcut şifre isteyen form gösterilmez. E-posta, oturum ve sağlayıcı işlemleri sunucuda yönetilir.
8. Oyuncu karakteri en az 3 farklı oyun puanlanınca oluşur. İlk algoritma tür, tema ve puanlardan açıklanabilir kurallar üretir: “Hikâye odaklı oyunlara yüksek puan veriyorsun” gibi. İstatistikler ve özetler gerçek kayıtlardan hesaplanır.

## Verinin ana yapısı

| Kayıt | Saklanan bilgi ve temel kural |
|---|---|
| users | E-posta, doğrulama, rol; varsa hashlenmiş yerel şifre |
| profiles | Kullanıcı adı, görünen ad, biyografi, avatar, görünürlük |
| auth_identities | Google gibi sağlayıcı ve benzersiz sağlayıcı kimliği |
| sessions / one_time_tokens | Oturumlar, süreli şifre yenileme ve doğrulama işlemleri |
| games | Başlık, benzersiz adres, açıklama, kapak, arşiv durumu |
| genres / platforms / tags | Tür, platform ve oyun temaları; oyunlarla ilişki tabloları |
| user_library | Kullanıcı–oyun ilişkisi ve durum; çift benzersiz |
| reviews | Kullanıcı–oyun çifti, puan, isteğe bağlı metin, spoiler işareti |

İlişkiler foreign key, kullanıcı–oyun tekrarları unique, puan aralığı check kısıtlarıyla korunur. Bu kısıtlar PostgreSQL'in [standart veri bütünlüğü araçlarıdır](https://www.postgresql.org/docs/current/ddl-constraints.html). Kullanıcı kimliği istemcinin gönderdiği serbest bir alandan alınmaz; sunucu oturumdan belirler.

Oturum tasarımı için öneri: sunucuda iptal edilebilir oturum kaydı, HTTPS üzerinde HttpOnly/Secure çerez ve CSRF koruması. Çıkış sunucudaki oturumu iptal eder. Bunlar [OWASP oturum yönetimi önerileri](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) doğrultusunda uygulanıp test edilir.

## Adım adım geliştirme

| Adım | Çalışma | Tamamlanma ölçütü |
|---|---|---|
| 1 | Klasör yapısı, frontend kurulumu, tasarım değişkenleri, konuk keşfet ve oyun detayı | Tarayıcıda açılır; kart doğru oyunu açar; mobil/klavye kullanımı çalışır |
| 2 | FastAPI, PostgreSQL, ilk migration ve oyun API'si | Arayüz örnek dosya yerine API'den veri alır; arama, sıralama ve hata durumları çalışır |
| 3 | Kayıt, oturum, Google, doğrulama ve şifre yenileme | Giriş/çıkış ve süreli bağlantılar gerçek servislerle çalışır; korunan API anonim isteği reddeder |
| 4 | Kütüphane, puan/inceleme ve profil | Yenilemeden sonra veri korunur; tekrar kayıt ve başka kullanıcının verisini değiştirme engellenir |
| 5 | Oyuncu profilleri ve yönetici işlemleri | Gizli veri dışarı verilmez; yönetici dışındaki hesap oyun yönetemez |
| 6 | Oyuncu karakteri ve haftanın keşfi | 0–2 puanda başlangıç durumu; 3+ puanda veriye dayalı açıklama; değişen puan sonucu günceller |
| 7 | Birlikte test ve yayın hazırlığı | Giriş, konuk, CRUD, gizlilik, hata ve responsive senaryoları geçer; yedekleme/geri yükleme doğrulanır |

Her adım çalışır bir gösterimle kapanacak. İlk çalışmada yalnızca 1. adıma odaklanacağız.

## Önerilen proje düzeni

```text
GameVault/
  frontend/   React, ekranlar, bileşenler, API istemcisi
  backend/    FastAPI, modeller, şemalar, servisler, migration'lar
  docs/       API ve veri modeli kararları
```

## Şu anki hazırlık

Bilgisayarda Node 24.11.1, npm 11.9.0, Python 3.11.9, Docker CLI 29.7.2 ve Git 2.53.0 bulundu. Docker motoru ve PostgreSQL bağlantısı kurulum adımında kontrol edilecek. Paket sürümleri o adımda uyumlu kararlı sürümler olarak kilitlenecek.

Uygulama kodu ve servis kurulumu bu planlama çalışmasının kapsamında başlatılmadı.
