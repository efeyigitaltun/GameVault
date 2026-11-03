# GameVault API

FastAPI + SQLAlchemy + Alembic + PostgreSQL.

Kurulum ve günlük çalıştırma: [sunucu notları](../docs/Backend_Ilk_Adim.md).

- `app/main.py`: herkese açık, yalnızca okuma yapan katalog API'si.
- `app/models.py`: oyun, tür, platform ve etiket ilişkileri.
- `app/personal.py`: oturum sahibinin kütüphane, puan, inceleme ve istatistik uçları.
- `app/personal_models.py`: kullanıcı–oyun başına tek kütüphane ve tek puan/inceleme kaydı.
- `app/catalog.py`: gerçek puan ortalaması ve herkese açık inceleme gösterimi.
- `app/character.py`: oturum sahibinin puanlarından açıklanabilir oyun tercihi özeti; [kurallar](../docs/Oyuncu_Karakteri.md).
- `app/character_ai.py`: Gemini'ye tüm puanları JSON gönderme, yanıt doğrulama, özel kayıt ve kota kontrolü; [kurulum](../docs/Gemini_Kurulumu.md).
- `app/players.py`: profil/kütüphane gizlilik ayarları ve kontrollü paylaşım uçları; [kurallar](../docs/Gizlilik_ve_Paylasilan_Profil.md).
- `app/admin.py`: sunucuda rol kontrolüyle oyun ekleme, düzenleme, haftanın keşfi ve arşivleme; [yönetici notları](../docs/Yonetici_Paneli.md).
- `app/admin_account.py`: yerel komutla açık yönetici ataması/geri alma; varsayılan olarak yalnızca önizleme.
- `migrations/`: sürümlü PostgreSQL tablo değişiklikleri.
- `app/seed.py`: mevcut kayıtları değiştirmeden eksik örnek oyunları ekler.
- `requirements.lock`: doğrulanmış Python bağımlılık sürümleri.
- `tests/`: gerçek PostgreSQL üzerinde izole test şemaları.

Otomatik tablo oluşturma veya uygulama açılışında veri sıfırlama yoktur. Migration ve seed komutları açıkça çalıştırılır. Kayıt/giriş ve oturum uçları `app/auth.py`, yönetici yazma uçları `app/admin.py` içindedir. [Hesap ve oturum notları](../docs/Hesap_ve_Oturum.md).

`0003_library_reviews` migration'ı kişisel kayıt tablolarını ekler. Tüm kişisel değiştirme isteklerinde hesap oturumu, izinli Origin ve CSRF başlığı zorunludur. [Kütüphane ve inceleme notları](../docs/Kutuphane_ve_Incelemeler.md).
