"""Explainable gaming preferences; only explicit ratings and catalog metadata are used."""
from dataclasses import dataclass
from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.models import Game
from app.personal import Database, Owner, no_cache
from app.personal_models import Review
from app.schemas import ApiModel
from app.search import search_key

MINIMUM_RATINGS = 3


@dataclass(frozen=True)
class PreferenceRule:
    key: str
    label: str
    description: str
    markers: tuple[str, ...]


RULES = (
    PreferenceRule('story', 'Hikâye ve seçimler', 'Hikâye anlatımı ve seçim odaklı deneyimler beğendiğin oyunlar arasında.',
                   ('Hikâye', 'Hikâye odaklı', 'Duygusal anlatı', 'Seçim odaklı')),
    PreferenceRule('exploration', 'Keşif', 'Keşfe yer veren oyunlara yüksek puan vermişsin.',
                   ('Keşif', 'Açık dünya')),
    PreferenceRule('competition', 'Rekabet', 'Rakiplerle yarışmaya odaklanan oyunlara yüksek puan vermişsin.',
                   ('Rekabet', 'Rekabetçi', 'PvP')),
    PreferenceRule('action', 'Aksiyon ve mücadele', 'Aksiyon ve mücadele içeren deneyimler beğendiğin oyunlar arasında.',
                   ('Aksiyon', 'Mücadele', 'Refleks')),
    PreferenceRule('progression', 'Karakter gelişimi', 'Karakterini geliştirebildiğin oyunlar yüksek puan verdiklerin arasında.',
                   ('Karakter gelişimi',)),
    PreferenceRule('mystery', 'Gizem ve bulmacalar', 'Gizem çözmeye ve bulmacalara yer veren oyunlara yüksek puan vermişsin.',
                   ('Gizem', 'Bulmaca')),
    PreferenceRule('strategy', 'Strateji', 'Planlama ve taktik üzerine kurulu oyunlara yüksek puan vermişsin.',
                   ('Strateji', 'Taktik', 'Taktiksel')),
    PreferenceRule('cooperation', 'Birlikte oynama', 'İş birliğine odaklanan oyunlar beğendiğin oyunlar arasında.',
                   ('İş birliği', 'Kooperatif', 'Co-op')),
)


@dataclass(frozen=True)
class RatedGame:
    slug: str
    title: str
    rating: int
    markers: tuple[str, ...]


class Evidence(ApiModel):
    slug: str
    title: str
    rating: int


class Preference(ApiModel):
    key: str
    label: str
    description: str
    strength: Literal['hint', 'trend']
    evidence: list[Evidence]


class CharacterResult(ApiModel):
    status: Literal['insufficient', 'ready']
    minimum_ratings: int
    rating_count: int
    liked_count: int
    unmapped_liked_count: int
    title: str
    summary: str
    preferences: list[Preference]


def build_character(games: list[RatedGame]) -> CharacterResult:
    # A game's multiple matching tags never count as multiple pieces of evidence.
    liked = [game for game in games if game.rating >= 4]
    base = dict(minimum_ratings=MINIMUM_RATINGS, rating_count=len(games), liked_count=len(liked), unmapped_liked_count=0)
    if len(games) < MINIMUM_RATINGS:
        return CharacterResult(**base, status='insufficient', title='OYUN ZEVKİNİ KEŞFET.',
                               summary='Başlamak için en az 3 farklı oyuna puan ver.', preferences=[])

    matches = []
    mapped = set()
    for rule in RULES:
        markers = {search_key(marker) for marker in rule.markers}
        evidence = [game for game in liked if markers.intersection(search_key(marker) for marker in game.markers)]
        if evidence:
            mapped.update(game.slug for game in evidence)
            evidence.sort(key=lambda game: (-game.rating, game.slug))
            matches.append((sum(game.rating - 3 for game in evidence), Preference(
                key=rule.key, label=rule.label, description=rule.description,
                strength='trend' if len(evidence) >= 2 else 'hint',
                evidence=[Evidence(slug=game.slug, title=game.title, rating=game.rating) for game in evidence],
            )))
    # Stable key ordering keeps equal-weight preferences from changing places.
    matches.sort(key=lambda item: (-item[0], -len(item[1].evidence), item[1].key))
    preferences = [preference for _, preference in matches]
    base['unmapped_liked_count'] = len(liked) - len(mapped)
    if not liked:
        title, summary = 'ZEVKİNİ TANIYORUZ.', 'Henüz 4–5 yıldız verdiğin bir oyun yok. Sevdiğin oyunlara puan verdikçe tercih ipuçların burada görünecek.'
    elif not preferences:
        title, summary = 'YENİ İPUÇLARI BEKLİYOR.', 'Beğendiğin oyunlar var; ancak mevcut oyun etiketleriyle bir tercih özeti çıkaramıyoruz.'
    else:
        title = 'OYUN ZEVKİNİN İZLERİ.'
        summary = '4–5 yıldız verdiğin oyunların ortak özellikleri burada. Tek oyuna dayanan yorumlar ilk ipucu olarak gösterilir.'
    return CharacterResult(**base, status='ready', title=title, summary=summary, preferences=preferences)


router = APIRouter(prefix='/api/me', tags=['Gaming preferences'], dependencies=[Depends(no_cache)])


@router.get('/character', response_model=CharacterResult)
def character(db: Database, owner: Owner):
    rows = db.execute(select(Game, Review.rating).join(Review, Review.game_id == Game.id)
                      .where(Review.user_id == owner.user_id).order_by(Game.slug)).all()
    return build_character([RatedGame(game.slug, game.title, rating,
        (game.theme, *(genre.name for genre in game.genres), *(tag.name for tag in game.tags)))
        for game, rating in rows])
