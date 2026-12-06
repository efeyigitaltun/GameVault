"""Aggregate ratings and explicitly shared collections, never private library states."""

from sqlalchemy import func, select

from app.auth_models import Profile, User
from app.game_list_models import PlayerList, PlayerListGame
from app.personal_models import LibraryEntry, Review


def game_statistics(db, game):
    ratings = dict(
        db.execute(
            select(Review.rating, func.count())
            .where(Review.game_id == game.id)
            .group_by(Review.rating)
        ).all()
    )
    statuses = dict.fromkeys(('want_to_play', 'playing', 'completed', 'paused', 'dropped'), 0)
    public_lists = 0
    if not game.is_archived:
        counts = db.execute(
            select(LibraryEntry.status, func.count())
            .join(Profile, Profile.user_id == LibraryEntry.user_id)
            .join(User, User.id == LibraryEntry.user_id)
            .where(
                LibraryEntry.game_id == game.id,
                Profile.is_public.is_(True),
                Profile.library_is_public.is_(True),
                User.is_active.is_(True),
            )
            .group_by(LibraryEntry.status)
        ).all()
        statuses.update(dict(counts))
        public_lists = db.scalar(
            select(func.count())
            .select_from(PlayerListGame)
            .join(PlayerList, PlayerList.id == PlayerListGame.list_id)
            .join(User, User.id == PlayerList.user_id)
            .where(
                PlayerListGame.game_id == game.id,
                PlayerList.is_public.is_(True),
                User.is_active.is_(True),
            )
        )
    return {
        'rating_distribution': [
            {'rating': step / 2, 'count': ratings.get(step / 2, 0)} for step in range(1, 11)
        ],
        'library_count': sum(statuses.values()),
        'library_statuses': statuses,
        'public_list_count': public_lists,
    }
