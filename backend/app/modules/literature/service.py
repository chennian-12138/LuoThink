"""Literature service for OpenAlex API integration."""

import httpx
import asyncio
from typing import List, Optional, Dict, Any
from urllib.parse import urlencode, quote
import logging
from datetime import datetime

from app.core.config import settings
from .schemas import (
    LiteraturePaper,
    LiteratureSearchResponse,
    LiteratureSearchQuery,
    Author,
    Journal,
    LiteratureDetailResponse,
)

logger = logging.getLogger(__name__)


class OpenAlexService:
    """Service for interacting with OpenAlex API."""
    
    def __init__(self):
        """Initialize the service."""
        self.base_url = settings.openalex_api_base_url
        self.timeout = settings.openalex_request_timeout
        self.session: Optional[httpx.AsyncClient] = None
    
    async def __aenter__(self):
        """Async context manager entry."""
        self.session = httpx.AsyncClient(
            timeout=httpx.Timeout(self.timeout),
            headers={
                "User-Agent": "LuoThink2.0/1.0.0 (Research Project; Contact: chennian-12138@users.noreply.github.com)",
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        )
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit."""
        if self.session:
            await self.session.aclose()
    
    async def search_papers(self, query: LiteratureSearchQuery) -> LiteratureSearchResponse:
        """
        Search for papers using OpenAlex API.
        
        Args:
            query: Search query parameters
            
        Returns:
            Literature search response
        """
        try:
            # Build search parameters
            params = self._build_search_params(query)
            
            # Make API request
            url = f"{self.base_url}/works"
            response = await self.session.get(url, params=params)
            response.raise_for_status()
            
            data = response.json()
            
            # Transform OpenAlex data to our schema
            papers = []
            for work in data.get("results", []):
                paper = self._transform_work_to_paper(work)
                if paper:
                    papers.append(paper)
            
            # Calculate pagination info
            total_count = data.get("meta", {}).get("count", 0)
            has_next = len(papers) == query.per_page
            has_prev = query.page > 1
            
            return LiteratureSearchResponse(
                papers=papers,
                total_count=total_count,
                page=query.page,
                per_page=query.per_page,
                has_next=has_next,
                has_prev=has_prev
            )
            
        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP status error searching papers: {e}")
            logger.error(f"Response status: {e.response.status_code}")
            logger.error(f"Response headers: {dict(e.response.headers)}")
            try:
                error_detail = e.response.json()
                logger.error(f"Response body: {error_detail}")
            except:
                logger.error(f"Response text: {e.response.text}")
            raise Exception(f"OpenAlex API error ({e.response.status_code}): {str(e)}")
        except httpx.HTTPError as e:
            logger.error(f"HTTP error searching papers: {e}")
            raise Exception(f"Failed to search papers: {str(e)}")
        except Exception as e:
            logger.error(f"Error searching papers: {e}")
            raise Exception(f"Failed to search papers: {str(e)}")
    
    async def get_paper_by_id(self, paper_id: str) -> Optional[LiteraturePaper]:
        """
        Get paper details by ID.
        
        Args:
            paper_id: OpenAlex paper ID
            
        Returns:
            Paper details or None if not found
        """
        try:
            # Clean up the ID (remove URL prefix if present)
            clean_id = paper_id.replace("https://openalex.org/", "")
            
            url = f"{self.base_url}/works/{clean_id}"
            response = await self.session.get(url)
            
            if response.status_code == 404:
                return None
                
            response.raise_for_status()
            data = response.json()
            
            return self._transform_work_to_paper(data)
            
        except httpx.HTTPError as e:
            logger.error(f"HTTP error getting paper {paper_id}: {e}")
            raise Exception(f"Failed to get paper: {str(e)}")
        except Exception as e:
            logger.error(f"Error getting paper {paper_id}: {e}")
            raise Exception(f"Failed to get paper: {str(e)}")
    
    async def get_related_papers(self, paper_id: str, limit: int = 5) -> List[LiteraturePaper]:
        """
        Get related papers for a given paper.
        
        Args:
            paper_id: OpenAlex paper ID
            limit: Maximum number of related papers
            
        Returns:
            List of related papers
        """
        try:
            clean_id = paper_id.replace("https://openalex.org/", "")
            
            # Get the paper first to extract concepts/topics
            paper = await self.get_paper_by_id(clean_id)
            if not paper:
                return []
            
            # Search for papers with similar topics
            # This is a simplified approach - in reality, you might want to use
            # OpenAlex's concept-based search or citation network
            if paper.topics:
                topic_query = " OR ".join(paper.topics[:3])  # Use top 3 topics
                search_query = LiteratureSearchQuery(
                    q=topic_query,
                    page=1,
                    per_page=limit,
                    year_from=paper.publication_year - 2,
                    year_to=paper.publication_year + 2
                )
                
                response = await self.search_papers(search_query)
                # Filter out the original paper
                related_papers = [p for p in response.papers if p.id != paper_id]
                return related_papers[:limit]
            
            return []
            
        except Exception as e:
            logger.error(f"Error getting related papers for {paper_id}: {e}")
            return []
    
    async def get_referenced_papers(self, paper_id: str, limit: int = 50) -> List[LiteraturePaper]:
        """
        Get papers referenced by a given paper (参考文献).
        
        Args:
            paper_id: OpenAlex paper ID
            limit: Maximum number of referenced papers
            
        Returns:
            List of referenced papers
        """
        try:
            clean_id = paper_id.replace("https://openalex.org/", "")
            
            # Get referenced works from OpenAlex API
            url = f"{self.base_url}/works/{clean_id}"
            response = await self.session.get(url)
            
            if response.status_code == 404:
                return []
                
            response.raise_for_status()
            work_data = response.json()
            
            # Get referenced work IDs
            referenced_works = work_data.get("referenced_works", [])
            if not referenced_works:
                return []
            
            # Limit the number of references to process
            referenced_works = referenced_works[:limit]
            
            # Get details for each referenced work
            referenced_papers = []
            tasks = []
            
            for ref_id in referenced_works:
                if ref_id and ref_id != "https://openalex.org/None":
                    tasks.append(self.get_paper_by_id(ref_id))
            
            # Process in batches to avoid overwhelming the API
            batch_size = 10
            for i in range(0, len(tasks), batch_size):
                batch_tasks = tasks[i:i + batch_size]
                batch_results = await asyncio.gather(*batch_tasks, return_exceptions=True)
                
                for result in batch_results:
                    if isinstance(result, Exception):
                        logger.warning(f"Failed to get referenced paper: {result}")
                        continue
                    if result:
                        referenced_papers.append(result)
            
            logger.info(f"获取到 {len(referenced_papers)} 篇参考文献，来自论文 {paper_id}")
            return referenced_papers
            
        except Exception as e:
            logger.error(f"Error getting referenced papers for {paper_id}: {e}")
            return []
    
    async def search_review_papers(self, keywords: str, max_results: int = 10) -> List[LiteraturePaper]:
        """
        Search for review papers specifically.
        
        Args:
            keywords: Search keywords
            max_results: Maximum number of review papers to find
            
        Returns:
            List of review papers
        """
        try:
            # Search for papers with review in title/abstract and type filter
            search_query = LiteratureSearchQuery(
                q=f"{keywords} review",  # Add review to search terms
                page=1,
                per_page=max_results,
                sort="citation_count",  # Prioritize highly cited reviews
                order="desc"
            )
            
            response = await self.search_papers(search_query)
            
            # Filter for actual review papers by checking title and topics
            review_papers = []
            for paper in response.papers:
                # Check if it's likely a review paper
                title_lower = paper.title.lower()
                topics_lower = [topic.lower() for topic in paper.topics]
                
                is_review = (
                    'review' in title_lower or
                    '综述' in title_lower or
                    any('review' in topic.lower() for topic in paper.topics) or
                    any('survey' in topic.lower() for topic in paper.topics)
                )
                
                if is_review:
                    review_papers.append(paper)
            
            logger.info(f"找到 {len(review_papers)} 篇综述文献")
            return review_papers
            
        except Exception as e:
            logger.error(f"Error searching review papers: {e}")
            return []
    
    def _build_search_params(self, query: LiteratureSearchQuery) -> Dict[str, Any]:
        """Build search parameters for OpenAlex API."""
        # Start with basic search parameters
        params = {
            "search": query.q,
            "page": query.page,
            "per_page": query.per_page
        }
        
        # Only add sort if it's not the default 'relevance' to avoid API issues
        if query.sort != "relevance":
            # Map our sort fields to OpenAlex supported fields
            sort_field_map = {
                "publication_date": "publication_date",
                "citation_count": "cited_by_count"
            }
            openalex_sort = sort_field_map.get(query.sort)
            if openalex_sort:
                params["sort"] = f"{openalex_sort}:{query.order}"
        
        # Add filters
        if query.year_from:
            params["filter"] = f"publication_year:>{query.year_from}"
        if query.year_to:
            if "filter" in params:
                params["filter"] += f",publication_year:<{query.year_to}"
            else:
                params["filter"] = f"publication_year:<{query.year_to}"
        if query.open_access is not None:
            filter_val = "open_access:true" if query.open_access else "open_access:false"
            if "filter" in params:
                params["filter"] += f",{filter_val}"
            else:
                params["filter"] = filter_val
        
        return params
    
    def _rebuild_abstract(self, inv_index: Dict[str, List[int]]) -> str:
        """Rebuild abstract from OpenAlex inverted index format."""
        if not inv_index:
            return ""
        # 找到最大的索引值来确定数组长度
        max_idx = max(idx for lst in inv_index.values() for idx in lst) if inv_index else -1
        if max_idx < 0:
            return ""
        
        # 创建输出数组
        out = [""] * (max_idx + 1)
        for word, idxs in inv_index.items():
            for i in idxs:
                if i < len(out):
                    out[i] = word
        
        return " ".join(out).strip()

    def _transform_work_to_paper(self, work: Dict[str, Any]) -> Optional[LiteraturePaper]:
        """Transform OpenAlex work data to our LiteraturePaper schema."""
        try:
            # 添加调试日志
            logger.info(f"Transforming work: {work.get('id', 'unknown')}")
            logger.info(f"Work keys: {list(work.keys())}")
            
            # Extract basic information
            paper_id = work.get("id", "")
            title = work.get("title", "Untitled")
            
            # Extract authors
            authors = []
            for author_data in work.get("authorships", []):
                author_name = author_data.get("author", {}).get("display_name", "")
                orcid = author_data.get("author", {}).get("orcid")
                if author_name:
                    authors.append(Author(name=author_name, orcid=orcid))
            
            # Extract publication year
            publication_year = work.get("publication_year")
            if publication_year is None:
                publication_year = datetime.now().year
            else:
                try:
                    publication_year = int(publication_year)
                except (ValueError, TypeError):
                    publication_year = datetime.now().year
            
            # Extract journal information
            journal = None
            host_venue = work.get("host_venue", {})
            if host_venue:
                journal_name = host_venue.get("display_name", "")
                issn = host_venue.get("issn", [None])[0] if host_venue.get("issn") else None
                if journal_name:
                    journal = Journal(name=journal_name, issn=issn)
            
            # Extract abstract - 使用abstract_inverted_index重建摘要
            abstract_inverted_index = work.get("abstract_inverted_index", {})
            if abstract_inverted_index:
                abstract = self._rebuild_abstract(abstract_inverted_index)
                logger.info(f"Rebuilt abstract length: {len(abstract)} characters")
            else:
                abstract = ""
                logger.info("No abstract_inverted_index found")
            
            # Extract DOI
            doi = work.get("doi", "")
            
            # Extract URL
            url = work.get("doi_url", "") or work.get("id", "")
            
            # Extract citation count
            citation_count = work.get("cited_by_count", 0)
            
            # Check if open access
            open_access = work.get("open_access", {}).get("is_oa", False)
            
            # Extract topics
            topics = []
            for concept in work.get("concepts", []):
                topic = concept.get("display_name", "")
                if topic:
                    topics.append(topic)
            
            # Extract dates - handle date strings properly
            created_date_str = work.get("created_date")
            updated_date_str = work.get("updated_date")
            
            # Convert date strings to datetime objects if present
            created_date = None
            updated_date = None
            if created_date_str:
                try:
                    # OpenAlex returns dates in YYYY-MM-DD format
                    created_date = datetime.strptime(created_date_str, "%Y-%m-%d")
                except (ValueError, TypeError):
                    created_date = None
            if updated_date_str:
                try:
                    updated_date = datetime.strptime(updated_date_str, "%Y-%m-%d")
                except (ValueError, TypeError):
                    updated_date = None
            
            return LiteraturePaper(
                id=paper_id,
                title=title,
                authors=authors,
                publication_year=publication_year,
                journal=journal,
                abstract=abstract,
                doi=doi,
                url=url,
                citation_count=citation_count,
                open_access=open_access,
                topics=topics[:10],  # Limit to top 10 topics
                created_date=created_date,
                updated_date=updated_date
            )
            
        except Exception as e:
            logger.error(f"Error transforming work to paper: {e}")
            return None


class LiteratureService:
    """Literature service providing high-level operations."""
    
    def __init__(self):
        """Initialize the service."""
        self.openalex_service = OpenAlexService()
    
    async def search_literature(self, query: LiteratureSearchQuery) -> LiteratureSearchResponse:
        """
        Search for literature papers.
        
        Args:
            query: Search query parameters
            
        Returns:
            Literature search response
        """
        # 如果用户没有指定年份范围，默认只搜索最近5年的文献
        if query.year_from is None and query.year_to is None:
            from datetime import datetime
            current_year = datetime.now().year
            query.year_from = current_year - 5
            logger.info(f"Applied default year filter: searching papers from {query.year_from} to present")
        
        async with self.openalex_service as service:
            return await service.search_papers(query)
    
    async def get_paper_details(self, paper_id: str) -> LiteratureDetailResponse:
        """
        Get detailed paper information including related papers.
        
        Args:
            paper_id: Paper ID
            
        Returns:
            Detailed paper information
        """
        async with self.openalex_service as service:
            paper = await service.get_paper_by_id(paper_id)
            if not paper:
                raise ValueError(f"Paper not found: {paper_id}")
            
            # Get related papers in parallel
            related_papers_task = service.get_related_papers(paper_id, limit=5)
            related_papers = await related_papers_task
            
            return LiteratureDetailResponse(
                paper=paper,
                related_papers=related_papers,
                citations=[]  # Could be implemented with additional API calls
            )


# Service instance
literature_service = LiteratureService()
