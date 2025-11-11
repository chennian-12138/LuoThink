#!/usr/bin/env python3
"""
OpenAlex Knowledge Hierarchy Collector

This script collects all domains, fields, subfields, and topics from OpenAlex API.
It saves the data in structured JSON format for further analysis and usage.

API Documentation: https://docs.openalex.org/
"""

import asyncio
import aiohttp
import json
import logging
import time
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, asdict
from pathlib import Path
import os

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# API Configuration
BASE_URL = "https://api.openalex.org"
PER_PAGE = 200  # Maximum allowed by API
RATE_LIMIT_DELAY = 0.1  # 100ms delay between requests
MAX_RETRIES = 3
TIMEOUT = 30

# User agent for API requests
USER_AGENT = "OpenAlex-Knowledge-Collector/1.0.0 (Research Project)"

@dataclass
class KnowledgeItem:
    """Base class for knowledge hierarchy items."""
    id: str
    display_name: str
    description: Optional[str]
    works_count: int
    cited_by_count: int
    level: str
    parent_ids: List[str] = None
    
    def __post_init__(self):
        if self.parent_ids is None:
            self.parent_ids = []

class OpenAlexCollector:
    """Collector for OpenAlex knowledge hierarchy data."""
    
    def __init__(self, output_dir: str = "openalex_data"):
        """Initialize the collector."""
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(exist_ok=True)
        self.session: Optional[aiohttp.ClientSession] = None
        self.collected_data = {
            'domains': [],
            'fields': [],
            'subfields': [],
            'topics': []
        }
        
    async def __aenter__(self):
        """Async context manager entry."""
        connector = aiohttp.TCPConnector(limit=10, limit_per_host=5)
        timeout = aiohttp.ClientTimeout(total=TIMEOUT)
        
        self.session = aiohttp.ClientSession(
            connector=connector,
            timeout=timeout,
            headers={
                'User-Agent': USER_AGENT,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            }
        )
        return self
        
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit."""
        if self.session:
            await self.session.close()
            
    async def fetch_total_count(self, endpoint: str) -> int:
        """Fetch total count of items for an endpoint."""
        url = f"{BASE_URL}/{endpoint}"
        params = {'per_page': 1}
        
        for attempt in range(MAX_RETRIES):
            try:
                async with self.session.get(url, params=params) as response:
                    if response.status == 200:
                        data = await response.json()
                        total_count = data.get('meta', {}).get('count', 0)
                        logger.info(f"Total {endpoint}: {total_count}")
                        return total_count
                    else:
                        logger.warning(f"Attempt {attempt + 1}: HTTP {response.status} for {endpoint}")
                        if response.status == 429:  # Rate limit
                            await asyncio.sleep(2 ** attempt)
                        else:
                            await asyncio.sleep(1)
                            
            except Exception as e:
                logger.error(f"Attempt {attempt + 1}: Error fetching count for {endpoint}: {e}")
                if attempt < MAX_RETRIES - 1:
                    await asyncio.sleep(1)
                    
        logger.error(f"Failed to fetch total count for {endpoint} after {MAX_RETRIES} attempts")
        return 0
        
    async def fetch_page(self, endpoint: str, page: int) -> List[Dict[str, Any]]:
        """Fetch a single page of data."""
        url = f"{BASE_URL}/{endpoint}"
        params = {
            'per_page': PER_PAGE,
            'page': page
        }
        
        for attempt in range(MAX_RETRIES):
            try:
                async with self.session.get(url, params=params) as response:
                    if response.status == 200:
                        data = await response.json()
                        return data.get('results', [])
                    elif response.status == 429:
                        wait_time = 2 ** attempt
                        logger.warning(f"Rate limited, waiting {wait_time}s")
                        await asyncio.sleep(wait_time)
                    else:
                        logger.warning(f"HTTP {response.status} for {endpoint} page {page}")
                        await asyncio.sleep(1)
                        
            except Exception as e:
                logger.error(f"Error fetching {endpoint} page {page}: {e}")
                if attempt < MAX_RETRIES - 1:
                    await asyncio.sleep(1)
                    
        logger.error(f"Failed to fetch {endpoint} page {page} after {MAX_RETRIES} attempts")
        return []
        
    async def fetch_all_pages(self, endpoint: str) -> List[Dict[str, Any]]:
        """Fetch all pages for an endpoint."""
        total_count = await self.fetch_total_count(endpoint)
        if total_count == 0:
            return []
            
        total_pages = (total_count + PER_PAGE - 1) // PER_PAGE
        logger.info(f"Fetching {total_pages} pages for {endpoint}")
        
        all_data = []
        semaphore = asyncio.Semaphore(5)  # Limit concurrent requests
        
        async def fetch_page_with_semaphore(page):
            async with semaphore:
                page_data = await self.fetch_page(endpoint, page)
                await asyncio.sleep(RATE_LIMIT_DELAY)
                return page_data
        
        # Fetch pages in batches to avoid overwhelming the API
        for batch_start in range(1, total_pages + 1, 10):
            batch_end = min(batch_start + 10, total_pages + 1)
            batch_pages = list(range(batch_start, batch_end))
            
            logger.info(f"Fetching batch: pages {batch_start}-{batch_end-1}")
            
            tasks = [fetch_page_with_semaphore(page) for page in batch_pages]
            batch_results = await asyncio.gather(*tasks)
            
            for page_data in batch_results:
                all_data.extend(page_data)
                
            logger.info(f"Progress: {len(all_data)}/{total_count} {endpoint} collected")
        
        logger.info(f"Completed fetching {len(all_data)} {endpoint}")
        return all_data
        
    def transform_item(self, raw_data: Dict[str, Any], level: str) -> KnowledgeItem:
        """Transform raw API data to KnowledgeItem."""
        return KnowledgeItem(
            id=raw_data.get('id', ''),
            display_name=raw_data.get('display_name', ''),
            description=raw_data.get('description'),
            works_count=raw_data.get('works_count', 0),
            cited_by_count=raw_data.get('cited_by_count', 0),
            level=level,
            parent_ids=self.extract_parent_ids(raw_data, level)
        )
        
    def extract_parent_ids(self, raw_data: Dict[str, Any], level: str) -> List[str]:
        """Extract parent IDs using OpenAlex's 'ancestors' or explicit parent fields."""
        parent_ids = []

        if level == 'fields':
            domain = raw_data.get('domain')
            if isinstance(domain, dict) and domain.get('id'):
                parent_ids.append(domain['id'])

        elif level == 'subfields':
            field = raw_data.get('field')
            if isinstance(field, dict) and field.get('id'):
                parent_ids.append(field['id'])

        elif level == 'topics':
            # ✅ 优先使用 ancestors 字段（最可靠）
            ancestors = raw_data.get('ancestors', [])
            if ancestors and isinstance(ancestors, list):
                parent_ids = [ancestor['id'] for ancestor in ancestors if isinstance(ancestor, dict) and ancestor.get('id')]
            
            # ✅ 回退：使用 subfield → field
            if not parent_ids:
                subfield = raw_data.get('subfield')
                if isinstance(subfield, dict) and subfield.get('id'):
                    parent_ids.append(subfield['id'])
                else:
                    field = raw_data.get('field')
                    if isinstance(field, dict) and field.get('id'):
                        parent_ids.append(field['id'])

        return parent_ids        
    
    async def collect_endpoint(self, endpoint: str, level: str) -> List[KnowledgeItem]:
        """Collect data for a specific endpoint."""
        logger.info(f"Starting collection of {endpoint}")
        start_time = time.time()
        
        raw_data = await self.fetch_all_pages(endpoint)
        transformed_data = []
        
        for item_data in raw_data:
            try:
                knowledge_item = self.transform_item(item_data, level)
                transformed_data.append(knowledge_item)
            except Exception as e:
                logger.error(f"Error transforming item: {e}")
                continue
                
        elapsed_time = time.time() - start_time
        logger.info(f"Collected {len(transformed_data)} {endpoint} in {elapsed_time:.2f}s")
        
        return transformed_data
        
    async def collect_all(self):
        """Collect all knowledge hierarchy data."""
        logger.info("Starting OpenAlex knowledge hierarchy collection")
        total_start_time = time.time()
        
        # Define endpoints and their corresponding levels
        endpoints = [
            ('domains', 'domain'),
            ('fields', 'field'), 
            ('subfields', 'subfield'),
            ('topics', 'topic')
        ]
        
        for endpoint, level in endpoints:
            try:
                data = await self.collect_endpoint(endpoint, level)
                self.collected_data[f"{level}s"] = [asdict(item) for item in data]
                
                # Save intermediate results
                self.save_data(f"{level}s", self.collected_data[f"{level}s"])
                
            except Exception as e:
                logger.error(f"Failed to collect {endpoint}: {e}")
                continue
        
        # Save combined data
        self.save_data('all_knowledge', self.collected_data)
        
        total_time = time.time() - total_start_time
        logger.info(f"Collection completed in {total_time:.2f}s")
        
        # Print summary
        self.print_summary()
        
    def save_data(self, filename: str, data: Any):
        """Save data to JSON file."""
        output_file = self.output_dir / f"{filename}.json"
        
        try:
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            logger.info(f"Saved {len(data) if isinstance(data, list) else 'combined'} items to {output_file}")
        except Exception as e:
            logger.error(f"Error saving data to {output_file}: {e}")
            
    def print_summary(self):
        """Print collection summary."""
        print("\n" + "="*60)
        print("OPENALEX KNOWLEDGE HIERARCHY COLLECTION SUMMARY")
        print("="*60)
        
        for level, data in self.collected_data.items():
            if isinstance(data, list):
                print(f"{level.capitalize()}: {len(data)} items")
            else:
                print(f"{level}: {len(data)} categories")
                
        total_items = sum(len(data) for data in self.collected_data.values() if isinstance(data, list))
        print(f"\nTotal items collected: {total_items}")
        print("="*60)
        
    def create_relationship_mapping(self):
        """Create relationship mapping between levels with validation."""
        logger.info("Creating relationship mappings with validation")
        
        mappings = {
            'field_to_domain': {},
            'subfield_to_field': {},
            'topic_to_subfields': {}
        }
        
        # Collect all valid IDs for validation
        valid_domain_ids = {domain['id'] for domain in self.collected_data.get('domains', [])}
        valid_field_ids = {field['id'] for field in self.collected_data.get('fields', [])}
        valid_subfield_ids = {subfield['id'] for subfield in self.collected_data.get('subfields', [])}
        
        # Field to Domain mapping with validation
        for field in self.collected_data.get('fields', []):
            field_id = field['id']
            parent_ids = field.get('parent_ids', [])
            if parent_ids and parent_ids[0]:
                parent_id = parent_ids[0]
                if parent_id in valid_domain_ids:
                    mappings['field_to_domain'][field_id] = parent_id
                else:
                    logger.warning(f"Field {field_id} has invalid domain parent {parent_id}")
                
        # Subfield to Field mapping with validation
        for subfield in self.collected_data.get('subfields', []):
            subfield_id = subfield['id']
            parent_ids = subfield.get('parent_ids', [])
            if parent_ids and parent_ids[0]:
                parent_id = parent_ids[0]
                if parent_id in valid_field_ids:
                    mappings['subfield_to_field'][subfield_id] = parent_id
                else:
                    logger.warning(f"Subfield {subfield_id} has invalid field parent {parent_id}")
                
        # Topic to Subfields mapping with validation
        for topic in self.collected_data.get('topics', []):
            topic_id = topic['id']
            parent_ids = topic.get('parent_ids', [])
            valid_parents = []
            for parent_id in parent_ids:
                if parent_id and (parent_id in valid_subfield_ids or parent_id in valid_field_ids):
                    valid_parents.append(parent_id)
                else:
                    logger.warning(f"Topic {topic_id} has invalid parent {parent_id}")
            
            if valid_parents:
                mappings['topic_to_subfields'][topic_id] = valid_parents
                
        # Add mapping statistics
        mappings['statistics'] = {
            'total_fields': len(self.collected_data.get('fields', [])),
            'fields_with_valid_domains': len(mappings['field_to_domain']),
            'total_subfields': len(self.collected_data.get('subfields', [])),
            'subfields_with_valid_fields': len(mappings['subfield_to_field']),
            'total_topics': len(self.collected_data.get('topics', [])),
            'topics_with_valid_parents': len(mappings['topic_to_subfields'])
        }
        
        # Save mappings
        self.save_data('relationship_mappings', mappings)
        logger.info("Relationship mappings created and saved with validation")
        
        # Print mapping statistics
        self.print_mapping_stats(mappings)
        
        return mappings
    
    def print_mapping_stats(self, mappings: Dict[str, Any]):
        """Print mapping statistics."""
        stats = mappings.get('statistics', {})
        print("\n" + "="*60)
        print("RELATIONSHIP MAPPING STATISTICS")
        print("="*60)
        print(f"Fields with valid domain parents: {stats.get('fields_with_valid_domains', 0)}/{stats.get('total_fields', 0)}")
        print(f"Subfields with valid field parents: {stats.get('subfields_with_valid_fields', 0)}/{stats.get('total_subfields', 0)}")
        print(f"Topics with valid parents: {stats.get('topics_with_valid_parents', 0)}/{stats.get('total_topics', 0)}")
        print("="*60)
    
    def validate_parent_relationships(self) -> Dict[str, Any]:
        """Validate all parent relationships in the collected data."""
        logger.info("Validating parent relationships")
        
        validation_results = {
            'valid_relationships': 0,
            'invalid_relationships': 0,
            'missing_parents': [],
            'validation_details': {
                'fields': {'valid': 0, 'invalid': 0, 'missing_parents': []},
                'subfields': {'valid': 0, 'invalid': 0, 'missing_parents': []},
                'topics': {'valid': 0, 'invalid': 0, 'missing_parents': []}
            }
        }
        
        # Get all valid IDs
        valid_domain_ids = {domain['id'] for domain in self.collected_data.get('domains', [])}
        valid_field_ids = {field['id'] for field in self.collected_data.get('fields', [])}
        valid_subfield_ids = {subfield['id'] for subfield in self.collected_data.get('subfields', [])}
        
        # Validate fields
        for field in self.collected_data.get('fields', []):
            field_id = field['id']
            parent_ids = field.get('parent_ids', [])
            
            if not parent_ids:
                validation_results['validation_details']['fields']['missing_parents'].append(field_id)
                validation_results['invalid_relationships'] += 1
                validation_results['validation_details']['fields']['invalid'] += 1
            else:
                parent_id = parent_ids[0]
                if parent_id in valid_domain_ids:
                    validation_results['valid_relationships'] += 1
                    validation_results['validation_details']['fields']['valid'] += 1
                else:
                    validation_results['invalid_relationships'] += 1
                    validation_results['validation_details']['fields']['invalid'] += 1
                    validation_results['missing_parents'].append({
                        'item_id': field_id,
                        'item_type': 'field',
                        'missing_parent_id': parent_id,
                        'expected_type': 'domain'
                    })
        
        # Validate subfields
        for subfield in self.collected_data.get('subfields', []):
            subfield_id = subfield['id']
            parent_ids = subfield.get('parent_ids', [])
            
            if not parent_ids:
                validation_results['validation_details']['subfields']['missing_parents'].append(subfield_id)
                validation_results['invalid_relationships'] += 1
                validation_results['validation_details']['subfields']['invalid'] += 1
            else:
                parent_id = parent_ids[0]
                if parent_id in valid_field_ids:
                    validation_results['valid_relationships'] += 1
                    validation_results['validation_details']['subfields']['valid'] += 1
                else:
                    validation_results['invalid_relationships'] += 1
                    validation_results['validation_details']['subfields']['invalid'] += 1
                    validation_results['missing_parents'].append({
                        'item_id': subfield_id,
                        'item_type': 'subfield',
                        'missing_parent_id': parent_id,
                        'expected_type': 'field'
                    })
        
        # Validate topics
        for topic in self.collected_data.get('topics', []):
            topic_id = topic['id']
            parent_ids = topic.get('parent_ids', [])
            
            if not parent_ids:
                validation_results['validation_details']['topics']['missing_parents'].append(topic_id)
                validation_results['invalid_relationships'] += 1
                validation_results['validation_details']['topics']['invalid'] += 1
            else:
                has_valid_parent = False
                for parent_id in parent_ids:
                    if parent_id in valid_subfield_ids or parent_id in valid_field_ids:
                        has_valid_parent = True
                        break
                
                if has_valid_parent:
                    validation_results['valid_relationships'] += 1
                    validation_results['validation_details']['topics']['valid'] += 1
                else:
                    validation_results['invalid_relationships'] += 1
                    validation_results['validation_details']['topics']['invalid'] += 1
                    validation_results['missing_parents'].append({
                        'item_id': topic_id,
                        'item_type': 'topic',
                        'missing_parent_ids': parent_ids,
                        'expected_types': ['subfield', 'field']
                    })
        
        # Save validation results
        self.save_data('parent_validation', validation_results)
        logger.info(f"Parent relationship validation completed: {validation_results['valid_relationships']} valid, {validation_results['invalid_relationships']} invalid")
        
        return validation_results


