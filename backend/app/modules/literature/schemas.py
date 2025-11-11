"""Literature module Pydantic schemas."""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, HttpUrl
from datetime import datetime


class Author(BaseModel):
    """Author information."""
    name: str = Field(..., description="Author name")
    orcid: Optional[str] = Field(None, description="ORCID identifier")


class Journal(BaseModel):
    """Journal information."""
    name: str = Field(..., description="Journal name")
    issn: Optional[str] = Field(None, description="ISSN identifier")


class LiteraturePaper(BaseModel):
    """Literature paper data model."""
    id: str = Field(..., description="OpenAlex paper ID")
    title: str = Field(..., description="Paper title")
    authors: List[Author] = Field(default_factory=list, description="List of authors")
    publication_year: int = Field(..., description="Publication year")
    journal: Optional[Journal] = Field(None, description="Journal information")
    abstract: Optional[str] = Field(None, description="Paper abstract")
    doi: Optional[str] = Field(None, description="DOI identifier")
    url: HttpUrl = Field(..., description="Paper URL")
    citation_count: int = Field(default=0, description="Number of citations")
    open_access: bool = Field(default=False, description="Is open access")
    topics: List[str] = Field(default_factory=list, description="Research topics")
    created_date: Optional[datetime] = Field(None, description="Creation date")
    updated_date: Optional[datetime] = Field(None, description="Last update date")
    
    class Config:
        """Pydantic configuration."""
        json_encoders = {
            datetime: lambda v: v.isoformat() if v else None
        }


class LiteratureSearchResponse(BaseModel):
    """Literature search response."""
    papers: List[LiteraturePaper] = Field(..., description="List of papers")
    total_count: int = Field(..., description="Total number of results")
    page: int = Field(..., description="Current page number")
    per_page: int = Field(..., description="Results per page")
    has_next: bool = Field(..., description="Has next page")
    has_prev: bool = Field(..., description="Has previous page")


class LiteratureSearchQuery(BaseModel):
    """Literature search query parameters."""
    q: str = Field(..., description="Search query", min_length=1, max_length=500)
    page: int = Field(1, ge=1, description="Page number")
    per_page: int = Field(10, ge=1, le=100, description="Results per page")
    sort: str = Field("publication_date", description="Sort by: relevance, publication_date, citation_count")
    order: str = Field("desc", description="Sort order: asc, desc")
    year_from: Optional[int] = Field(None, ge=1900, description="Start year")
    year_to: Optional[int] = Field(None, le=2030, description="End year")
    open_access: Optional[bool] = Field(None, description="Filter by open access")


class LiteratureDetailResponse(BaseModel):
    """Literature detail response."""
    paper: LiteraturePaper = Field(..., description="Paper details")
    related_papers: List[LiteraturePaper] = Field(default_factory=list, description="Related papers")
    citations: List[LiteraturePaper] = Field(default_factory=list, description="Citing papers")


class ErrorResponse(BaseModel):
    """Error response model."""
    error: str = Field(..., description="Error message")
    details: Optional[Dict[str, Any]] = Field(None, description="Error details")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Error timestamp")


class HealthResponse(BaseModel):
    """Health check response."""
    status: str = Field(..., description="Service status")
    version: str = Field(..., description="API version")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Current timestamp")


class NetworkNode(BaseModel):
    """Network visualization node."""
    id: str = Field(..., description="Node ID")
    label: str = Field(..., description="Node label")
    x: float = Field(..., description="X coordinate")
    y: float = Field(..., description="Y coordinate")
    cluster: int = Field(..., description="Cluster assignment")
    weights: Dict[str, float] = Field(..., description="Node weights")
    scores: Dict[str, float] = Field(..., description="Node scores")
    authors: Optional[str] = Field(None, description="Author names")


class NetworkLink(BaseModel):
    """Network visualization link."""
    source_id: str = Field(..., description="Source node ID")
    target_id: str = Field(..., description="Target node ID")
    strength: float = Field(..., description="Link strength")


class NetworkData(BaseModel):
    """Network visualization data."""
    network: Dict[str, List[Dict[str, Any]]] = Field(..., description="Network structure")
    metadata: Dict[str, Any] = Field(..., description="Network metadata")


class NetworkGenerationRequest(BaseModel):
    """Network generation request."""
    keywords: str = Field(..., description="Search keywords", min_length=1, max_length=500)
    max_papers: int = Field(250, ge=10, le=1000, description="Maximum number of papers")
    clustering_method: str = Field("traditional", description="Clustering method: traditional | llm")
    search_strategy: str = Field("review_based", description="Search strategy: review_based | traditional")
