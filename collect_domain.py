# #!/usr/bin/env python3
# # -*- coding: utf-8 -*-
# """
# OpenAlex 四级分类全量抓取（断点续跑 + SSL 自动重试 + SQLite）
# domains -> fields -> subfields -> topics
# """
# import os
# import json
# import sqlite3
# import time
# import random
# import requests
# from typing import List, Dict
# import pandas as pd
# from tqdm import tqdm

# # ---------- 基础配置 ---------- #
# API_ROOT   = "https://api.openalex.org"
# PAGE_SIZE  = 200
# RATE_DELAY = 0.25          # 限速 polite
# MAX_RETRIES = 5            # SSL 重试上限
# DB_FILE    = "openalex_taxonomy.db"
# CHECKPOINT_DIR = "checkpoint"
# os.makedirs(CHECKPOINT_DIR, exist_ok=True)

# # ---------- 工具：断点读写 ---------- #
# def _ckpt_path(endpoint: str) -> str:
#     return os.path.join(CHECKPOINT_DIR, f"{endpoint}.json")

# def _save_ckpt(endpoint: str, cursor: str, data: List[Dict]):
#     json.dump({"cursor": cursor, "data": data},
#               open(_ckpt_path(endpoint), "w", encoding="utf-8"))

# def _load_ckpt(endpoint: str) -> Dict:
#     path = _ckpt_path(endpoint)
#     if os.path.exists(path):
#         return json.load(open(path, encoding="utf-8"))
#     return {"cursor": "*", "data": []}

# # ---------- 通用抓取（带 SSL 重试 & 断点续跑） ---------- #
# def download_all(endpoint: str) -> List[Dict]:
#     """拉取单个 endpoint 全部记录，支持断点续跑"""
#     session = requests.Session()
#     session.headers.update({"Connection": "close"})   # 禁用长连接

#     ckpt = _load_ckpt(endpoint)
#     cursor, out = ckpt["cursor"], ckpt["data"]
#     retries = 0

#     with tqdm(desc=endpoint, initial=len(out), unit="rec") as bar:
#         while cursor:
#             url = f"{API_ROOT}/{endpoint}?per-page={PAGE_SIZE}&cursor={cursor}"
#             try:
#                 resp = session.get(url, timeout=60)
#                 resp.raise_for_status()
#                 js = resp.json()
#                 out.extend(js["results"])
#                 cursor = js["meta"]["next_cursor"]
#                 bar.update(len(js["results"]))
#                 retries = 0
#                 time.sleep(RATE_DELAY)
#                 _save_ckpt(endpoint, cursor, out)
#             except (requests.exceptions.SSLError,
#                     requests.exceptions.ConnectionError) as e:
#                 retries += 1
#                 if retries > MAX_RETRIES:
#                     raise RuntimeError(f"{endpoint} 重试失败 {MAX_RETRIES} 次") from e
#                 wait = 2 ** retries + random.uniform(0, 1)
#                 print(f"[warn] {e.__class__.__name__}，{wait:.1f}s 后重试（{retries}/{MAX_RETRIES}）")
#                 session.close()
#                 time.sleep(wait)
#                 session = requests.Session()
#                 session.headers.update({"Connection": "close"})
#             except Exception:
#                 session.close()
#                 raise
#     # 完成：清理 ckpt
#     if os.path.exists(_ckpt_path(endpoint)):
#         os.remove(_ckpt_path(endpoint))
#     return out