async def main():
    """Main function to run the collector."""
    print("OpenAlex Knowledge Hierarchy Collector")
    print("=====================================")
    
    # Create output directory
    output_dir = "openalex_knowledge"
    
    async with OpenAlexCollector(output_dir) as collector:
        try:
            # Collect all data
            await collector.collect_all()
            
            # Create relationship mappings
            collector.create_relationship_mapping()
            
            # Validate parent relationships
            validation_results = collector.validate_parent_relationships()
            
            print(f"\nCollection complete! Data saved to '{output_dir}' directory")
            print("Files created:")
            print("- domains.json")
            print("- fields.json") 
            print("- subfields.json")
            print("- topics.json")
            print("- all_knowledge.json")
            print("- relationship_mappings.json")
            print("- parent_validation.json")
            
            # Print validation summary
            print(f"\nParent Relationship Validation Summary:")
            print(f"- Valid relationships: {validation_results['valid_relationships']}")
            print(f"- Invalid relationships: {validation_results['invalid_relationships']}")
            if validation_results['invalid_relationships'] > 0:
                print(f"- Missing parent details saved to parent_validation.json")
            
        except KeyboardInterrupt:
            logger.info("Collection interrupted by user")
        except Exception as e:
            logger.error(f"Collection failed: {e}")
            raise


if __name__ == "__main__":
    asyncio.run(main())
