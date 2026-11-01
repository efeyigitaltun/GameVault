# GameVault API

FastAPI + SQLAlchemy + Alembic + PostgreSQL.

Kurulum ve günlük çalıştırma: [sunucu notları](../docs/Backend_Ilk_Adim.md).

- `app/main.py`: herkese açık, yalnızca okuma yapan katalog API'si.
- `app/models.py`: oyun, tür, platform ve etiket ilişkileri.
- `migrations/`: sürümlü PostgreSQL tablo değişiklikleri.
- `app/seed.py`: mevcut kayıtları değiştirmeden eksik örnek oyunları ekler.
- `requirements.lock`: doğrulanmış Python bağımlılık sürümleri.
- `tests/`: gerçek PostgreSQL üzerinde izole test şemaları.

Otomatik tablo oluşturma veya uygulama açılışında veri sıfırlama yoktur. Migration ve seed komutları açıkça çalıştırılır. Kayıt/giriş ve oturum uçları `app/auth.py` içindedir; yönetici yazma uçları sonraki aşamadadır. [Hesap ve oturum notları](../docs/Hesap_ve_Oturum.md).