# # ---------- 数据库初始化 ---------- #
# def init_db(conn: sqlite3.Connection):
#     cur = conn.cursor()
#     cur.execute("""CREATE TABLE IF NOT EXISTS domains(
#                     id   TEXT PRIMARY KEY,
#                     name TEXT NOT NULL)""")
#     cur.execute("""CREATE TABLE IF NOT EXISTS fields(
#                     id        TEXT PRIMARY KEY,
#                     name      TEXT NOT NULL,
#                     domain_id TEXT,
#                     FOREIGN KEY(domain_id) REFERENCES domains(id))""")
#     cur.execute("""CREATE TABLE IF NOT EXISTS subfields(
#                     id       TEXT PRIMARY KEY,
#                     name     TEXT NOT NULL,
#                     field_id TEXT,
#                     FOREIGN KEY(field_id) REFERENCES fields(id))""")
#     cur.execute("""CREATE TABLE IF NOT EXISTS topics(
#                     id          TEXT PRIMARY KEY,
#                     name        TEXT NOT NULL,
#                     subfield_id TEXT,
#                     field_id    TEXT,
#                     domain_id   TEXT,
#                     FOREIGN KEY(subfield_id) REFERENCES subfields(id),
#                     FOREIGN KEY(field_id)   REFERENCES fields(id),
#                     FOREIGN KEY(domain_id)  REFERENCES domains(id))""")
#     cur.execute("""CREATE VIEW IF NOT EXISTS topic_fullpath AS
#                    SELECT t.id        AS topic_id,
#                           t.name      AS topic_name,
#                           s.name      AS subfield_name,
#                           f.name      AS field_name,
#                           d.name      AS domain_name,
#                           (d.name || ' > ' || f.name || ' > ' ||
#                            s.name || ' > ' || t.name) AS full_path
#                    FROM topics t
#                    JOIN subfields s ON s.id = t.subfield_id
#                    JOIN fields   f ON f.id = t.field_id
#                    JOIN domains  d ON d.id = t.domain_id""")
#     conn.commit()

# # ---------- 主流程 ---------- #
# def main():
#     conn = sqlite3.connect(DB_FILE)
#     init_db(conn)

#     # 1. domains
#     doms = download_all("domains")
#     df_d = pd.DataFrame([{"id": d["id"].split("/")[-1], "name": d["display_name"]}
#                          for d in doms])
#     df_d.to_sql("domains", conn, if_exists="replace", index=False)

#     # 2. fields
#     flds = download_all("fields")
#     df_f = pd.DataFrame([{"id": f["id"].split("/")[-1],
#                           "name": f["display_name"],
#                           "domain_id": f["domain"]["id"].split("/")[-1]}
#                          for f in flds])
#     df_f.to_sql("fields", conn, if_exists="replace", index=False)

#     # 3. subfields
#     sfs = download_all("subfields")
#     df_s = pd.DataFrame([{"id": sf["id"].split("/")[-1],
#                           "name": sf["display_name"],
#                           "field_id": sf["field"]["id"].split("/")[-1]}
#                          for sf in sfs])
#     df_s.to_sql("subfields", conn, if_exists="replace", index=False)

#     # 4. topics
#     tops = download_all("topics")
#     rows = []
#     for t in tops:
#         rows.append({
#             "id": t["id"].split("/")[-1],
#             "name": t["display_name"],
#             "subfield_id": t["subfield"]["id"].split("/")[-1],
#             "field_id": t["field"]["id"].split("/")[-1],
#             "domain_id": t["domain"]["id"].split("/")[-1],
#         })
#     df_t = pd.DataFrame(rows)
#     df_t.to_sql("topics", conn, if_exists="replace", index=False)

#     conn.close()
#     print("✅ 全部抓取完成，数据库：", DB_FILE)

# if __name__ == "__main__":
#     main()

import pandas as pd
import sqlite3

# 连数据库（路径就是刚才生成的文件）
conn = sqlite3.connect("openalex_taxonomy.db")

# 1. 看看里面有哪些表
print("=== 数据库里有哪些表 ===")
tables = pd.read_sql("SELECT name FROM sqlite_master WHERE type='table'", conn)
print(tables)

# 2. 把整张表直接读成 Excel 一样的 DataFrame
domains = pd.read_sql("SELECT * FROM domains", conn)
fields  = pd.read_sql("SELECT * FROM fields", conn)
subfields = pd.read_sql("SELECT * FROM subfields", conn)
topics  = pd.read_sql("SELECT * FROM topics", conn)

# 3. 随便看前几行
print("\n=== 4 个领域（domains） ===")
print(domains)

print("\n=== 36 个学科（fields）示例 ===")
print(fields.head())          # head() 只看前 5 行

print("\n=== 子学科（subfields）示例 ===")
print(subfields.head())

print("\n=== 主题（topics）示例 ===")
print(topics.head())

# 4. 直接看“完整路径”视图
fullpath = pd.read_sql("SELECT * FROM topic_fullpath", conn)
print("\n=== 主题完整路径示例 ===")
print(fullpath.head())

# 5. 模糊搜索：想找带“COVID”的主题
covid_topics = pd.read_sql(
    "SELECT * FROM topic_fullpath WHERE topic_name LIKE '%COVID%'", conn)
print(f"\n=== 找到 {len(covid_topics)} 个带 COVID 的主题 ===")
print(covid_topics)

conn.close()