"""Literature API routes."""

from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Path
from fastapi.responses import JSONResponse
import logging

from .schemas import (
    LiteratureSearchResponse,
    LiteratureSearchQuery,
    LiteratureDetailResponse,
    ErrorResponse,
    LiteraturePaper,
    NetworkData,
    NetworkGenerationRequest,
)
from .service import literature_service
from .network_generator import network_generator

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/literature", tags=["literature"])


@router.get(
    "/search",
    response_model=LiteratureSearchResponse,
    responses={
        400: {"model": ErrorResponse, "description": "Bad request"},
        500: {"model": ErrorResponse, "description": "Internal server error"},
    }
)
async def search_literature(
    q: str = Query(..., description="Search query", min_length=1, max_length=500),
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(10, ge=1, le=100, description="Results per page"),
    sort: str = Query("publication_date", description="Sort by: relevance, publication_date, citation_count (default: publication_date)"),
    order: str = Query("desc", description="Sort order: asc, desc (default: desc for newest first)"),
    year_from: Optional[int] = Query(None, ge=1900, description="Start year (default: current_year - 5)"),
    year_to: Optional[int] = Query(None, le=2030, description="End year"),
    open_access: Optional[bool] = Query(None, description="Filter by open access"),
) -> LiteratureSearchResponse:
    """
    Search for literature papers using OpenAlex API.
    
    By default, this endpoint returns the most recent papers (last 5 years) sorted by publication date (newest first).
    
    Args:
        q: Search query string
        page: Page number (1-based)
        per_page: Number of results per page
        sort: Sort field (default: publication_date for newest papers)
        order: Sort order (asc/desc, default: desc for newest first)
        year_from: Filter by publication year (from, default: current year - 5)
        year_to: Filter by publication year (to)
        open_access: Filter by open access status
        
    Returns:
        Literature search results with pagination, sorted by publication date (newest first)
        
    Raises:
        HTTPException: If search fails
    """
    try:
        # Build search query
        search_query = LiteratureSearchQuery(
            q=q,
            page=page,
            per_page=per_page,
            sort=sort,
            order=order,
            year_from=year_from,
            year_to=year_to,
            open_access=open_access,
        )
        
        # Perform search
        results = await literature_service.search_literature(search_query)
        
        logger.info(f"Literature search completed: query='{q}', page={page}, per_page={per_page}")
        return results
        
    except ValueError as e:
        logger.error(f"Invalid search parameters: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error searching literature: {e}")
        raise HTTPException(status_code=500, detail="Failed to search literature papers")


@router.get(
    "/{paper_id}",
    response_model=LiteratureDetailResponse,
    responses={
        404: {"model": ErrorResponse, "description": "Paper not found"},
        500: {"model": ErrorResponse, "description": "Internal server error"},
    }
)
async def get_paper_details(
    paper_id: str = Path(..., description="OpenAlex paper ID", example="W1234567890")
) -> LiteratureDetailResponse:
    """
    Get detailed information about a specific paper.
    
    Args:
        paper_id: OpenAlex paper ID
        
    Returns:
        Detailed paper information including related papers
        
    Raises:
        HTTPException: If paper not found or request fails
    """
    try:
        # Get paper details
        paper_details = await literature_service.get_paper_details(paper_id)
        
        if not paper_details:
            raise HTTPException(status_code=404, detail=f"Paper not found: {paper_id}")
        
        logger.info(f"Paper details retrieved: {paper_id}")
        return paper_details
        
    except ValueError as e:
        logger.error(f"Paper not found: {paper_id} - {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error getting paper details for {paper_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to get paper details")


