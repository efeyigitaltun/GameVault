from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Artwork(ApiModel):
    backdrop: str | None = None
    backdrop_mode: Literal['auto', 'upload', 'none'] = 'auto'
    card: str
    card_mobile: str
    detail: str
    detail_mobile: str
    feature: str
    feature_mobile: str


class ReviewPreview(ApiModel):
    author: str
    rating: float
    text: str


class GameSummary(ApiModel):
    slug: str
    title: str
    genre: str
    theme: str
    platforms: list[str]
    rating: float
    artwork: Artwork
    rating_count: int = 0
    is_demo_rating: bool = True
    is_archived: bool = False
    supports_completion: bool = False


class PublicAvatar(ApiModel):
    key: str
    url: str


class CommunityReview(ReviewPreview):
    author_display_name: str
    id: int
    is_spoiler: bool
    updated_at: datetime
    reply_count: int = 0
    like_count: int = 0
    author_avatar: PublicAvatar | None = None


class RatingBin(ApiModel):
    rating: float
    count: int


class GameStatistics(ApiModel):
    rating_distribution: list[RatingBin]
    library_count: int
    library_statuses: dict[str, int]
    public_list_count: int


class StoryTime(ApiModel):
    hours: float
    source: str


class GameDetail(GameSummary):
    story_time: StoryTime | None = None
    statistics: GameStatistics
    description: str
    about: str
    languages: list[str]
    mode: str
    tags: list[str]
    reviews: list[CommunityReview]
    preview_reviews: list[ReviewPreview]
    review_count: int
    feature_text: str | None


class GameList(ApiModel):
    items: list[GameSummary]
    total: int
    limit: int
    offset: int


class CatalogOptions(ApiModel):
    genres: list[str]
    platforms: list[str]
