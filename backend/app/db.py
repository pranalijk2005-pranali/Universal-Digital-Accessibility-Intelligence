import os
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

load_dotenv()

RAW_URL = os.getenv("DATABASE_URL")
if not RAW_URL:
    raise RuntimeError("DATABASE_URL is missing in backend/.env")

parts = urlsplit(RAW_URL)
scheme = "postgresql+asyncpg" if parts.scheme in ("postgres", "postgresql", "postgresql+asyncpg") else parts.scheme
filtered_query = [(k, v) for k, v in parse_qsl(parts.query) if k.lower() != "channel_binding"]
needs_ssl = any(k.lower() == "sslmode" and v.lower() == "require" for k, v in filtered_query)
clean_query_pairs = [(k, v) for k, v in filtered_query if k.lower() != "sslmode"]
clean_url = urlunsplit((scheme, parts.netloc, parts.path, urlencode(clean_query_pairs), parts.fragment))

connect_args = {"ssl": "require"} if needs_ssl else {}

engine = create_async_engine(
    clean_url,
    echo=False,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=300,
)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session


