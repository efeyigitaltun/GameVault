# Render'da kullanıcı adresi ve istek sınırları

29 Kasım 2026. Önceki tek servisli başlangıç, iletilen adres başlıklarını kapatıyordu. Bu güvenli bir varsayılandı fakat Render yük dengeleyicisinin adresi aynı kullanıcı adresi gibi sayılabiliyordu. Yeni düzen gerçek kullanıcı adresini Render'ın Cloudflare kenarından alır; hesap başına sınırlar değişmez.

## Güven sınırı

- Yalnızca `RENDER=true` olan barındırılmış sunucuda `RenderClientAddress` etkinleşir. Yerel geliştirme ve Caddy/Compose düzeni bu otomatik yolu kullanmaz.
- Bağlantının asıl soket adresi belirlenmiş özel/loopback ağlarından gelmeli; tek bir geçerli, genel `CF-Connecting-IP` değeri bulunmalıdır. Render, kamuya açık web trafiğinin Cloudflare'dan geçtiğini belgeler; Cloudflare bu başlığın kaynak istemci adresini taşıdığını belirtir.
- `X-Forwarded-For`, `X-Real-IP`, `Forwarded` ve istemcinin protokol başlıkları kullanıcı kimliği olarak alınmaz. Böylece başlarına sahte adres eklemek istek sınırını değiştirmez. Genel bir soket adresinden doğrudan gelen istekte CF başlığı da kabul edilmez.
- Eksik, özel ağ adresi içeren, bozuk veya yinelenen CF başlığında soket adresi korunur. Uygulama başlık hatası yüzünden durmaz; güvenli ortak sınır davranışına döner.
- IPv4, IPv6 ve IPv4'ün IPv6 gösterimi normalleştirilir. Render'da soket adresini önce başka bir proxy katmanı değiştirmesin diye Uvicorn'un genel forwarded-header işleme yolu bu modda kapalı kalır.
- Diğer barındırmalarda önceden var olan açık `HOSTED_TRUSTED_PROXIES` ayarı geçerlidir; joker `*` kabul edilmez. Render bu alanın otomatik çözümünü kullanmaz.

Bu güven modeli, doğrudan girişin Render'ın kenar sistemiyle sınırlandığı kamuya açık servis içindir. Başka bir sağlayıcı, özel ağdan doğrudan çağıran servis veya farklı CDN eklendiğinde soket/başlık güven sınırı yeniden değerlendirilir; yalnızca özel IP olması, genel bir dağıtımda otomatik güven nedeni değildir. Aynı internet çıkışını paylaşan gerçek kullanıcılar (ör. aynı ev veya okul ağı) IP sınırını paylaşmaya devam eder.

## Mevcut sınırlar

| İşlem | 15 dakikadaki sınır |
| --- | --- |
| E-posta/şifre girişi | IP başına 50, hesap başına 10 |
| Kayıt | IP başına 10 |
| Şifre yenileme bağlantısı isteme | IP başına 20, e-posta başına 3 |
| Şifre yenileme bağlantısını kullanma | IP başına 20 |
| Google başlangıcı | IP başına 20 |
| Google callback | IP başına 50 |

Sayaçlar PostgreSQL'de kalır; servis yeniden başlatılsa da korunur. Aşım 429 ve `Retry-After` döndürür. Eski sayaçlar mevcut temizlik düzeniyle kaldırılır. Bu değişiklik kullanıcı verilerini, parola politikasını veya kimlik doğrulamayı gevşetmez; sayaçları topluca sıfırlamaz.

## Kontrol ve yayın durumu

36 odaklı test ve ardından bütün sunucu paketi **216 testle** geçti. Kontroller ayrı istemcileri, sahte XFF/gerçek-IP başlıklarını, güvensiz doğrudan bağlantıyı, bozuk/özel/yinelenen başlıkları, IPv6 normalleştirmesini ve gerçek giriş rotasında hesap başına sınırın IP değişince korunmasını kapsar. Ayrı Docker denemesi Render ortamını taklit ederek bu middleware'in gerçekten bağlandığını, giriş/katalog/kalıcılık ve yedek geri açma akışlarının çalıştığını doğruladı. Geçici Docker kaynakları kaldırıldı.

Yeni sürüm canlıya geçtiğinde `/api/health` yanıtında yalnızca sabit kategori taşıyan `X-GameVault-Client-Source: render-cloudflare` başlığı görülecek. Bu başlık istemci IP'sini, soket adresini veya kullanıcıya özel tanımlayıcıyı göstermez. Eksik başlıkta yeni sürüm henüz çalışmıyor olabilir; `missing-edge-header` veya `socket` sonucunda ortam ayrıca incelenir. Yeni uygulama sürümü için canlı doğrulama henüz bu belgenin ilk yazıldığı anda yapılmadı.

Canlı sahte başlık kontrolü, gerçek hesabı hedeflemeden rastgele bir var olmayan e-posta ile az sayıda başarısız giriş kullanabilir. Yeni hesap açılmaz ve e-posta gönderilmez; yalnızca kısa ömürlü giriş deneme sayaçları değişir. IP veya sayaç anahtarları yazdırılmadan aynı gerçek bağlantıdan farklı sahte başlıkların aynı IP sayacına gittiği kontrol edilir. İki farklı gerçek internet ağıyla fiziksel deneme ayrıca yapılabilir; yerel otomatik testler iki ayrı istemci adresini taklit eder.

Kaynaklar: [Render'ın Cloudflare giriş katmanı](https://render.com/articles/how-render-handles-ddos-attacks), [Cloudflare CF-Connecting-IP tanımı](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip).
