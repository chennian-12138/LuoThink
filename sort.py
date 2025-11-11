#!/usr/bin/env python3
"""
OpenAlex Knowledge Data Sorter

This script sorts OpenAlex knowledge hierarchy data by the numeric ID at the end of each item's ID.
For example: "https://openalex.org/domains/3" -> sort by 3
"""

import json
import logging
import os
from pathlib import Path
from typing import List, Dict, Any

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class OpenAlexDataSorter:
    """Sorter for OpenAlex knowledge hierarchy data."""
    
    def __init__(self, data_dir: str = "openalex_knowledge"):
        """Initialize the sorter."""
        self.data_dir = Path(data_dir)
        self.sorted_data_dir = self.data_dir / "sorted"
        self.sorted_data_dir.mkdir(exist_ok=True)
    
    def extract_numeric_id(self, item_id: str) -> int:
        """
        Extract the numeric ID from the OpenAlex item ID.
        
        Args:
            item_id: OpenAlex item ID (e.g., "https://openalex.org/domains/3")
            
        Returns:
            Numeric ID as integer
        """
        try:
            # Split by '/' and take the last part, then convert to integer
            numeric_part = item_id.split('/')[-1]
            return int(numeric_part)
        except (ValueError, IndexError) as e:
            logger.warning(f"Could not extract numeric ID from '{item_id}': {e}")
            return 0  # Return 0 for items that can't be parsed
    
    def sort_data_by_id(self, data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Sort a list of OpenAlex items by their numeric ID.
        
        Args:
            data: List of OpenAlex items
            
        Returns:
            Sorted list of items
        """
        # Create a list of tuples (numeric_id, original_index, item)
        items_with_numeric_ids = []
        for i, item in enumerate(data):
            numeric_id = self.extract_numeric_id(item.get('id', ''))
            items_with_numeric_ids.append((numeric_id, i, item))
        
        # Sort by numeric_id (primary) and original index (secondary for stability)
        items_with_numeric_ids.sort(key=lambda x: (x[0], x[1]))
        
        # Extract just the sorted items
        sorted_items = [item for _, _, item in items_with_numeric_ids]
        
        return sorted_items
    
    def load_json_file(self, file_path: Path) -> List[Dict[str, Any]]:
        """Load JSON data from file."""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error loading {file_path}: {e}")
            return []
    
    def save_json_file(self, file_path: Path, data: Any):
        """Save data to JSON file."""
        try:
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            logger.info(f"Saved sorted data to {file_path}")
        except Exception as e:
            logger.error(f"Error saving {file_path}: {e}")
    
    def sort_all_files(self):
        """Sort all OpenAlex data files by numeric ID."""
        logger.info("Starting OpenAlex data sorting")
        
        # List of files to sort
        files_to_sort = [
            'domains.json',
            'fields.json', 
            'subfields.json',
            'topics.json'
        ]
        
        for filename in files_to_sort:
            input_file = self.data_dir / filename
            output_file = self.sorted_data_dir / filename
            
            if not input_file.exists():
                logger.warning(f"File {input_file} does not exist, skipping")
                continue
            
            logger.info(f"Processing {filename}")
            
            # Load data
            data = self.load_json_file(input_file)
            if not data:
                logger.warning(f"No data loaded from {input_file}, skipping")
                continue
            
            # Sort data
            sorted_data = self.sort_data_by_id(data)
            
            # Save sorted data
            self.save_json_file(output_file, sorted_data)
            
            # Print sorting summary
            original_ids = [self.extract_numeric_id(item.get('id', '')) for item in data]
            sorted_ids = [self.extract_numeric_id(item.get('id', '')) for item in sorted_data]
            
            logger.info(f"Sorted {len(sorted_data)} items in {filename}")
            logger.info(f"Original ID range: {min(original_ids)} - {max(original_ids)}")
            logger.info(f"Sorted ID range: {min(sorted_ids)} - {max(sorted_ids)}")
        
        logger.info("All files sorted successfully")
        
        # Also sort the all_knowledge.json file if it exists
        all_knowledge_file = self.data_dir / "all_knowledge.json"
        if all_knowledge_file.exists():
            logger.info("Processing all_knowledge.json")
            
            all_data = self.load_json_file(all_knowledge_file)
            if all_data:
                # Sort each category within all_knowledge
                for category in ['domains', 'fields', 'subfields', 'topics']:
                    if category in all_data and isinstance(all_data[category], list):
                        all_data[category] = self.sort_data_by_id(all_data[category])
                
                # Save sorted all_knowledge
                output_file = self.sorted_data_dir / "all_knowledge.json"
                self.save_json_file(output_file, all_data)
        
        self.print_summary()
    
    def print_summary(self):
        """Print sorting summary."""
        print("\n" + "="*60)
        print("OPENALEX DATA SORTING SUMMARY")
        print("="*60)
        
        sorted_files = list(self.sorted_data_dir.glob("*.json"))
        
        for file_path in sorted_files:
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    if isinstance(data, list):
                        print(f"{file_path.name}: {len(data)} items")
                    else:
                        print(f"{file_path.name}: {len(data)} categories")
            except Exception as e:
                print(f"{file_path.name}: Error reading file")
        
        print(f"\nSorted files saved to: {self.sorted_data_dir}")
        print("="*60)

    def sort_domains_only(self):
        """Sort only the domains.json file by numeric ID."""
        logger.info("Starting domains-only sorting")
        
        filename = 'domains.json'
        input_file = self.data_dir / filename
        output_file = self.sorted_data_dir / filename
        
        if not input_file.exists():
            logger.error(f"File {input_file} does not exist")
            return
        
        logger.info(f"Processing {filename}")
        
        # Load data
        data = self.load_json_file(input_file)
        if not data:
            logger.error(f"No data loaded from {input_file}")
            return
        
        # Show current order
        current_ids = [self.extract_numeric_id(item.get('id', '')) for item in data]
        logger.info(f"Current domain IDs order: {current_ids}")
        
        # Sort data
        sorted_data = self.sort_data_by_id(data)
        
        # Show sorted order
        sorted_ids = [self.extract_numeric_id(item.get('id', '')) for item in sorted_data]
        logger.info(f"Sorted domain IDs order: {sorted_ids}")
        
        # Save sorted data
        self.save_json_file(output_file, sorted_data)
        
        # Print detailed comparison
        print("\n" + "="*60)
        print("DOMAINS SORTING DETAILS")
        print("="*60)
        print("Current order:")
        for i, item in enumerate(data):
            domain_id = self.extract_numeric_id(item.get('id', ''))
            print(f"  {i+1}. {item['display_name']} (ID: {domain_id})")
        
        print("\nSorted order:")
        for i, item in enumerate(sorted_data):
            domain_id = self.extract_numeric_id(item.get('id', ''))
            print(f"  {i+1}. {item['display_name']} (ID: {domain_id})")
        
        print(f"\nSorted domains saved to: {output_file}")
        print("="*60)


def main():
    """Main function to run the sorter."""
    print("OpenAlex Knowledge Data Sorter")
    print("==============================")
    print("This script sorts OpenAlex data by the numeric ID at the end of each item's ID")
    print("Example: 'https://openalex.org/domains/3' -> sorted by 3")
    print()
    
    # Create sorter instance
    sorter = OpenAlexDataSorter()
    
    try:
        # Ask user what they want to do
        print("Choose sorting option:")
        print("1. Sort domains only")
        print("2. Sort all files")
        choice = input("Enter your choice (1 or 2): ").strip()
        
        if choice == "1":
            # Sort domains only
            sorter.sort_domains_only()
            print(f"\nDomains sorting complete! Sorted data saved to '{sorter.sorted_data_dir}' directory")
        else:
            # Sort all files
            sorter.sort_all_files()
            print(f"\nAll files sorting complete! Sorted data saved to '{sorter.sorted_data_dir}' directory")
            print("Files created:")
            print("- domains.json (sorted)")
            print("- fields.json (sorted)") 
            print("- subfields.json (sorted)")
            print("- topics.json (sorted)")
            print("- all_knowledge.json (sorted)")
        
    except Exception as e:
        logger.error(f"Sorting failed: {e}")
        raise


if __name__ == "__main__":
    main()