@router.get(
    "/{paper_id}/related",
    response_model=List[LiteraturePaper],
    responses={
        404: {"model": ErrorResponse, "description": "Paper not found"},
        500: {"model": ErrorResponse, "description": "Internal server error"},
    }
)
async def get_related_papers(
    paper_id: str = Path(..., description="OpenAlex paper ID", example="W1234567890"),
    limit: int = Query(5, ge=1, le=20, description="Maximum number of related papers")
) -> List[LiteraturePaper]:
    """
    Get papers related to a specific paper.
    
    Args:
        paper_id: OpenAlex paper ID
        limit: Maximum number of related papers to return
        
    Returns:
        List of related papers
        
    Raises:
        HTTPException: If request fails
    """
    try:
        # Get related papers
        related_papers = await literature_service.openalex_service.get_related_papers(paper_id, limit)
        
        logger.info(f"Related papers retrieved for: {paper_id}, count: {len(related_papers)}")
        return related_papers
        
    except Exception as e:
        logger.error(f"Error getting related papers for {paper_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to get related papers")


@router.post(
    "/batch",
    response_model=List[LiteraturePaper],
    responses={
        400: {"model": ErrorResponse, "description": "Bad request"},
        500: {"model": ErrorResponse, "description": "Internal server error"},
    }
)
async def get_papers_batch(
    paper_ids: List[str] = Query(..., description="List of paper IDs", min_items=1, max_items=50)
) -> List[LiteraturePaper]:
    """
    Get multiple papers by their IDs in a single request.
    
    Args:
        paper_ids: List of OpenAlex paper IDs
        
    Returns:
        List of papers (missing papers will be filtered out)
        
    Raises:
        HTTPException: If request fails
    """
    try:
        papers = []
        
        # Get papers in parallel for better performance
        async with literature_service.openalex_service as service:
            tasks = [service.get_paper_by_id(paper_id) for paper_id in paper_ids]
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            for result in results:
                if isinstance(result, Exception):
                    logger.warning(f"Failed to get paper: {result}")
                    continue
                if result:
                    papers.append(result)
        
        logger.info(f"Batch papers retrieved: {len(papers)} out of {len(paper_ids)} requested")
        return papers
        
    except Exception as e:
        logger.error(f"Error getting papers batch: {e}")
        raise HTTPException(status_code=500, detail="Failed to get papers batch")


# Import asyncio for batch operations
import asyncio


@router.post(
    "/network/generate",
    response_model=NetworkData,
    responses={
        400: {"model": ErrorResponse, "description": "Bad request"},
        500: {"model": ErrorResponse, "description": "Internal server error"},
    }
)
async def generate_network_from_keywords(
    request: NetworkGenerationRequest
) -> NetworkData:
    """
    Generate literature network from keywords using advanced clustering and visualization algorithms.
    
    This endpoint creates a VOSviewer-compatible network visualization by:
    1. Searching for relevant literature papers
    2. Applying intelligent clustering (traditional or LLM-based)
    3. Calculating connection strengths between papers
    4. Generating 2D coordinates for visualization
    5. Formatting data in VOSviewer standard format
    
    Args:
        request: Network generation request with keywords and parameters
        
    Returns:
        Network data in VOSviewer format with nodes, links, and metadata
        
    Raises:
        HTTPException: If network generation fails
    """
    try:
        logger.info(f"Generating network from keywords: '{request.keywords}', max_papers={request.max_papers}, search_strategy={request.search_strategy}")
        
        # Generate network using the network generator
        network_data = await network_generator.generate_network_from_keywords(
            keywords=request.keywords,
            max_papers=request.max_papers,
            clustering_method=request.clustering_method,
            search_strategy=request.search_strategy
        )
        
        # Validate the generated data
        if not network_data or not network_data.get("network"):
            raise ValueError("Failed to generate valid network data")
        
        logger.info(f"Network generation completed successfully: {len(network_data['network'].get('items', []))} nodes, {len(network_data['network'].get('links', []))} links")
        
        return NetworkData(
            network=network_data["network"],
            metadata=network_data.get("metadata", {})
        )
        
    except ValueError as e:
        logger.error(f"Invalid network generation request: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error generating network from keywords: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate literature network")
