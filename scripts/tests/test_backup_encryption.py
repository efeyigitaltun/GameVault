from pathlib import Path
import sys
from types import SimpleNamespace

import pytest
from pyrage import x25519

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backup_encryption import prepare_keys, encrypt_archive, decrypt_archive, sha256_file
from automatic_backup import cleanup_files
import automatic_backup


def test_real_age_roundtrip_keeps_bytes_and_private_key_out_of_output(tmp_path):
    private, public = prepare_keys(tmp_path / 'recovery')
    source = tmp_path / 'database.dump'
    source.write_bytes(b'PGDMP' + bytes(range(256)) * 400)
    encrypted, manifest = encrypt_archive(source, tmp_path / 'encrypted', public.read_text())
    assert source.read_bytes() not in encrypted.read_bytes()
    assert private.read_bytes().strip() not in encrypted.read_bytes()
    assert set(file.suffix for file in encrypted.parent.iterdir()) == {'.age', '.json'}
    restored = decrypt_archive(encrypted, tmp_path / 'restored.dump', private)
    assert sha256_file(source) == sha256_file(restored)
    assert 'DATABASE_URL' not in manifest.read_text()


def test_key_preparation_is_idempotent_and_never_silently_rotates(tmp_path):
    private, public = prepare_keys(tmp_path)
    original = private.read_bytes()
    prepare_keys(tmp_path)
    assert private.read_bytes() == original
    private.unlink()
    with pytest.raises(ValueError):
        prepare_keys(tmp_path)
    assert not private.exists() and public.exists()


def test_wrong_key_and_damaged_ciphertext_leave_no_plaintext(tmp_path):
    private, public = prepare_keys(tmp_path / 'recovery')
    other, _ = prepare_keys(tmp_path / 'other')
    source = tmp_path / 'database.dump'
    source.write_bytes(b'synthetic sensitive content')
    encrypted, _ = encrypt_archive(source, tmp_path / 'encrypted', public.read_text())
    destination = tmp_path / 'restored.dump'
    with pytest.raises(Exception):
        decrypt_archive(encrypted, destination, other)
    assert not destination.exists() and not list(tmp_path.glob('decrypt-*.partial'))
    value = bytearray(encrypted.read_bytes())
    value[-1] ^= 1
    encrypted.write_bytes(value)
    with pytest.raises(Exception):
        decrypt_archive(encrypted, destination, private)
    assert not destination.exists() and not list(tmp_path.glob('decrypt-*.partial'))


def test_existing_recovery_file_is_never_overwritten(tmp_path):
    private, public = prepare_keys(tmp_path / 'recovery')
    source = tmp_path / 'database.dump'
    source.write_bytes(b'archive')
    encrypted, _ = encrypt_archive(source, tmp_path / 'encrypted', public.read_text())
    destination = tmp_path / 'restored.dump'
    destination.write_bytes(b'keep existing')
    with pytest.raises(FileExistsError):
        decrypt_archive(encrypted, destination, private)
    assert destination.read_bytes() == b'keep existing'


def test_cleanup_refuses_an_unrelated_directory(tmp_path):
    file = tmp_path / 'important.txt'
    file.write_text('keep')
    with pytest.raises(ValueError):
        cleanup_files(tmp_path)
    assert file.exists()


@pytest.mark.parametrize('size_limit, succeeds', [(1024 * 1024, True), (1, False)])
def test_job_removes_its_plaintext_and_bounds_uploaded_storage(tmp_path, monkeypatch, size_limit, succeeds):
    job_root = tmp_path / 'jobs'
    output = tmp_path / 'encrypted'
    output.mkdir()
    existing = output / 'previous.dump.age'
    existing.write_bytes(b'keep previous run')
    _, public = prepare_keys(tmp_path / 'recovery')
    monkeypatch.setattr(automatic_backup, 'JOB_ROOT', job_root)
    monkeypatch.setattr(automatic_backup, 'MAX_ENCRYPTED_BYTES', size_limit)
    calls = []

    def command(args, **kwargs):
        calls.append(args)
        return SimpleNamespace(returncode=0)

    def backup(**kwargs):
        kwargs['directory'].mkdir()
        archive = kwargs['directory'] / 'synthetic.portable.dump'
        archive.write_bytes(b'PGDMP synthetic archive')
        assert kwargs['verify_restore'] is True
        return archive, 'synthetic'

    monkeypatch.setattr(automatic_backup.subprocess, 'run', command)
    monkeypatch.setattr(automatic_backup, 'backup_neon', backup)
    arguments = ('postgresql://reader:synthetic@ep-example.neon.tech/db', public.read_text())
    if succeeds:
        encrypted, manifest = automatic_backup.run_job(*arguments, output_directory=output)
        assert encrypted.exists() and manifest.exists()
    else:
        with pytest.raises(ValueError, match='storage guard'):
            automatic_backup.run_job(*arguments, output_directory=output)
        assert list(output.iterdir()) == [existing]
    assert not list(job_root.iterdir())
    assert existing.read_bytes() == b'keep previous run'
    assert calls[-1][-3:] == ['down', '--volumes', '--remove-orphans']
