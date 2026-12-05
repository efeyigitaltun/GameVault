"""Explicit local role management; never available as a web endpoint."""

import argparse

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth_models import Profile, User
from app.database import get_engine


def change_role(db, username, role, *, apply=False):
    user = db.scalar(select(User).join(Profile).where(Profile.username_key == username.lower()))
    if user is None or not user.is_active:
        raise ValueError('Etkin kullanıcı bulunamadı.')
    previous = user.role
    if apply:
        user.role = role
        db.commit()
    return user.profile.username, previous, role


def main():
    parser = argparse.ArgumentParser(description='Kullanıcı rolünü incele veya açıkça değiştir.')
    parser.add_argument('--username', required=True)
    parser.add_argument('--role', choices=('user', 'admin'), required=True)
    parser.add_argument(
        '--apply', action='store_true', help='Belirtilen değişikliği veritabanına kaydet.'
    )
    args = parser.parse_args()
    with Session(get_engine()) as db:
        try:
            username, previous, role = change_role(db, args.username, args.role, apply=args.apply)
        except ValueError as error:
            parser.exit(1, f'{error}\n')
    print(
        f'{username}: {previous} -> {role}. '
        + ('Kaydedildi.' if args.apply else 'Önizleme; değişiklik yapılmadı.')
    )


if __name__ == '__main__':
    main()
