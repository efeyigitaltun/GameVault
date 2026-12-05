# Otomatik şifreli Neon yedeği

## 5 Aralık 2026 son kontrol

Son beş zamanlanmış çalışma (Türkiye saatiyle 30 Kasım, 1 Aralık ve 3–5 Aralık) **success / completed** olarak GitHub API'sinden doğrulandı. En son [47495167721 numaralı çalışma](https://github.com/efeyigitaltun/GameVault/actions/runs/47495167721), 5 Aralık Türkiye saatiyle 10:39'da başladı ve 10:40'ta tamamlandı. Yedek alma, ayrı veritabanına geri açma kontrolü, şifreleme ve yalnız şifreli dosyaları yükleme adımları başarılı.

`encrypted-neon-47495167721-1` arşivi gerçekten oluşmuş; boyutu 1.826.435 bayt ve süresi dolmamış. Saklama bitişi 4 Ocak 2027. Bu son arşiv ayrıca indirilip yerel anahtarla yeniden açılmadı; yerel anahtarla indirme/kurtarma denemesi aşağıdaki ilk arşivde yapılmıştı. Zamanlama hedef saati ile gerçek başlama saati aynı olmayabilir; son başarılı yedek zamanı esas alınır.

## İlk kurulum kaydı — 29 Kasım 2026

29 Kasım 2026. GitHub Actions görevi etkin; kullanıcı iki repository secret ekledi ve ilk bulut işini başlattı. **İlk GitHub çalışması ve indirilen yedeğin yerel kurtarma kontrolü başarılı.** Gerçek Neon yedeği, ayrı PostgreSQL'de geri açma, şifreleme ve artifact yükleme adımları geçti. Kullanıcının indirdiği ZIP'in bütünlüğü, yalnız şifreli dosyalar içermesi, gerçek yerel anahtarla açılması ve ayrı yerel test veritabanına geri yüklenmesi ayrıca doğrulandı. İlk zamanlanmış gece çalışması henüz gözlenmedi; ilk başarılı iş elle başlatıldı.

## Çalışma düzeni

- Görev: `.github/workflows/neon-backup.yml`, **Encrypted Neon backup**.
- Hedef saat: her gün Türkiye saatiyle **03:17**. Ayrıca Actions sayfasından elle başlatılabilir. Bilgisayarın açık olması gerekmez.
- Kaynak: canlı Neon'un `public` şeması. Ayrı `gamevault_backup_reader` hesabı sadece okur; uygulama hesabının parolası GitHub'a verilmez. Gelecekte uygulama sahibinin oluşturduğu public tablolar için de SELECT izni ayarlandı. Başka sahip/şema veya RLS eklenirse izin ve yedek kapsamı yeniden değerlendirilir.
- Her çalışmada ayrı geçici PostgreSQL açılır; taşınabilir arşiv oluşturulur ve yeni veritabanında geri açılıp migration kaydı denetlenir. Canlı veya mevcut yerel veritabanının üzerine geri yüklenmez.
- Arşiv standart **age/X25519** ile şifrelenir. İş tamamlanınca yalnız `.dump.age` ve şifreli dosyanın boyut/SHA-256 bilgisini içeren `.age.json` GitHub artifact'ine yüklenir. Açık arşiv, geçici bağlantı dosyaları ve o işe ait Docker birimleri temizlenir; hata/temizlik sorunu varsa yükleme adımı çalışmaz.
- Saklama süresi **30 gün**. Her şifreli arşiv için **10 MiB** sınırı var; aşılırsa yükleme yapılmadan iş başarısız olur. Mevcut doğrulanan örnek 209606 bayt. Elle tekrarlanan işler de yer kaplar.
- İş yalnız bu deponun `main` dalında, zamanlama veya elle başlatma ile çalışır. PR/push üzerinden tetiklenmez. Kullanılan Actions sürümleri commit'e, Python bağımlılıkları sürüm ve dosya hash'lerine sabitlendi.

