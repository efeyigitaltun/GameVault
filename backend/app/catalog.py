from sqlalchemy import case, func, select
from app.models import Game
from app.auth_models import Profile
from app.personal_models import Review
from app.game_covers import artwork_for


rating_totals = select(
    Review.game_id.label("game_id"), func.avg(Review.rating).label("average"),
    func.count().label("ratings"), func.sum(case((Review.text != "", 1), else_=0)).label("reviews"),
).group_by(Review.game_id).subquery()


def rating_stats(db, game_ids):
    if not game_ids:
        return {}
    rows = db.execute(select(rating_totals).where(rating_totals.c.game_id.in_(game_ids))).all()
    return {row.game_id: (float(row.average), row.ratings, int(row.reviews)) for row in rows}


def game_data(game: Game, db, *, detailed=False, metrics=None) -> dict:
    average, count, review_count = metrics if metrics is not None else rating_stats(db, [game.id]).get(game.id, (0, 0, 0))
    result = {
        "slug": game.slug, "title": game.title, "genre": game.genres[0].name if game.genres else "",
        "theme": game.theme, "platforms": [item.name for item in game.platforms], "artwork": artwork_for(game),
        "rating": round(average, 1) if count else game.rating, "rating_count": count,
        "is_demo_rating": count == 0 and game.is_demo, "is_archived": game.is_archived,
    }
    if detailed:
        rows = db.execute(select(Review, Profile.username).join(Profile, Profile.user_id == Review.user_id)
                          .where(Review.game_id == game.id, Review.text != "")
                          .order_by(Review.updated_at.desc(), Review.id.desc()).limit(50)).all()
        result.update(
            description=game.description, about=game.about, languages=game.languages, mode=game.mode,
            tags=[tag.name for tag in game.tags], feature_text=game.feature_text,
            preview_reviews=game.review_previews, review_count=review_count,
            reviews=[{"id": row.id, "author": username, "rating": row.rating, "text": row.text,
                      "is_spoiler": row.is_spoiler, "updated_at": row.updated_at} for row, username in rows],
        )
    return result
