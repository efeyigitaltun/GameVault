"""Standard age (X25519) file encryption. Recovery identity stays local."""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import tempfile

import pyrage
from pyrage import x25519

ROOT = Path(__file__).resolve().parents[1]
KEY_DIRECTORY = (
    Path(os.environ.get('LOCALAPPDATA', str(Path.home() / 'AppData/Local')))
    / 'GameVault/BackupRecovery'
    if os.name == 'nt'
    else Path.home() / '.local/share/gamevault/backup-recovery'
)
PRIVATE_KEY = KEY_DIRECTORY / 'gamevault-backup-identity.key'
PUBLIC_KEY = KEY_DIRECTORY / 'gamevault-backup-recipient.txt'


def private_write(path, value):
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, 'w', encoding='utf-8', newline='\n') as output:
        output.write(value)


def prepare_keys(directory=None):
    directory = Path(directory) if directory else KEY_DIRECTORY
    directory.mkdir(parents=True, exist_ok=True)
    private = directory / PRIVATE_KEY.name
    public = directory / PUBLIC_KEY.name
    if private.exists():
        identity = x25519.Identity.from_str(private.read_text(encoding='utf-8').strip())
    else:
        # A surviving public key without its identity might indicate key loss.
        # Never silently replace it and strand previously encrypted archives.
        if public.exists():
            raise ValueError(
                'Recovery identity is missing; do not generate a replacement over the existing recipient.'
            )
        identity = x25519.Identity.generate()
        private_write(private, str(identity) + '\n')
    recipient = str(identity.to_public())
    if public.exists():
        if public.read_text(encoding='utf-8').strip() != recipient:
            raise ValueError('Public recipient and recovery identity do not match.')
    else:
        private_write(public, recipient + '\n')
    return private, public


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def encrypt_archive(archive, directory, recipient_text):
    archive, directory = Path(archive), Path(directory)
    recipient = x25519.Recipient.from_str(recipient_text.strip())
    directory.mkdir(parents=True, exist_ok=True)
    destination = directory / (archive.name + '.age')
    manifest = directory / (destination.name + '.json')
    if destination.exists() or manifest.exists():
        raise FileExistsError('An encrypted archive already exists at this destination.')
    descriptor, filename = tempfile.mkstemp(prefix='encrypt-', suffix='.partial', dir=directory)
    pending = Path(filename)
    os.close(descriptor)
    try:
        with archive.open('rb') as source, pending.open('wb') as output:
            pyrage.encrypt_io(source, output, [recipient])
        with pending.open('rb') as source:
            if source.read(22) != b'age-encryption.org/v1\n':
                raise ValueError('Unexpected age output format.')
        os.replace(pending, destination)
        metadata = {
            'format': 'age-v1',
            'created_at': datetime.now(timezone.utc).isoformat(),
            'ciphertext': destination.name,
            'bytes': destination.stat().st_size,
            'sha256': sha256_file(destination),
        }
        private_write(manifest, json.dumps(metadata, indent=2) + '\n')
    finally:
        pending.unlink(missing_ok=True)
    return destination, manifest


def decrypt_archive(archive, destination, identity_file):
    archive, destination, identity_file = Path(archive), Path(destination), Path(identity_file)
    if destination.exists():
        raise FileExistsError('Refusing to overwrite the recovery destination.')
    identity = x25519.Identity.from_str(identity_file.read_text(encoding='utf-8').strip())
    destination.parent.mkdir(parents=True, exist_ok=True)
    descriptor, filename = tempfile.mkstemp(
        prefix='decrypt-', suffix='.partial', dir=destination.parent
    )
    pending = Path(filename)
    os.close(descriptor)
    try:
        with archive.open('rb') as source, pending.open('wb') as output:
            pyrage.decrypt_io(source, output, [identity])
        os.replace(pending, destination)
    finally:
        pending.unlink(missing_ok=True)
    return destination


def main():
    parser = argparse.ArgumentParser(
        description='Yedek şifrelemesi için yerel age anahtarını hazırla veya yedek çöz.'
    )
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('prepare')
    decrypt = commands.add_parser('decrypt')
    decrypt.add_argument('archive', type=Path)
    decrypt.add_argument('destination', type=Path)
    decrypt.add_argument('--identity', type=Path, default=PRIVATE_KEY)
    args = parser.parse_args()
    try:
        if args.command == 'prepare':
            prepare_keys()
            print('Yerel açma anahtarı ve açık alıcı anahtarı hazır. Gizli değerler yazdırılmadı.')
            print('Açma anahtarı klasörü:', KEY_DIRECTORY)
            print(
                'Açma anahtarı GameVault uygulama verisinde, proje/OneDrive dışında tutulur; GitHub’a yükleme.'
            )
        else:
            decrypt_archive(args.archive, args.destination, args.identity)
            print('Yedek yerel dosyaya çözüldü. Veritabanına geri yükleme yapılmadı.')
    except Exception as error:
        print(
            f'Şifreleme işlemi tamamlanamadı ({type(error).__name__}); anahtar ve veri ayrıntıları yazdırılmadı.'
        )
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
