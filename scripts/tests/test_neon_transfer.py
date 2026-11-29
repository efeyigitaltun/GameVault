from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import migrate_to_neon as transfer


@pytest.mark.parametrize('state', [
    {'tables': {'users': {'rows': 0}}, 'sequences': {}},
    {'tables': {}, 'sequences': {'users_id_seq': [1, False]}},
])
def test_existing_empty_objects_are_not_treated_as_fresh_target(state):
    with pytest.raises(transfer.TargetNotEmptyError):
        transfer.require_empty(state)


def test_existing_target_blocks_apply_before_any_dump_or_restore(monkeypatch, tmp_path):
    directory = tmp_path / 'work/backups'
    directory.mkdir(parents=True)
    archive = directory / 'source.dump'
    archive.write_bytes(b'not read because the target already exists')
    (tmp_path / '.env.hosting').write_text('DATABASE_URL=postgresql://user:synthetic-password@ep-test.neon.tech/db?sslmode=require\n')
    monkeypatch.setattr(transfer, 'ROOT', tmp_path)
    monkeypatch.setattr(transfer, 'inventory', lambda *args, **kwargs: {'tables': {'users': {'rows': 2}}, 'sequences': {}})
    def forbidden(*args, **kwargs):
        pytest.fail('No dump, restore or local database mutation is allowed for an existing target.')
    monkeypatch.setattr(transfer, 'pg', forbidden)
    monkeypatch.setattr(transfer.subprocess, 'run', forbidden)
    with pytest.raises(transfer.TargetNotEmptyError):
        transfer.run_transfer(archive, apply=True)
    assert list(directory.iterdir()) == [archive]


def test_restore_list_omits_schema_creation_but_preserves_objects_and_sequences():
    listing = b'''5; 2615 2200 SCHEMA - public owner
500; 0 0 COMMENT - SCHEMA public owner
501; 0 0 ACL - SCHEMA public owner
1; 1259 100 TABLE public users owner
2; 0 100 TABLE DATA public users owner
3; 0 0 SEQUENCE SET public users_id_seq owner
'''
    actual = transfer.filtered_toc(listing)
    assert b'SCHEMA - public' not in actual and b'COMMENT - SCHEMA' not in actual and b'ACL - SCHEMA' not in actual
    assert b'TABLE public users' in actual and b'TABLE DATA public users' in actual and b'SEQUENCE SET public users_id_seq' in actual
