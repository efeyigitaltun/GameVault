from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Artwork(ApiModel):
    card: str
    card_mobile: str
    detail: str
    detail_mobile: str
    feature: str
    feature_mobile: str


class ReviewPreview(ApiModel):
    author: str
    rating: int
    text: str


class GameSummary(ApiModel):
    slug: str
    title: str
    genre: str
    theme: str
    platforms: list[str]
    rating: float
    artwork: Artwork


class GameDetail(GameSummary):
    description: str
    about: str
    languages: list[str]
    mode: str
    tags: list[str]
    reviews: list[ReviewPreview]
    feature_text: str | None


class GameList(ApiModel):
    items: list[GameSummary]
    total: int
    limit: int
    offset: int


class CatalogOptions(ApiModel):
    genres: list[str]
    platforms: list[str]
