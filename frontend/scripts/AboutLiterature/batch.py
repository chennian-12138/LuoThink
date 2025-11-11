#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
batch.py  关键词→多页并发 DOI→并发详情
CLI 不变：echo '{"payload":"keyword"}' | python batch.py
"""
import asyncio
import json
import sys
from urllib.parse import quote
import httpx
from typing import List
from Literature_query import async_get_work_batch, normalize_id

# ---------- 1. 多页并发拉 DOI ----------
PAGE_SIZE = 50
SEARCH_MULTI = (
    "https://api.openalex.org/works?"
    "search={kw}&select=doi,publication_year,cited_by_count&per_page=50&cursor={cursor}&cursor=*"
    "&sort=publication_date:desc"
)
async def fetch_doi_page(client: httpx.AsyncClient, keyword: str, cursor: str) -> List[str]:
    url = SEARCH_MULTI.format(kw=quote(keyword), cursor=cursor)
    try:
        resp = await client.get(url, timeout=30)
        resp.raise_for_status()
        # ===== 调试打印 =====
        data = resp.json()
        doi_page = [normalize_id(w["doi"]) for w in data.get("results", []) if w.get("doi")]
        next_cursor = data.get("meta", {}).get("next_cursor")
        print(f"[debug] cursor={cursor[:20] if cursor else 'None'} 拿到 {len(doi_page)} 条  next={next_cursor[:20] if next_cursor else 'None'}",file=sys.stderr)
        return doi_page
    except Exception as e:
        print(f"[error] 获取DOI页面失败: {str(e)}", file=sys.stderr)
        return []

async def str_doi_list_multi(keyword: str, max_results: int = 250) -> List[str]:
    need_pages = (max_results + PAGE_SIZE - 1) // PAGE_SIZE
    all_doi, cursor = [], ""
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            for _ in range(need_pages):
                try:
                    url = SEARCH_MULTI.format(kw=quote(keyword), cursor=cursor)
                    resp = await client.get(url, timeout=30)
                    resp.raise_for_status()
                    data = resp.json()
                    page_doi = [normalize_id(w["doi"]) for w in data.get("results", []) if w.get("doi")]
                    all_doi.extend(page_doi)
                    if len(all_doi) >= max_results:
                        return all_doi[:max_results]
                    cursor = data.get("meta", {}).get("next_cursor")
                    if not cursor:
                        print(f"[debug] 服务器返回 next_cursor=None，提前结束",file=sys.stderr)
                        break
                    print(f"[debug] 总共收集 {len(all_doi)} 条",file=sys.stderr)
                except Exception as e:
                    print(f"[error] 获取页面失败: {str(e)}，跳过该页", file=sys.stderr)
                    continue
    except Exception as e:
        print(f"[error] 网络连接失败: {str(e)}", file=sys.stderr)
    return all_doi[:max_results]


# ---------- 2. 统一分流 ----------
async def route(payload) -> List[str]:
    if isinstance(payload, str):
        payload = payload.strip()
        if payload.startswith("10."):
            return [payload]
        return await str_doi_list_multi(payload, max_results=150)   # 可改 250
    return []

# ---------- 3. 主流程 ----------
async def main():
    args    = json.load(sys.stdin)
    payload = args["payload"]
    doi_list = await route(payload)
    papers   = await async_get_work_batch(doi_list, concurrency=30)
    print(json.dumps({"count": len(papers), "papers": papers}, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    asyncio.run(main())
