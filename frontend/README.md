# GameVault arayüzü

React + TypeScript + Vite. Bu klasörde `npm ci` ve ardından `npm run dev` çalıştır.

Konuk Keşfet ve oyun detayı, `/api` isteklerini FastAPI'ye iletir. Geliştirme sunucusu API'yi `127.0.0.1:8765` adresinden bekler. Önce proje kökündeki sunucu kurulumunu tamamla.

- `npm run build`: TypeScript kontrolü ve üretim derlemesi.
- `npx playwright install chromium`: ilk seferde test tarayıcısı kurulumu.
- `npm run test:e2e`: masaüstü/tablet/mobil kullanıcı akışları.

Tarayıcı testleri PostgreSQL'in çalışmasını ve migration/örnek veri kurulumunun tamamlanmasını gerektirir; API'yi otomatik başlatır.

[Proje başlangıcı](../README.md) · [Sunucu kurulumu](../docs/Backend_Ilk_Adim.md) · [İlk arayüz adımı](../docs/Frontend_Ilk_Adim.md)
