# Neon bağlantısı ve veri aktarımı

29 Kasım 2026. Kullanıcı Neon projesini oluşturdu, bağlantıyı Git dışında tutulan `.env.hosting` dosyasına kaydetti ve **“Mevcut oyunlar, hesaplar ve kayıtlar taşınsın”** seçeneğini seçti. Buna göre ilk aktarım tamamlandı. Web sitesi henüz Render'da yayımlanmadı.

## Doğrulanan durum

- Neon, PostgreSQL 18 kullanıyor. İlk kontrolde `public` şeması boştu.
- Bağlantı TLS üzerinden, sertifika zinciri ve sunucu adı doğrulamasıyla (`verify-full`) test edildi. Kontrol aracı Python'un mevcut `certifi` sertifika paketini kullanır; özel anahtar veya parola yazdırmaz.
- Güncel kaynak yedeği: özel `work/backups/gamevault-20261129T105757Z-3020df87.dump`. Kaynak, yeni geçici yerel veritabanında geri açılarak kontrol edildi.
- Yerel prova ardından Neon'a tek işlemde geri yükleme yapıldı. Hedefte tablo veya sayaç varsa araç aktarımı başlatmaz. Neon üzerinde `DROP`, `--clean` veya mevcut veriyi temizleme işlemi yapılmadı.
- Aktarım sonrası **19 tablonun tamamı** satır sayısı ve SHA-256 içerik özetiyle, bütün kayıt numarası sayaçları da değerleriyle karşılaştırıldı. Kullanıcı fotoğrafları, oyun kapakları, rol/gizlilik ayarları, parola özetleri ve Google hesap bağlantıları dahildir. Kaynak migration kaydı da aynı içerikle taşındı (`0010_game_covers`).

| Kayıt | Aktarılan sayı |
| --- | ---: |
| Kullanıcı hesabı | 2 |
| Oyun | 5 |
| İnceleme / puan | 6 |
| Yapay zekâ raporu | 1 |
| Kütüphane kaydı | 0 |

Kütüphane kaydı sayısı kaynak yedekte de sıfırdı; kayıp değildir. İlişki tabloları, profiller ve diğer kalıcı tablolar da karşılaştırıldı.

`auth_sessions`, `auth_throttles`, `password_reset_tokens`, `email_verification_tokens` ve `google_login_states` tablolarının yapıları taşındı, eski satırları taşınmadı. Bu nedenle eski oturum/şifre yenileme/doğrulama/Google giriş denemeleri yeni yayında geçerli değildir; kullanıcılar yeniden giriş yapar. Hesapların doğrulanmış e-posta bilgisi korunur. Yerel kaynak üzerinde satır silinmedi.

Son hazırlık arşivi ve doğrulama kaydı özel klasördedir: `neon-prepared-4d42033830e3481ba51f5baf9da73593.dump` ve aynı isimli `.manifest.json`. Manifest, içerik özetlerini ve aktarımın tamamlanma durumunu tutar; ham tablo satırları içermez. Buna rağmen arşiv/manifest paylaşılmaz ve Git'e eklenmez. Hazırlık için kullanılan geçici yerel veritabanları ve konteynerdeki geçici sertifika/liste dosyaları kaldırıldı.

## Kontrol araçları

Salt okunur bağlantı kontrolü:

```powershell
backend/.venv/Scripts/python.exe -X utf8 scripts/check_hosted_database.py
```

Bu komut `.env.hosting` dosyasını okur, sertifika doğrulamasını açar ve sadece salt okunur sorgular çalıştırır. Kaydedilmiş bağlantı metnini değiştirmez. Aktarım sonrası 19 tablo ve migration tablosu olduğu doğrulandı.

`scripts/migrate_to_neon.py` yalnızca **boş bir yeni hedefe ilk aktarım** içindir. `--apply` olmadan uzak yazma yapmaz; gerçek uygulamadan önce yerel prova ve içerik karşılaştırması yapar. Şu an dolu olan Neon projesinde tekrar çalıştırılmaz; mevcut tablo veya tek başına sayaç bile varsa güvenli biçimde durur. Hatalı geri yükleme tek işlemde iptal edilir. İşlem tamamlandıktan sonraki karşılaştırma başarısız olursa yeniden denemek yerine manifest ve hedef incelenir. Araç için mevcut hedefi silmek çözüm değildir.

Yedekleme/aktarım korumaları için `scripts/tests` altındaki **9 test** geçti. Gerçek yerel prova ve Neon sonrası tam içerik/sayaç karşılaştırması ayrıca geçti.

## Şimdi ne yapılacak?

Yerel uygulama hâlâ eski `.env` ve bilgisayardaki veritabanını kullanır. Neon bağımsız kopyadır; bu andan sonra yerelde yapılan değişiklikler otomatik taşınmaz. Canlı kullanıma geçmeden önce son değişikliklerin olup olmadığı yeniden değerlendirilecek; dolu hedefe otomatik tekrar import yapılmayacak.

Aktarımdan sonra Render kurulumu tamamlandı; site `https://gamevault-ef.onrender.com` adresinde açıldı. HTTPS ve oturumsuz tarayıcı akışları kontrol edildi; kullanıcı Google ile girişi, Resend e-postasıyla şifre yenilemeyi ve yeni şifreyle normal girişi doğruladı. Güncel kapsam ve kalan işler [canlı yayın kaydında](Canli_Yayin.md). Güvenilir proxy/gerçek istemci IP kontrolü ve düzenli bağımsız Neon yedekleme ayrı işler olarak duruyor.

TLS bağlantı dayanağı: [PostgreSQL bağlantı ayarları](https://www.postgresql.org/docs/18/libpq-connect.html), [Neon güvenli bağlantı rehberi](https://neon.com/docs/connect/connect-securely).
