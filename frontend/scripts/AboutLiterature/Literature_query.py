#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Literature_query.py
同步单条 + 异步批量，向下兼容
"""
import json
import sys
import re
import asyncio
import httpx
from typing import Dict, Any, List

API_ROOT = "https://api.openalex.org"
FIELDS = (
    "id,doi,title,publication_year,publication_date,"
    "type,cited_by_count,abstract_inverted_index,referenced_works,"
    "authorships,topics"
)

# ---------- 工具 ----------
def normalize_id(raw: str) -> str:
    raw = raw.strip()
    if raw.startswith("https://openalex.org/"):
        return raw.split("/")[-1]
    if raw.startswith("10."):
        return f"https://doi.org/{raw}"
    return raw

def rebuild_abstract(inv_index: Dict[str, List[int]]) -> str:
    if not inv_index:
        return ""
    length = max(idx for lst in inv_index.values() for idx in lst) + 1
    out = [""] * length
    for word, idxs in inv_index.items():
        for i in idxs:
            out[i] = word
    return " ".join(out).strip()

# ---------- 同步单条 ----------
def get_work(doi_or_id: str) -> Dict[str, Any]:
    if doi_or_id.startswith("10."):
        url = f"{API_ROOT}/works/doi:{doi_or_id}"
    elif doi_or_id.startswith("W") and len(doi_or_id) == 20:
        url = f"{API_ROOT}/works/{doi_or_id}"
    else:
        url = f"{API_ROOT}/works/doi:{doi_or_id}"
    url += f"?select={FIELDS}"
    r = httpx.get(url, timeout=30)
    return r.json() if r.status_code == 200 else {}

def query_basicInformation(work: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": work.get("id"),
        "doi": work.get("doi"),
        "title": work.get("title"),
        "publication_year": work.get("publication_year"),
        "publication_date": work.get("publication_date"),
        "type": work.get("type"),
        "cited_by_count": work.get("cited_by_count"),
        "abstract": rebuild_abstract(work.get("abstract_inverted_index", {})),
    }

def query_references(work: Dict[str, Any]) -> List[str]:
    return work.get("referenced_works", [])

def query_authors(work: Dict[str, Any]) -> List[Dict[str, str]]:
    auths = work.get("authorships", [])
    if not auths:
        return []
    return [{"name": a["author"]["display_name"], "id": a["author"]["id"]}
            for a in auths if a.get("author")]

def query_topics(work: Dict[str, Any]) -> List[Dict[str, Any]]:
    tops = work.get("topics", [])
    if not tops:
        return []
    return [{"name": t["display_name"], "id": t["id"], "score": t.get("score")}
            for t in tops if t.get("display_name") and t.get("id")]

# ---------- 异步批量 ----------
async def async_get_work_batch(doi_list: List[str], *, concurrency: int = 30) -> List[dict]:
    semaphore = asyncio.Semaphore(concurrency)

    async def _one(doi: str):
        async with semaphore:
            url = f"{API_ROOT}/works/doi:{doi}?select={FIELDS}"
            for try_ in range(3):
                try:
                    async with httpx.AsyncClient(timeout=30) as client:
                        r = await client.get(url)
                        if r.status_code == 200:
                            work = r.json()
                            return {
                                "basic": query_basicInformation(work),
                                "authors": query_authors(work),
                                "topics": query_topics(work),
                                "references": query_references(work),
                            }
                        else:
                            print(f"[warning] API返回状态码 {r.status_code} for DOI: {doi}", file=sys.stderr)
                            if try_ == 2:
                                return {"error": f"API返回状态码 {r.status_code}"}
                            await asyncio.sleep(1)  # 等待更长时间再重试
                except Exception as e:
                    print(f"[error] 获取DOI {doi} 失败 (尝试 {try_ + 1}/3): {str(e)}", file=sys.stderr)
                    if try_ == 2:
                        return {"error": str(e)}
                    await asyncio.sleep(0.5 * (try_ + 1))  # 指数退避

    tasks = [asyncio.create_task(_one(doi)) for doi in doi_list]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    # 过滤掉异常结果，只返回有效的文献数据或错误对象
    valid_results = []
    for result in results:
        if isinstance(result, Exception):
            print(f"[error] 任务异常: {str(result)}", file=sys.stderr)
            valid_results.append({"error": str(result)})
        else:
            valid_results.append(result)
    
    return valid_results

# ---------- 同步 CLI ----------
def cli_sync():
    args = json.load(sys.stdin)
    payload = args["payload"].strip()
    norm_id = normalize_id(payload)
    work = get_work(norm_id)
    if not work:
        print(json.dumps({"error": "Work not found"}, ensure_ascii=False))
        return
    out = {
        "basic": query_basicInformation(work),
        "authors": query_authors(work),
        "topics": query_topics(work),
        "references": query_references(work),
    }
    print(json.dumps(out, ensure_ascii=False))

if __name__ == "__main__":
    cli_sync()
