from sqlalchemy import case, func, select

from app.auth_models import Profile
from app.avatar_options import avatar_info
from app.game_covers import artwork_for
from app.game_statistics import game_statistics
from app.models import Game
from app.personal_models import Review, ReviewLike, ReviewReply

rating_totals = (
    select(
        Review.game_id.label('game_id'),
        func.avg(Review.rating).label('average'),
        func.count().label('ratings'),
        func.sum(case((Review.text != '', 1), else_=0)).label('reviews'),
    )
    .group_by(Review.game_id)
    .subquery()
)


def rating_stats(db, game_ids):
    if not game_ids:
        return {}
    rows = db.execute(select(rating_totals).where(rating_totals.c.game_id.in_(game_ids))).all()
    return {row.game_id: (float(row.average), row.ratings, int(row.reviews)) for row in rows}


def game_data(game: Game, db, *, detailed=False, metrics=None) -> dict:
    if metrics is None:
        metrics = rating_stats(db, [game.id]).get(game.id, (0, 0, 0))
    average, rating_count, review_count = metrics
    result = {
        'slug': game.slug,
        'title': game.title,
        'genre': game.genres[0].name if game.genres else '',
        'theme': game.theme,
        'platforms': [item.name for item in game.platforms],
        'artwork': artwork_for(game),
        'rating': round(average, 1) if rating_count else game.rating,
        'rating_count': rating_count,
        'is_demo_rating': rating_count == 0 and game.is_demo,
        'is_archived': game.is_archived,
        'supports_completion': game.supports_completion,
    }
    if not detailed:
        return result

    reviews = _recent_reviews(db, game.id)
    result.update(
        description=game.description,
        about=game.about,
        languages=game.languages,
        mode=game.mode,
        tags=[tag.name for tag in game.tags],
        feature_text=game.feature_text,
        preview_reviews=game.review_previews,
        review_count=review_count,
        reviews=reviews,
        statistics=game_statistics(db, game),
        story_time={'hours': game.main_story_hours, 'source': game.story_time_source}
        if game.supports_completion and game.main_story_hours is not None and game.story_time_source
        else None,
    )
    return result


def _recent_reviews(db, game_id):
    query = (
        select(
            Review,
            Profile,
            select(func.count(ReviewReply.id))
            .where(ReviewReply.review_id == Review.id)
            .correlate(Review)
            .scalar_subquery()
            .label('reply_count'),
            select(func.count(ReviewLike.user_id))
            .where(ReviewLike.review_id == Review.id)
            .correlate(Review)
            .scalar_subquery()
            .label('like_count'),
        )
        .join(Profile, Profile.user_id == Review.user_id)
        .where(Review.game_id == game_id, Review.text != '')
        .order_by(Review.updated_at.desc(), Review.id.desc())
        .limit(50)
    )
    return [
        {
            'id': review.id,
            'author': profile.username,
            'author_display_name': profile.display_name,
            'author_avatar': avatar_info(profile, profile.username) if profile.is_public else None,
            'like_count': like_count,
            'rating': review.rating,
            'text': review.text,
            'is_spoiler': review.is_spoiler,
            'updated_at': review.updated_at,
            'reply_count': reply_count,
        }
        for review, profile, reply_count, like_count in db.execute(query).all()
    ]
