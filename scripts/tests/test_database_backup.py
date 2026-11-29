import importlib.util
from pathlib import Path

import pytest

spec = importlib.util.spec_from_file_location('database_backup', Path(__file__).resolve().parents[1] / 'database_backup.py')
db = importlib.util.module_from_spec(spec)
spec.loader.exec_module(db)


def test_failed_creation_never_drops_database(monkeypatch, tmp_path):
    calls = []
    def failed(base, script, *args, **kwargs):
        calls.append(script)
        raise RuntimeError('creation failed')
    monkeypatch.setattr(db, 'pg', failed)
    with pytest.raises(RuntimeError, match='creation failed'):
        db.restore_check(['compose'], tmp_path / 'backup.dump')
    assert len(calls) == 1 and 'createdb' in calls[0]


@pytest.mark.parametrize('fail_restore', [True, False])
def test_restore_only_changes_its_new_database(monkeypatch, tmp_path, fail_restore):
    archive = tmp_path / 'backup.dump'
    archive.write_bytes(b'archive')
    calls = []
    def probe(base, script, *args, **kwargs):
        calls.append((script, args))
        if 'pg_restore' in script and fail_restore:
            raise RuntimeError('restore failed')
        return b'0010_game_covers\n'
    monkeypatch.setattr(db, 'pg', probe)
    if fail_restore:
        with pytest.raises(RuntimeError, match='restore failed'):
            db.restore_check(['compose'], archive)
    else:
        db.restore_check(['compose'], archive)
    targets = {args[0] for _, args in calls}
    assert len(targets) == 1
    assert next(iter(targets)).startswith('restore_check_')
    assert 'DROP SCHEMA public' in calls[1][0] and 'CASCADE' not in calls[1][0]
    assert 'dropdb' in calls[-1][0]


def test_failed_dump_removes_partial_file(monkeypatch, tmp_path):
    def failed(*args, **kwargs):
        kwargs['stdout'].write(b'partial archive')
        raise RuntimeError('dump failed')
    monkeypatch.setattr(db, 'pg', failed)
    with pytest.raises(RuntimeError, match='dump failed'):
        db.backup('compose.yaml', '.env', directory=tmp_path)
    assert list(tmp_path.iterdir()) == []


def test_rejects_invalid_project():
    with pytest.raises(ValueError):
        db.compose_command('compose.yaml', '.env', project='other project; command')
