"""Insert missing demo games; never overwrite existing catalog edits."""

import json
from importlib.resources import files

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_engine
from app.models import Game, Genre, Platform, Tag


def reference(session, model, name):
    item = session.scalar(select(model).where(model.name == name))
    if item is None:
        item = model(name=name)
        session.add(item)
        session.flush()
    return item


def seed_demo(session: Session) -> int:
    fixtures = json.loads(files('app').joinpath('fixtures/games.json').read_text(encoding='utf-8'))
    added = 0
    for item in fixtures:
        if session.scalar(select(Game.id).where(Game.slug == item['slug'])) is not None:
            continue
        cover = item['cover']
        eden = item['slug'] == 'echoes-of-eden'
        game = Game(
            slug=item['slug'],
            title=item['title'],
            theme=item['theme'],
            description=item['description'],
            about=item['about'],
            rating=item['rating'],
            popularity=item['popularity'],
            languages=['Türkçe', 'İngilizce'],
            mode='Tek oyunculu',
            supports_completion=item['slug'] != 'neon-rush',
            artwork={
                'card': cover,
                'card_mobile': cover.replace('-card.svg', '-mobile-card.svg'),
                'detail': '/assets/echoes-detail.svg' if eden else cover,
                'detail_mobile': '/assets/echoes-mobile-detail.svg' if eden else cover,
                'feature': '/assets/echoes-feature.svg' if eden else cover,
                'feature_mobile': '/assets/echoes-mobile-feature.svg' if eden else cover,
            },
            review_previews=item['reviews'],
            is_demo=True,
            is_featured=eden,
            feature_text='Unutulmuş bir dünyanın izini sür. Her seçimde kendi hikâyeni yaz.'
            if eden
            else None,
            genres=[reference(session, Genre, item['genre'])],
            platforms=[reference(session, Platform, name) for name in item['platforms']],
            tags=[reference(session, Tag, name) for name in item['tags']],
        )
        session.add(game)
        session.flush()
        added += 1
    return added


def main():
    with Session(get_engine()) as session, session.begin():
        added = seed_demo(session)
    print(f'Demo catalog ready: {added} new games.')


if __name__ == '__main__':
    main()