GitHub zamanlaması yoğunlukta gecikebilir veya atlanabilir; herkese açık depoda 60 gün etkinlik olmazsa zamanlama kapatılabilir. Actions sonuçları düzenli kontrol edilmeli. Bu günlük düzen, son başarılı yedekten sonraki değişiklikleri korumaz. [GitHub zamanlama kuralları](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## Bir defalık etkinleştirme

1. [Depo Actions secrets sayfasını](https://github.com/efeyigitaltun/GameVault/settings/secrets/actions) aç. **New repository secret** ile aşağıdaki iki kaydı ekle. Secret alanına dosyanın içindeki tek satırı yapıştır; dosya adını veya `AD=...` biçimini yazma.

| Name | Bu bilgisayardaki değer dosyası |
| --- | --- |
| `NEON_BACKUP_DATABASE_URL` | `work/backup-setup/NEON_BACKUP_DATABASE_URL.txt` |
| `BACKUP_AGE_RECIPIENT` | `work/backup-setup/BACKUP_AGE_RECIPIENT.txt` |

İlki özel salt okunur bağlantıdır. İkincisi yalnız **şifreleme için açık alıcı anahtarıdır**; kurulum kolaylığı için aynı Secrets ekranında tutulur. **Açma anahtarı `.key` dosyası bu alanların hiçbirine eklenmez.** [GitHub secret ekleme adımları](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).

2. Kurtarma anahtarının ikinci kopyasını parola yöneticisindeki güvenli notta sakla. Kullanıcı ikinci kopyayı kaydettiğini bildirdi; içeriği veya saklandığı yer asistana aktarılmadı.
3. **Actions → Encrypted Neon backup → Run workflow → main** ile ilk işi başlat.
4. İlk GitHub işi yeşil bitti; yükleme adımı geçti. Kullanıcı artifact ZIP'ini indirdi; dosya listesi, bütünlük, gerçek yerel anahtarla açma ve ayrı test veritabanına geri yükleme kontrolü tamamlandı. Sonraki zamanlanmış işlerin sonucunu Actions sayfasından düzenli kontrol et.

### İlk başarılı GitHub işi

- [Çalışma 46287805650](https://github.com/efeyigitaltun/GameVault/actions/runs/46287805650), `workflow_dispatch`, kaynak commit `2359824`.
- 29 Kasım 2026, Türkiye saatiyle 20:07'de başladı; artifact 20:08'de oluşturuldu. İş ve tüm adımları `success` olarak salt okunur GitHub API'sinden doğrulandı.
- Artifact: `encrypted-neon-46287805650-1`, ID `15320667541`, ZIP boyutu 210195 bayt, sona erme 29 Aralık 2026 20:08 Türkiye saati.
- GitHub artifact SHA-256: `cc306c1d882be51bfc9fe46cee02c238aa94bd333e2c77e8162853f4c75073b0`.
- Kimliksiz API ile indirme 401 döndü. Kullanıcı mevcut GitHub oturumundan ZIP'i indirdi; API anahtarı veya tarayıcı oturum çerezi çıkarılmadı.
- İndirilen ZIP'in SHA-256 değeri GitHub artifact kaydıyla aynı. İçinde yalnız bir `.portable.dump.age` ve eşleşen `.age.json` vardı. Şifreli dosyanın boyutu ve SHA-256 değeri manifest ile eşleşti. Gerçek yerel kurtarma anahtarıyla açıldı; yeni rastgele adlı yerel PostgreSQL veritabanına geri yükleme ve Alembic migration kaydı kontrolü geçti. Her kaynak satır ayrıca karşılaştırılmadı.
- Kontrol kendi açık arşivini, çıkarılan geçici dosyaları ve yeni test veritabanını kaldırdı. İndirilen şifreli ZIP korunuyor; canlı Neon'a ve mevcut GameVault veritabanına yazılmadı. Kurtarma anahtarının kullanıcı tarafından saklanan ikinci kopyası asistana verilmedi; test yerel asıl anahtarla yapıldı.
- İşte `upload-artifact` action'ının sabitlenen sürümünün eski Node hedefi hakkında uyarı görüldü; GitHub bu action'ı Node 24 ile çalıştırdı ve yükleme başarılı oldu. Sabit action sürümü sonraki bağımlılık bakımında güncellenmeli.

## Kurtarma anahtarı

Bu bilgisayarda OneDrive ve proje dışında:

```text
C:\Users\efeyi\AppData\Local\GameVault\BackupRecovery\gamevault-backup-identity.key
```

Dosyanın içeriği parola yöneticisinde **GameVault — Yedek kurtarma anahtarı** adlı güvenli nota, değiştirilmeden saklanmalı. Bunu kullanıcı yapar; sohbet, GitHub Secrets veya depoya aktarılmaz. Anahtar ve ikinci kopya kaybolursa eski şifreli yedekler açılamaz. Eşleşen açık alıcı anahtarı aynı klasördeki `gamevault-backup-recipient.txt` dosyasında bulunur. Araç mevcut anahtarı yeniden kullanır; anahtar kaybında sessizce yeni anahtar üretmez.

## Bir yedeği açma

GitHub iş sayfasındaki artifact ZIP'ini özel yerel klasöre indir ve çıkar. `.age.json` içindeki SHA-256 değerini indirilen şifreli dosyayla karşılaştır. Proje klasöründe, mevcut anahtarı kullanarak:

```powershell
backend/.venv/Scripts/python.exe -X utf8 scripts/backup_encryption.py decrypt "work/kurtarma/indirilen.dump.age" "work/kurtarma/acilan.dump"
```

Bağımlılık yeni ortamda eksikse `scripts/requirements-encryption.lock` dosyasını `pip install --require-hashes --only-binary=:all: -r ...` ile kur. Başka bilgisayarda anahtarı güvenli yerel dosyaya kaydedip `--identity "ANAHTAR_DOSYASI"` kullan. Komuta anahtarın içeriğini yazma. Var olan hedef dosyasının üzerine yazılmaz. Çıkan `.dump` özel veridir; araç bunu canlı veritabanına kendiliğinden yüklemez. Önce yeni test hedefinde açılması kontrol edilir; canlı kurtarma ayrıca planlanır.

## Doğrulananlar ve sınırlar

- `scripts/tests`: **24 test geçti**; gerçek şifreleme/açma, yanlış anahtar ve bozulmuş veri, hedefin üzerine yazmama, anahtarı koruma, geçici dosya temizliği ve boyut sınırı kapsanıyor.
- Sabit bağımlılıklar Windows ve gerçek Linux/Python 3.11 konteynerinde kuruldu; Linux'ta örnek şifreleme/açma geçti.
- Canlı Neon'dan özel salt okunur hesapla alınan gerçek yedek, taşınabilir geri açma kontrolünden geçti ve şifrelendi. Şifreli örnek gerçek yerel anahtarla açıldı, ayrı yerel PostgreSQL'de geri yüklendi. Her kaynak satır ayrıca karşılaştırılmadı.
- Yerel test işi kendi geçici konteynerini, birimini ve açık arşivlerini kaldırdı. Mevcut GameVault hizmetlerine dokunulmadı. Eski elle alınan `work/backups` arşivleri özel ve şifresiz kalır.
- Depo herkese açık olduğundan artifact'in gizli olduğu varsayılmaz; gizlilik dosya şifrelemesi ve açma anahtarının ayrı saklanmasıyla sağlanır. GitHub hesabı/depo erişiminin kaybına karşı önemli yedekler ayrıca indirilebilir.
- Veritabanı arşivi uygulamanın `.env` dosyaları ve sağlayıcı anahtarlarını kapsamaz. Bunların kurtarılması ayrı tutulur. Yedek okuma rolü veya anahtar çifti değişirse GitHub ayarları da güncellenir; eski yedekler için eski açma anahtarı korunur.

Standart public GitHub çalıştırıcısı ücretsizdir; artifact alanı sınırlıdır ve GitHub Packages ile paylaşılır (Free için 500 MB, Pro için 1 GB). Güncel örnek küçüktür; 10 MiB sınırı hesabın diğer depolarının kullanımını denetlemez. Ücretli paket veya ödeme yöntemi eklenmedi; sınırsız ücretsiz depolama varsayılmaz. [GitHub kullanım ve alan sınırları](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

Kod: `scripts/automatic_backup.py`, `scripts/backup_encryption.py`, `scripts/setup_backup_automation.py`. Şifreleme biçimi: [age](https://github.com/FiloSottile/age), Python bağlayıcısı: [pyrage](https://github.com/woodruffw/pyrage).
