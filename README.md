# GameVault

Oyun keşfi, kişisel kütüphane, incelemeler ve oyun tercihlerine göre oyuncu karakteri.

Aşama: ilk çalışan arayüz hazır. Konuk kullanıcı Keşfet'te arama/filtreleme yapıp oyun detaylarını açabilir. Şimdilik Figma'daki dört kurgusal örnek oyun kullanılıyor.

Arayüz: React + TypeScript + Vite, React Router ve CSS Modules. Sonraki aşama: FastAPI ve PostgreSQL.

- [Teknik plan](outputs/GameVault_Teknik_Plan.md)
- [Son tasarım kontrolü](outputs/GameVault_Gelistirmeye_Gecis_Kontrolu.md)
- [Figma tasarımı](https://www.figma.com/design/3NbQHueYtY5I2RdJyWUxVl)
- [İlk arayüz adımı ve dosya düzeni](docs/Frontend_Ilk_Adim.md)

## Bilgisayarında çalıştır

Node.js 24 ile doğrulandı. Proje klasöründe:

```powershell
cd frontend
npm ci
npm run dev
```

Terminalin gösterdiği yerel bağlantıyı aç; varsayılan adres `http://localhost:5173`.

## Kontroller

`frontend` klasöründe:

```powershell
npm run build
npx playwright install chromium
npm run test:e2e
```

Tarayıcı testleri 320, 390, 768 ve 1440 px genişliklerde katalog, oyun detayları, filtreler, konuk uyarıları ve klavye kullanımını denetler.

Giriş, Google bağlantısı, kişisel veri kaydı ve yönetici paneli henüz kodlanmadı. Bu bölümlerin Figma tasarımları hazır; sunucu ve yetkilendirme sonraki adımlarda eklenecek. Yayın yapılmadı.

Her geliştirme adımını ayrı bir Git kaydıyla takip edeceğiz. Yerel çalışma dosyaları, bağımlılıklar ve gizli ortam değişkenleri `.gitignore` ile kapsam dışında tutulur. Ortam ayarları eklendiğinde gerçek değerler yerine `.env.example` dosyaları paylaşılır.
