"""Literature module."""

from .router import router
from .schemas import (
    LiteraturePaper,
    LiteratureSearchResponse,
    LiteratureSearchQuery,
    LiteratureDetailResponse,
    Author,
    Journal,
)
from .service import literature_service

__all__ = [
    "router",
    "LiteraturePaper",
    "LiteratureSearchResponse", 
    "LiteratureSearchQuery",
    "LiteratureDetailResponse",
    "Author",
    "Journal",
    "literature_service",
]
