#!/usr/bin/env python3
"""Simple test script for the literature API."""

import asyncio
import httpx
import json
from typing import Dict, Any

async def test_health_check():
    """Test the health check endpoint."""
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get("http://localhost:8000/health")
            print(f"Health Check: {response.status_code}")
            if response.status_code == 200:
                data = response.json()
                print(f"Health Status: {data}")
            return response.status_code == 200
        except Exception as e:
            print(f"Health check failed: {e}")
            return False

async def test_literature_search():
    """Test the literature search endpoint."""
    async with httpx.AsyncClient() as client:
        try:
            # Test search for "machine learning"
            params = {
                "q": "machine learning",
                "page": 1,
                "per_page": 5
            }
            
            response = await client.get(
                "http://localhost:8000/api/v1/literature/search",
                params=params
            )
            
            print(f"\nLiterature Search: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Found {data['total_count']} papers")
                print(f"Showing {len(data['papers'])} papers on page {data['page']}")
                
                if data['papers']:
                    first_paper = data['papers'][0]
                    print(f"\nFirst paper:")
                    print(f"Title: {first_paper['title']}")
                    print(f"Authors: {[author['name'] for author in first_paper['authors']]}")
                    print(f"Year: {first_paper['publication_year']}")
                    print(f"Journal: {first_paper.get('journal', {}).get('name', 'N/A')}")
                    print(f"Citations: {first_paper['citation_count']}")
                    print(f"Open Access: {first_paper['open_access']}")
                    print(f"URL: {first_paper['url']}")
                    
                    # Test getting paper details
                    if first_paper['id']:
                        await test_paper_details(first_paper['id'])
                        
                return True
            else:
                print(f"Search failed: {response.text}")
                return False
                
        except Exception as e:
            print(f"Literature search failed: {e}")
            return False

async def test_paper_details(paper_id: str):
    """Test getting paper details."""
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(f"http://localhost:8000/api/v1/literature/{paper_id}")
            
            print(f"\nPaper Details: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                paper = data['paper']
                print(f"Paper ID: {paper['id']}")
                print(f"Related papers: {len(data['related_papers'])}")
                return True
            else:
                print(f"Paper details failed: {response.text}")
                return False
                
        except Exception as e:
            print(f"Paper details failed: {e}")
            return False

async def main():
    """Run all tests."""
    print("Testing LuoThink2.0 Literature API...")
    print("=" * 50)
    
    # Test health check
    health_ok = await test_health_check()
    if not health_ok:
        print("\n❌ Health check failed. Make sure the server is running on port 8000")
        return
    
    print("\n✅ Health check passed")
    
    # Test literature search
    search_ok = await test_literature_search()
    if search_ok:
        print("\n✅ Literature search test passed")
    else:
        print("\n❌ Literature search test failed")
    
    print("\n" + "=" * 50)
    print("API testing completed!")

if __name__ == "__main__":
    asyncio.run(main())
