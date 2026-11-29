# Canlı Neon veritabanını yedekleme

29 Kasım 2026. Canlı veritabanından özel bir yerel yedek alındı; standart PostgreSQL 18 üzerinde yeni geçici veritabanında geri açılması ve migration kaydının okunması doğrulandı. Bu sayfadaki araç **elle çalışır**. Ayrıca [günlük şifreli GitHub yedeği](Otomatik_Sifreli_Yedekleme.md) etkinleştirildi; ilk bulut işi ve indirilen GitHub artifact'inin gerçek yerel anahtarla açılıp ayrı PostgreSQL'e geri yüklenmesi başarılı oldu.

## Kullanım

Docker Desktop ve projenin yerel `db` hizmeti açıkken proje klasöründen:

```powershell
backend/.venv/Scripts/python.exe -X utf8 scripts/neon_backup.py --verify-restore
```

Bağlantı `.env.hosting` dosyasından okunur. Doğrudan Neon bağlantısı gerekir; pooled bağlantı ve hedefi değiştiren ek bağlantı parametreleri reddedilir. TLS sertifikası/alan adı ve channel binding doğrulanır. Parola veya bağlantı adresi komut satırına yazılmaz; ham sağlayıcı hataları gösterilmez.

Neon'daki oturum salt okunurdur. `pg_dump` uygulamanın `public` şemasını alır; Neon'a DDL veya veri değişikliği gönderilmez. PostgreSQL araçları çalışan yerel `db` konteynerinden kullanıldığı için bilgisayara ayrıca PostgreSQL komut araçları kurulmaz.

## Dosyalar ve taşınabilirlik

İki özel dosya `work/backups` altında kalır:

- `neon-...dump`: Kaynaktan alınan ham Neon arşivi.
- `neon-...portable.dump`: Standart PostgreSQL'de geri açılabilen arşiv.

Gerçek Neon şema çıktısında, sütunlara eklenen `pg_attver` iç metadatası vardı. Standart PostgreSQL bunu tanımadığı için doğrudan geri yükleme başarısız oldu. Araç, ham arşivi koruyup **yalnızca yeni oluşturduğu yerel kopyada** bu metadatayı çıkarır:

1. Önce veri içermeyen `pre-data` şeması alınır. Yalnızca tam olarak `ALTER TABLE ONLY public.… ALTER COLUMN … SET (pg_attver=SAYI);` biçimindeki ifadeler çıkarılır. Beklenmeyen biçim varsa işlem durur.
2. Kalan şema, aynı arşivin değiştirilmemiş veri bölümü ve sonra kısıt/indeks bölümü yerel kopyaya geri açılır. Veri satırlarına metin değiştirme işlemi uygulanmaz; kısıtlar geri yüklenirken doğrulanır.
3. Bu standart yerel kopyadan taşınabilir arşiv alınır. `--verify-restore` varsa taşınabilir arşiv başka yeni bir yerel veritabanında da geri açılıp migration kaydı kontrol edilir.
4. Yalnızca aracın kendi oluşturduğu rastgele adlı yerel veritabanları ve geçici sertifika dosyası kaldırılır. Asıl yerel GameVault veritabanına ve canlı Neon kayıtlarına yazılmaz.

Bu çözüm kaynakta gözlenen metadata uyumsuzluğunu giderir; farklı bir Neon özelliğinin gelecekte uyumsuz olması durumunda araç hatayı gizleyip başarılı saymaz. İlk doğrudan denemelerde alınan ham arşivler de özel klasörde korunur.

## İlk doğrulanan yedek

- Taşınabilir arşiv: `work/backups/neon-20261129T120855Z-a38c5607.portable.dump`
- Boyut: 209232 bayt.
- SHA-256: `ef170c8d10b3beacb8716517c798f81cc9e5e8e25c37bc44b7beaf8b7ad01df7`
- Yeni geçici yerel veritabanında geri açma ve migration kontrolü geçti. Her canlı satırla ayrıca içerik karşılaştırması yapılmadı; bu, ilk Neon aktarımındaki ayrı tam karşılaştırmayla karıştırılmamalı.
- Yedek/aktarım araçları için `scripts/tests` altındaki 17 test geçti. Son değişikliklerin uygulama sunucusu koduna etkisi yoktur.

Yedekler hesaplar, parola özetleri, fotoğraflar, incelemeler ve oturum verileri içerebilir. Git'e veya sohbete eklenmez. Dosyalar özel klasörde tutulur; bu adım yedekleri ayrıca şifrelemez. `.env` dosyaları ve hizmet anahtarları veritabanı arşivinin parçası değildir; onların korunması ayrı konudur.

## Sonraki aşama

GitHub Actions ile günlük 03:17 Türkiye saati, 30 günlük saklama ve age şifrelemesi etkinleştirildi. Ayrı salt okunur Neon hesabı oluşturuldu. Kullanıcı anahtar kopyasını sakladı ve GitHub Secrets ayarlarını ekledi. İlk GitHub işi başarılı oldu; kullanıcının indirdiği şifreli ZIP'in bütünlüğü, yerel anahtarla açılması ve ayrı yerel PostgreSQL'e geri yüklenmesi doğrulandı. İlk gece zamanlaması henüz gözlenmedi; sonraki işler düzenli izlenmeli. [Kurulum ve kurtarma notları](Otomatik_Sifreli_Yedekleme.md). Yerel araç bir felaket anında mevcut veritabanının üzerine otomatik geri yükleme yapmaz; kurtarma yeni bir hedefte denenip ayrıca kararlaştırılır.
