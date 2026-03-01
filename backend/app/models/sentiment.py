from sqlalchemy import Column, String, Integer, Numeric, Text, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB, ARRAY
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
from ..database import Base


class RedditPost(Base):
    __tablename__ = "reddit_posts"

    id              = Column(Integer, primary_key=True, autoincrement=True)
    reddit_id       = Column(String, nullable=False, unique=True)
    subreddit       = Column(String, nullable=False, default="albiononline")
    title           = Column(Text, nullable=False)
    body            = Column(Text)
    score           = Column(Integer, nullable=False, default=0)
    num_comments    = Column(Integer, nullable=False, default=0)
    created_utc     = Column(TIMESTAMP(timezone=True), nullable=False)
    fetched_at      = Column(TIMESTAMP(timezone=True), server_default=func.now())
    sentiment_score = Column(Numeric(5, 4))
    gank_mentions   = Column(Integer, nullable=False, default=0)
    zone_mentions   = Column(ARRAY(String))
    item_mentions   = Column(ARRAY(String))
    raw_data        = Column(JSONB)


class SentimentAggregate(Base):
    __tablename__ = "sentiment_aggregates"

    id             = Column(Integer, primary_key=True, autoincrement=True)
    zone_name      = Column(String)
    item_albion_id = Column(String)
    hour_bucket    = Column(TIMESTAMP(timezone=True), nullable=False)
    avg_sentiment  = Column(Numeric(5, 4), nullable=False, default=0)
    post_count     = Column(Integer, nullable=False, default=0)
    gank_score     = Column(Numeric(5, 4), nullable=False, default=0)
