# GameVault arayüzü

React + TypeScript + Vite. Bu klasörde `npm ci` ve ardından `npm run dev` çalıştır.

Konuk Keşfet ve oyun detayı, `/api` isteklerini FastAPI'ye iletir. Geliştirme sunucusu API'yi `127.0.0.1:8765` adresinden bekler. Önce proje kökündeki sunucu kurulumunu tamamla.

- `npm run build`: TypeScript kontrolü ve üretim derlemesi.
- `npx playwright install chromium`: ilk seferde test tarayıcısı kurulumu.
- `npm run test:e2e`: masaüstü/tablet/mobil kullanıcı akışları.

Tarayıcı testleri PostgreSQL'in çalışmasını gerektirir. Ayrı 8766/5174 portlarında, geçici test şemasında migration ve örnek veri kurup API'yi otomatik başlatır; gerçek hesaplara dokunmaz. [Hesap ve oturum](../docs/Hesap_ve_Oturum.md).

Üye kütüphanesi `/kutuphanem` adresindedir. Oyun detayında durum, puan ve inceleme kaydedilebilir; hesap istatistikleri profilde görünür. [Kütüphane ve incelemeler](../docs/Kutuphane_ve_Incelemeler.md).

[Proje başlangıcı](../README.md) · [Sunucu kurulumu](../docs/Backend_Ilk_Adim.md) · [İlk arayüz adımı](../docs/Frontend_Ilk_Adim.md)
