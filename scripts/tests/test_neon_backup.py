from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from neon_backup import connection_environment, portable_schema


def test_backup_uses_verified_tls_and_readonly_remote_session():
    environment = connection_environment('postgresql://user:synthetic%40password@ep-example.neon.tech/db?sslmode=require&channel_binding=require', '/tmp/ca.crt')
    assert environment['PGSSLMODE'] == 'verify-full'
    assert environment['PGSSLROOTCERT'] == '/tmp/ca.crt'
    assert environment['PGCHANNELBINDING'] == 'require'
    assert environment['PGOPTIONS'] == '-c default_transaction_read_only=on'
    assert environment['PGPASSWORD'] == 'synthetic@password'


@pytest.mark.parametrize('url', ['postgresql://u:p@localhost/db', 'postgresql://u:p@ep-example-pooler.neon.tech/db',
    'postgresql://u:p@ep-example.neon.tech/db?host=other.example', 'sqlite:///anything', 'postgresql://u@ep-example.neon.tech/db'])
def test_backup_rejects_non_neon_pooled_or_overridden_connections(url):
    with pytest.raises(ValueError):
        connection_environment(url, '/tmp/ca.crt')


def test_portable_schema_removes_only_exact_neon_column_metadata():
    schema = '''CREATE TABLE public.users (id integer, avatar bytea);
ALTER TABLE ONLY public.users ALTER COLUMN id SET (pg_attver=12345);
ALTER TABLE ONLY public."users" ALTER COLUMN "avatar" SET (pg_attver=54321);
ALTER TABLE ONLY public.users ALTER COLUMN id SET STATISTICS 100;
'''
    cleaned = portable_schema(schema)
    assert 'pg_attver' not in cleaned
    assert 'avatar bytea' in cleaned and 'SET STATISTICS 100' in cleaned
    assert cleaned.startswith('CREATE TABLE public.users')


def test_unexpected_neon_metadata_is_not_blindly_rewritten():
    with pytest.raises(ValueError):
        portable_schema('ALTER TABLE public.users ALTER COLUMN id SET (pg_attver=1, other_setting=2);\n')
