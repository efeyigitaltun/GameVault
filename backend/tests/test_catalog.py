from alembic import command
import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Game
from app.seed import seed_demo


def test_health_and_detail(catalog):
    client, _, _ = catalog
    assert client.get("/api/health").json() == {"status": "ok", "database": "postgresql"}
    for slug, title in (
        ("echoes-of-eden", "Echoes of Eden"), ("neon-rush", "Neon Rush"),
        ("ashen-crown", "Ashen Crown"), ("last-signal", "Last Signal"),
    ):
        response = client.get(f"/api/games/{slug}")
        assert response.status_code == 200
        assert response.json()["title"] == title
        assert response.json()["reviews"] == []
        assert len(response.json()["previewReviews"]) == 2
        assert response.json()["artwork"]["cardMobile"].endswith("-mobile-card.svg")
    assert client.get("/api/games/no-such-game").status_code == 404


def test_search_and_combined_filters(catalog):
    client, _, _ = catalog
    for query in ("SIGNAL", "SİGNAL", "signal"):
        result = client.get("/api/games", params={"q": query}).json()
        assert [game["slug"] for game in result["items"]] == ["last-signal"]
    result = client.get("/api/games", params={"genre": "Bilim kurgu", "platform": "Konsol"}).json()
    assert result["items"] == [] and result["total"] == 0
    result = client.get("/api/games", params={"genre": "RPG", "platform": "PC"}).json()
    assert [game["slug"] for game in result["items"]] == ["ashen-crown"]
    for literal in ("%", "_", "' OR 1=1 --"):
        assert client.get("/api/games", params={"q": literal}).json()["total"] == 0


def test_sort_pagination_and_validation(catalog):
    client, _, _ = catalog
    result = client.get("/api/games", params={"sort": "rating"}).json()
    assert [game["slug"] for game in result["items"]] == ["echoes-of-eden", "ashen-crown", "neon-rush", "last-signal"]
    result = client.get("/api/games", params={"sort": "name", "limit": 2, "offset": 1}).json()
    assert [game["slug"] for game in result["items"]] == ["echoes-of-eden", "last-signal"]
    assert result["total"] == 4
    for params in ({"limit": 0}, {"limit": 101}, {"offset": -1}, {"sort": "invalid"}, {"q": "a" * 101}):
        assert client.get("/api/games", params=params).status_code == 422


def test_archived_games_hidden_in_all_public_catalog_views(catalog):
    client, engine, _ = catalog
    assert client.get("/api/games/featured").json()["slug"] == "echoes-of-eden"
    with Session(engine) as session, session.begin():
        game = session.scalar(select(Game).where(Game.slug == "echoes-of-eden"))
        game.is_archived = True
    assert client.get("/api/games/echoes-of-eden").status_code == 404
    assert client.get("/api/games/featured").json() is None
    assert client.get("/api/games").json()["total"] == 3
    assert "Macera" not in client.get("/api/catalog/options").json()["genres"]
    with Session(engine) as session:
        assert session.scalar(select(func.count()).select_from(Game)) == 4


def test_seed_is_repeatable_and_preserves_edits(catalog):
    _, engine, _ = catalog
    with Session(engine) as session, session.begin():
        game = session.scalar(select(Game).where(Game.slug == "neon-rush"))
        game.title = "Updated title"
        game.is_archived = True
    with Session(engine) as session, session.begin():
        assert seed_demo(session) == 0
        game = session.scalar(select(Game).where(Game.slug == "neon-rush"))
        assert game.title == "Updated title" and game.is_archived
        assert game.search_title == "updated title"


def test_database_constraints(catalog):
    _, engine, _ = catalog
    with Session(engine) as session:
        game = session.scalar(select(Game).where(Game.slug == "echoes-of-eden"))
        game.rating = 6
        with pytest.raises(IntegrityError):
            session.commit()
        session.rollback()
        game = session.scalar(select(Game).where(Game.slug == "neon-rush"))
        game.slug = "echoes-of-eden"
        with pytest.raises(IntegrityError):
            session.commit()
        session.rollback()


def test_migration_round_trip(catalog):
    client, engine, config = catalog
    # Downgrade only inside this test's disposable schema.
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.downgrade(config, "base")
        command.upgrade(config, "head")
    with Session(engine) as session, session.begin():
        assert seed_demo(session) == 4
    assert client.get("/api/games").json()["total"] == 4


def test_database_errors_do_not_expose_connection_information(catalog):
    client, _, _ = catalog

    def unavailable():
        raise OperationalError("private connection information", {}, Exception("not for the response"))
        yield  # Make it a dependency generator.

    client.app.dependency_overrides[get_session] = unavailable
    response = client.get("/api/games")
    assert response.status_code == 503
    assert "private" not in response.text
    assert response.headers["retry-after"] == "5"


def test_public_api_has_no_anonymous_write_endpoint(catalog):
    client, _, _ = catalog
    for method in ("post", "put", "patch", "delete"):
        assert getattr(client, method)("/api/games/neon-rush").status_code == 405
