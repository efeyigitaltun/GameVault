# Gemini ile oyuncu karakteri

3 Kasım 2026

## Anahtarını ekle

1. [Google AI Studio API anahtarları](https://aistudio.google.com/api-keys) sayfasına kendi Google hesabınla gir. **Create API key / API anahtarı oluştur** seçeneğiyle anahtar oluştur; istenirse bir proje seç veya oluştur. Hesabının kota ve ücretlendirme durumunu AI Studio'dan kontrol et.
2. Projenin kökündeki, Git tarafından yok sayılan `.env` dosyasında `GEMINI_API_KEY=` satırının sağına anahtarı yapıştır. Anahtarı sohbete veya frontend dosyalarına yazma. `GEMINI_MODEL=gemini-3.5-flash-lite` canlı denemede doğrulanan ilk model ayarıdır; hesabında erişilebilir başka bir structured-output modeliyle değiştirilebilir.
3. FastAPI sunucusunu yeniden başlat. Anahtar/model ayarları açılışta okunur. Arayüzü yeniden derlemek gerekmez.
4. En az 3 farklı oyuna puan ver. **Oyuncu Karakterim → Gönderilecek oyun verilerini gör** bölümünü incele ve **Gemini ile yorumla** düğmesine bas.

Yeni kurulumda önce normal backend kurulumunu tamamla, ardından `python scripts/prepare_gemini_env.py` çalıştır. Bu komut eksik Gemini ayarlarını ekler, mevcut değerleri korur ve hiçbir sırrı ekrana yazmaz. Şema güncellemesi: `backend/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head`.

## Gönderilen JSON

Tüm 1–5 yıldız puanları, ilgili oyunun adı/adresi, türleri, teması, etiketleri ve varsa kütüphane durumu gönderilir. Düşük puanlar da değerlendirmeye katılır. Örnek:

```json
{
  "rating_scale": { "minimum": 1, "maximum": 5 },
  "games": [{
    "slug": "echoes-of-eden",
    "title": "Echoes of Eden",
    "rating": 5,
    "library_status": "completed",
    "genres": ["Macera"],
    "theme": "Hikâye",
    "tags": ["Duygusal anlatı", "Keşif", "Seçim odaklı"]
  }]
}
```

Kullanıcı kimliği, adı, e-postası, şifresi, oturum bilgileri, inceleme metni ve oynama süresi gönderilmez. Arşivlenmiş veya kütüphaneden çıkarılmış oyunların silinmemiş puanları gönderilen geçmişe dâhildir. Oyunlar sessizce eksiltilmez: 200.000 UTF-8 bayt üzerindeki veri için hiç istek gönderilmez ve arayüz sınır uyarısı gösterir.

## Akış ve korumalar

- `GET /api/me/character/ai`: yalnızca oturum sahibinin gönderim önizlemesi, uygunluğu ve son yorumunu okur. Sayfa açılması Gemini isteği başlatmaz.
- `POST /api/me/character/ai`: oturum, Origin, CSRF ve önizleme özeti doğrulanır. İstemciden oyun listesi veya kullanıcı kimliği alınmaz; veri sunucuda hazırlanır.
- Son başarılı yorum `character_ai_results` tablosunda kullanıcı başına tek satırda saklanır. Model, istem sürümü ve oyun verilerinin özeti aynıysa kayıt tekrar kullanılır. Görünürlük yalnızca hesap sahibine özeldir.
- Her hesap için 15 dakikada en fazla 3 yeni üretim denemesi yapılır; kayıtlı güncel sonuçları okumak bu sınırı tüketmez. Aynı hesap için eşzamanlı üretimler PostgreSQL kilidiyle engellenir. Bu hesap sınırı genel proje kotası/bütçe sınırı değildir; yayın öncesinde sağlayıcı bütçesi ve toplam uygulama kotası ayrıca ele alınmalıdır.
- Puan, kütüphane durumu, oyun metadatası veya model/istem değişince önceki yorum “eski veri” olarak işaretlenir. Kullanıcı tekrar düğmeye basmadan Google'a yeni veri gönderilmez. Üretim sırasında puan değişirse gelen yorum da eski olarak işaretlenir.
- Modelden başlık, özet ve en fazla 4 gözlem içeren JSON istenir. Şema, uzunluklar ve dayanak oyun adresleri sunucuda doğrulanır. Dayanak başlık/puanlarını model uyduramaz; sunucu gönderilen veriyle doldurur. Bu doğrulama, metindeki tüm yorumların anlamsal doğruluğunu garanti etmez; arayüzde yapay zekâ etiketi ve kontrol hatırlatması bulunur.
- Yorumlar oyun zevkiyle sınırlıdır. Kişilik/ruh sağlığı çıkarımı, kesin kişilik tipi ve yüzdeler istenmez. İnceleme metinleri prompta alınmaz; oyun metadatası talimat olarak uygulanmaz. Harici araç veya arama açılmaz.
- Eksik anahtar, kota, gecikme, erişim sorunu, eksik/bozuk JSON ve bilinmeyen dayanak oyun durumları ayrı ele alınır. Son başarılı yorum korunur; sağlayıcının ham hata metni veya anahtar istemciye döndürülmez. Anahtar yalnızca sunucudaki HTTP başlığında kullanılır.
- Temel kural tabanlı özet ayrıca kullanılabilir; Gemini sonucu gibi etiketlenmez.

## Doğrulama durumu

3 Kasım 2026'da yerel anahtarla Gemini 3.5 Flash-Lite üzerinden üç örnek oyunun deneme puanlarına gerçek yanıt alındı; JSON şeması ve dayanak adresleri doğrulandı. Örnek sonuç hiçbir kullanıcı hesabına yazılmadı. Kullanıcının kendi sonucu için en az üç farklı oyunu puanlaması gerekir. Gemini 3.8 Flash bu denemede yoğunluk nedeniyle 503 döndürdü; Gemini 2.5 Flash ise yeni hesaplara kapalı olduğunu bildirdi. Kullanılabilir model ve kota hesaba/zamana göre değişebilir.

Sunucu testleri ayrıca sahte HTTP yanıtlarıyla hata davranışlarını denetler. Arayüz testleri gerçek anahtarı devre dışı bırakır ve Google'a veri göndermez. Canlı bağlantının başarılı olması, üretilen her yorumun doğru olduğu anlamına gelmez; örneklerde özellikle az sayıda oyundan yapılan genel çıkarımlar kullanıcı tarafından kontrol edilmelidir.

## Resmî kaynaklar

- [Gemini anahtar oluşturma ve saklama](https://ai.google.dev/gemini-api/docs/api-key)
- [Yapılandırılmış JSON çıktıları ve desteklenen modeller](https://ai.google.dev/gemini-api/docs/generate-content/structured-output)
- [generateContent REST referansı](https://ai.google.dev/api/generate-content)
