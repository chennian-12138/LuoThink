"""智能文献网络生成器 - 基于OpenAlex和LLM处理"""

import json
import logging
from typing import List, Dict, Any, Optional
from datetime import datetime
import httpx
import asyncio
from sklearn.decomposition import PCA
import numpy as np

from app.core.config import settings
from .schemas import LiteraturePaper, LiteratureSearchQuery, NetworkData, NetworkGenerationRequest
from .service import literature_service

logger = logging.getLogger(__name__)


class NetworkGenerator:
    """智能文献网络生成器"""
    
    def __init__(self):
        self.base_url = settings.openalex_api_base_url
        self.timeout = settings.openalex_request_timeout
        self._last_embeddings = None  # 存储最新的SPECTER2嵌入
        
    async def generate_network_from_keywords(
        self, 
        keywords: str, 
        max_papers: int = 250,
        clustering_method: str = "traditional",  # traditional | llm
        search_strategy: str = "review_based"  # review_based | traditional
    ) -> Dict[str, Any]:
        """
        从关键词生成文献网络
        
        Args:
            keywords: 搜索关键词
            max_papers: 最大文献数量
            clustering_method: 聚类方法
            search_strategy: 搜索策略 - review_based(基于综述) 或 traditional(传统搜索)
            
        Returns:
            VOSviewer格式的网络数据
        """
        try:
            logger.info(f"开始生成文献网络: keywords='{keywords}', max_papers={max_papers}, search_strategy={search_strategy}")
            
            # 1. 搜索文献 - 根据策略选择不同的搜索方法
            if search_strategy == "review_based":
                papers = await self._search_literature_from_reviews(keywords, max_papers)
            else:
                papers = await self._search_literature(keywords, max_papers)
            
            if not papers:
                return self._empty_network()
            
            logger.info(f"获取到 {len(papers)} 篇文献")
            
            # 2. 智能聚类
            clusters = await self._cluster_papers(papers, clustering_method)
            logger.info(f"生成 {len(set(clusters))} 个聚类")
            
            # 3. 计算权重和连接
            weights = self._calculate_weights(papers)
            links = self._calculate_links(papers, clusters)
            
            # 4. 生成坐标
            coordinates = self._generate_coordinates(papers, clusters)
            
            # 5. 组装VOSviewer格式
            network_data = self._format_to_vosviewer(
                papers, clusters, weights, links, coordinates, clustering_method, search_strategy
            )
            
            logger.info("文献网络生成完成")
            return network_data
            
        except Exception as e:
            logger.error(f"生成文献网络失败: {e}")
            return self._empty_network()
    
    async def _search_literature(self, keywords: str, max_papers: int) -> List[LiteraturePaper]:
        """搜索文献 - 使用传统搜索方法（保持原有逻辑）"""
        try:
            all_papers = []
            page_size = min(100, max_papers)  # OpenAlex每页最多100篇
            total_needed = max_papers
            
            # 计算需要请求的页数
            total_pages = (total_needed + page_size - 1) // page_size
            
            logger.info(f"传统搜索：需要获取 {total_needed} 篇文献，分 {total_pages} 页请求")
            
            # 并行请求多页数据
            async with literature_service.openalex_service as service:
                tasks = []
                for page in range(1, total_pages + 1):
                    search_query = LiteratureSearchQuery(
                        q=keywords,
                        page=page,
                        per_page=page_size,
                        sort="relevance",  # 保持原有逻辑
                        order="desc"
                    )
                    tasks.append(service.search_papers(search_query))
                
                # 等待所有请求完成
                results_list = await asyncio.gather(*tasks)
                
                # 合并结果
                for results in results_list:
                    all_papers.extend(results.papers)
                    if len(all_papers) >= total_needed:
                        break
                
                # 限制总数并返回
                return all_papers[:total_needed]
            
        except Exception as e:
            logger.error(f"传统搜索文献失败: {e}")
            return []
    
    async def _search_literature_from_reviews(self, keywords: str, max_papers: int = 150) -> List[LiteraturePaper]:
        """
        基于高引用文献的参考文献构建文献集合 - 优化策略
        
        策略：
        1. 优先搜索综述文献
        2. 如果找不到综述，则搜索高引用文献
        3. 获取这些文献的参考文献
        4. 递归获取参考文献的参考文献（控制深度）
        5. 去重并限制总数
        6. 补充传统搜索（如不足）
        """
        try:
            logger.info(f"开始基于高引用文献的搜索策略: keywords='{keywords}', max_papers={max_papers}")
            
            all_papers = []
            processed_ids = set()  # 用于去重
            seed_papers = []  # 种子文献（综述或高引用文献）
            
            async with literature_service.openalex_service as service:
                # 1. 优先搜索综述文献
                logger.info("第一步：尝试搜索综述文献")
                review_papers = await service.search_review_papers(keywords, max_results=5)
                
                if review_papers:
                    logger.info(f"找到 {len(review_papers)} 篇综述文献")
                    seed_papers = review_papers
                else:
                    # 2. 如果找不到综述，搜索高引用文献作为种子
                    logger.info("未找到综述文献，搜索高引用文献作为种子")
                    
                    # 先进行传统搜索获取一些文献
                    initial_papers = await self._search_literature(keywords, max_results=20)
                    
                    if initial_papers:
                        # 选择引用数最高的文献作为种子
                        seed_papers = sorted(
                            initial_papers,
                            key=lambda x: x.citation_count,
                            reverse=True
                        )[:3]  # 选择前3篇最高引用文献
                        
                        logger.info(f"选择 {len(seed_papers)} 篇高引用文献作为种子")
                    else:
                        logger.warning("无法获取初始文献，回退到传统搜索")
                        return await self._search_literature(keywords, max_papers)
                
                # 3. 获取种子文献的参考文献
                logger.info("第二步：获取种子文献的参考文献")
                for seed_paper in seed_papers:
                    if len(all_papers) >= max_papers:
                        break
                    
                    logger.info(f"处理种子文献: {seed_paper.title[:50]}... (引用数: {seed_paper.citation_count})")
                    
                    # 获取种子文献的参考文献
                    referenced_papers = await service.get_referenced_papers(
                        seed_paper.id, 
                        limit=min(30, max_papers - len(all_papers))
                    )
                    
                    # 添加到集合中（自动去重）
                    for paper in referenced_papers:
                        if paper.id not in processed_ids:
                            all_papers.append(paper)
                            processed_ids.add(paper.id)
                    
                    logger.info(f"从种子文献获取到 {len(referenced_papers)} 篇参考文献，总计 {len(all_papers)} 篇")
                
                # 4. 如果还不够，获取参考文献的参考文献（控制递归深度）
                if len(all_papers) < max_papers * 0.6:  # 如果收集到的文献不足目标的60%
                    logger.info("第三步：获取参考文献的参考文献（一层递归）")
                    
                    # 从前面的文献中选择高引用的作为种子
                    second_level_seeds = sorted(
                        [p for p in all_papers if p.citation_count > 5],  # 降低引用阈值
                        key=lambda x: x.citation_count,
                        reverse=True
                    )[:5]  # 选择前5篇高引用文献
                    
                    for seed_paper in second_level_seeds:
                        if len(all_papers) >= max_papers:
                            break
                        
                        logger.info(f"处理第二层种子文献: {seed_paper.title[:50]}... (引用数: {seed_paper.citation_count})")
                        
                        # 获取这篇文献的参考文献
                        second_level_refs = await service.get_referenced_papers(
                            seed_paper.id,
                            limit=min(20, max_papers - len(all_papers))
                        )
                        
                        # 添加到集合中（自动去重）
                        for paper in second_level_refs:
                            if paper.id not in processed_ids:
                                all_papers.append(paper)
                                processed_ids.add(paper.id)
                        
                        logger.info(f"从第二层种子文献获取到 {len(second_level_refs)} 篇参考文献，总计 {len(all_papers)} 篇")
                
                # 5. 如果还是不够，补充传统搜索
                if len(all_papers) < max_papers * 0.7:  # 降低阈值到70%
                    remaining_needed = max_papers - len(all_papers)
                    logger.info(f"第四步：补充传统搜索，还需要 {remaining_needed} 篇文献")
                    
                    traditional_papers = await self._search_literature(keywords, remaining_needed)
                    
                    # 添加到集合中（自动去重）
                    for paper in traditional_papers:
                        if paper.id not in processed_ids:
                            all_papers.append(paper)
                            processed_ids.add(paper.id)
                    
                    logger.info(f"通过传统搜索补充了 {len([p for p in traditional_papers if p.id not in processed_ids])} 篇文献")
                
                # 6. 最终整理和筛选
                logger.info(f"文献收集完成，总计 {len(all_papers)} 篇文献")
                
                # 按引用数排序，优先保留高质量文献
                all_papers.sort(key=lambda x: x.citation_count, reverse=True)
                
                # 限制到最大数量
                final_papers = all_papers[:max_papers]
                
                logger.info(f"基于高引用文献策略最终获取 {len(final_papers)} 篇文献")
                
                # 记录统计信息
                seed_count = len(seed_papers)
                ref_based_count = len([p for p in final_papers if p.id in processed_ids and p.id not in [s.id for s in seed_papers]])
                
                logger.info(f"统计：种子文献 {seed_count} 篇，基于参考文献获取 {ref_based_count} 篇，传统搜索补充 {len(final_papers) - ref_based_count} 篇")
                
                return final_papers
                
        except Exception as e:
            logger.error(f"基于高引用文献的搜索策略失败: {e}，回退到传统搜索")
            return await self._search_literature(keywords, max_papers)
    
    async def _cluster_papers(self, papers: List[LiteraturePaper], method: str) -> List[int]:
        """文献聚类 - 简化版本"""
        # 简单回退：基于文献索引的循环聚类
        n_papers = len(papers)
        if n_papers <= 2:
            return [0] * n_papers
        else:
            n_clusters = min(5, max(2, n_papers // 10))
            return [i % n_clusters for i in range(n_papers)]
    
    def _calculate_weights(self, papers: List[LiteraturePaper]) -> Dict[str, Dict[str, float]]:
        """计算节点权重"""
        weights = {}
        
        # 收集统计数据
        all_citations = [paper.citation_count for paper in papers]
        citation_percentiles = np.percentile(all_citations, [25, 50, 75, 90, 95, 99]) if all_citations else [0, 0, 0, 0, 0, 0]
        
        for i, paper in enumerate(papers):
            citations = paper.citation_count
            
            # Documents: 基础值 + 引用奖励
            base_documents = 1
            if citations >= citation_percentiles[4]:  # 前5%高引用
                base_documents += min(int(citations / 1000) + 1, 8)
            elif citations >= citation_percentiles[2]:  # 前25%中高引用
                base_documents += min(int(citations / 500) + 1, 4)
            elif citations >= citation_percentiles[1]:  # 中位数以上
                base_documents += min(int(citations / 200) + 1, 2)
            
            # 作者数量奖励
            author_count = len(paper.authors or [])
            if author_count >= 10:
                base_documents += min(author_count // 5, 5)
            elif author_count >= 5:
                base_documents += min(author_count // 3, 3)
            elif author_count >= 3:
                base_documents += 1
            
            # 扩大范围以增强节点大小差异 - 原范围1-40太小
            documents = max(1, min(int(round(base_documents)), 100))  # 从40增加到100
            
            # Norm. citations
            if citations == 0:
                norm_citations = 0.0
            else:
                if citations >= citation_percentiles[5]:  # 前1%
                    base_norm = 8.0 + min((citations - citation_percentiles[5]) / max(citation_percentiles[5], 1) * 10, 15)
                elif citations >= citation_percentiles[4]:  # 前5%
                    base_norm = 5.0 + (citations - citation_percentiles[4]) / max(citation_percentiles[4] - citation_percentiles[3], 1) * 3
                elif citations >= citation_percentiles[3]:  # 前10%
                    base_norm = 3.0 + (citations - citation_percentiles[3]) / max(citation_percentiles[3] - citation_percentiles[2], 1) * 2
                elif citations >= citation_percentiles[2]:  # 前25%
                    base_norm = 1.5 + (citations - citation_percentiles[2]) / max(citation_percentiles[2] - citation_percentiles[1], 1) * 1.5
                elif citations >= citation_percentiles[1]:  # 中位数以上
                    base_norm = 0.5 + (citations - citation_percentiles[1]) / max(citation_percentiles[1] - citation_percentiles[0], 1) * 1.0
                else:  # 低于中位数
                    base_norm = 0.1 + citations / max(citation_percentiles[0], 1) * 0.4
                
                norm_citations = max(0.0, min(base_norm, 30.0))
            
            weights[paper.id] = {
                "Documents": documents,
                "Citations": citations,
                "Norm. citations": norm_citations
            }
        
        return weights
    
    def _calculate_links(self, papers: List[LiteraturePaper], clusters: List[int]) -> List[Dict[str, Any]]:
        """
        计算文献间连接强度 - 优化版
        
        解决聚类内部连接过密和跨聚类连接过稀的问题：
        1. 限制聚类内部连接数量，只保留最强连接
        2. 增强跨聚类的高相似度连接
        3. 使用动态阈值和连接密度控制
        """
        links = []
        n_papers = len(papers)
        
        # 为每个节点计算其潜在的连接候选
        connection_candidates = {}
        
        for i in range(n_papers):
            connection_candidates[i] = []
            
            for j in range(i + 1, n_papers):
                strength = 0
                connection_details = {
                    'target': j,
                    'base_strength': 0,
                    'author_bonus': 0,
                    'journal_bonus': 0,
                    'year_bonus': 0,
                    'cluster_bonus': 0,
                    'total_strength': 0
                }
                
                # 1. 基础连接强度（降低聚类内部过度连接）
                if clusters[i] == clusters[j]:
                    # 同聚类：降低基础权重，避免过度密集
                    connection_details['cluster_bonus'] = 1.0  # 从2.0降低到1.0
                    strength += 1.0
                else:
                    # 跨聚类：给高相似度跨聚类连接额外奖励
                    connection_details['cluster_bonus'] = 0
                    # 但会在后续处理中给高相似度跨聚类连接特殊奖励
                
                # 2. 作者相似度（保持原有逻辑）
                authors_i = {author.name for author in papers[i].authors or []}
                authors_j = {author.name for author in papers[j].authors or []}
                common_authors = len(authors_i & authors_j)
                if common_authors > 0:
                    author_bonus = common_authors * 0.5
                    connection_details['author_bonus'] = author_bonus
                    strength += author_bonus
                
                # 3. 期刊相似度（保持原有逻辑）
                if (papers[i].journal and papers[j].journal and 
                    papers[i].journal.name == papers[j].journal.name):
                    journal_bonus = 1.0
                    connection_details['journal_bonus'] = journal_bonus
                    strength += journal_bonus
                
                # 4. 年份相似度（保持原有逻辑）
                year_diff = abs(papers[i].publication_year - papers[j].publication_year)
                if year_diff <= 2:
                    year_bonus = 0.5
                    connection_details['year_bonus'] = year_bonus
                    strength += year_bonus
                
                # 5. 引用模式相似度（新增）
                citations_i = papers[i].citation_count
                citations_j = papers[j].citation_count
                if citations_i > 0 and citations_j > 0:
                    citation_ratio = min(citations_i, citations_j) / max(citations_i, citations_j)
                    if citation_ratio > 0.7:  # 引用模式相似
                        citation_bonus = 0.3
                        strength += citation_bonus
                        connection_details['citation_bonus'] = citation_bonus
                
                connection_details['base_strength'] = strength
                connection_details['total_strength'] = strength
                
                # 只有达到一定阈值的连接才保留为候选
                if strength >= 1.0:  # 降低基础阈值
                    connection_candidates[i].append(connection_details)
        
        # 第二步：对每个节点的连接候选进行筛选和优化
        
        # 计算每个聚类的节点数量
        cluster_sizes = {}
        for cluster in set(clusters):
            cluster_sizes[cluster] = sum(1 for c in clusters if c == cluster)
        
        # 识别全局连接者候选（高影响力节点）
        global_connectors = self._identify_global_connectors(papers, clusters)
        logger.info(f"识别到 {len(global_connectors)} 个全局连接者候选")
        
        for i in range(n_papers):
            current_cluster = clusters[i]
            current_cluster_size = cluster_sizes[current_cluster]
            is_global_connector = i in global_connectors
            
            # 分离同聚类和跨聚类连接
            same_cluster_candidates = []
            cross_cluster_candidates = []
            
            for candidate in connection_candidates[i]:
                j = candidate['target']
                if clusters[j] == current_cluster:
                    same_cluster_candidates.append(candidate)
                else:
                    cross_cluster_candidates.append(candidate)
            
            # 同聚类连接优化：进一步稀疏化，只保留最强连接
            # 让聚类内部更稀疏，避免过度密集
            max_same_cluster_connections = min(3, max(1, int(np.sqrt(current_cluster_size) * 0.6)))
            
            # 按总强度排序，但考虑多样性（避免只连接最强节点）
            same_cluster_candidates.sort(key=lambda x: x['total_strength'], reverse=True)
            
            # 使用多样性采样：保留最强的一些，也保留一些有特色的
            selected_same_cluster = []
            
            # 保留前40%的最强连接
            strong_count = max(1, int(max_same_cluster_connections * 0.4))
            selected_same_cluster.extend(same_cluster_candidates[:strong_count])
            
            # 从剩余连接中基于多样性选择
            remaining_candidates = same_cluster_candidates[strong_count:]
            if remaining_candidates and len(selected_same_cluster) < max_same_cluster_connections:
                # 选择有作者合作或同期刊的连接
                diverse_candidates = [
                    c for c in remaining_candidates 
                    if c['author_bonus'] > 0 or c['journal_bonus'] > 0
                ]
                
                # 按多样性分数排序选择
                diverse_candidates.sort(key=lambda x: (
                    x['author_bonus'] + x['journal_bonus'] + x['year_bonus']
                ), reverse=True)
                
                needed_diverse = max_same_cluster_connections - len(selected_same_cluster)
                selected_same_cluster.extend(diverse_candidates[:needed_diverse])
            
            # 跨聚类连接优化：根据节点类型采用不同策略
            if is_global_connector:
                # 全局连接者：强制与所有其他聚类建立连接
                selected_cross_cluster = self._create_global_connector_links(
                    i, cross_cluster_candidates, clusters, papers
                )
            else:
                # 普通节点：使用增强的跨聚类连接策略
                selected_cross_cluster = self._create_normal_cross_cluster_links(
                    cross_cluster_candidates
                )
            
            # 合并选择的连接
            final_candidates = selected_same_cluster + selected_cross_cluster
            
            # 转换为最终连接格式
            for candidate in final_candidates:
                j = candidate['target']
                total_strength = candidate['total_strength']
                
                # 分级强度系统（保持VOSviewer标准）
                if total_strength >= 4.0:  # 提高高强度阈值
                    final_strength = 5
                elif total_strength >= 3.0:
                    final_strength = 4
                elif total_strength >= 2.0:
                    final_strength = 3
                elif total_strength >= 1.0:
                    final_strength = 2
                else:
                    final_strength = 1
                
                links.append({
                    "source_id": papers[i].id,
                    "target_id": papers[j].id,
                    "strength": final_strength
                })
        
        # 记录连接统计
        total_links = len(links)
        same_cluster_links = sum(1 for link in links 
                                 if clusters[papers.index(next(p for p in papers if p.id == link['source_id']))] == 
                                    clusters[papers.index(next(p for p in papers if p.id == link['target_id']))])
        cross_cluster_links = total_links - same_cluster_links
        
        if total_links > 0:
            logger.info(f"连接生成完成: 总计{total_links}个连接，同聚类{same_cluster_links}个({same_cluster_links/total_links*100:.1f}%)，跨聚类{cross_cluster_links}个({cross_cluster_links/total_links*100:.1f}%)")
            
            # 记录强度分布
            strength_counts = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
            for link in links:
                strength_counts[link['strength']] += 1
            
            logger.info(f"连接强度分布: {strength_counts}")
        
        return links
    
    def _generate_coordinates(self, papers: List[LiteraturePaper], clusters: List[int]) -> List[Dict[str, float]]:
        """生成2D坐标 - 使用改进的PCA布局算法"""
        try:
            # 准备特征数据
            features = []
            for paper in papers:
                feature_vector = [
                    paper.publication_year,
                    paper.citation_count,
                    clusters[papers.index(paper)],
                    len(paper.authors or []),
                    1 if paper.open_access else 0
                ]
                features.append(feature_vector)
            
            # 标准化特征
            features = np.array(features)
            features = (features - features.mean(axis=0)) / (features.std(axis=0) + 1e-8)
            
            # PCA降维到2D
            pca = PCA(n_components=2)
            coordinates_2d = pca.fit_transform(features)
            
            # 缩放到合理范围
            coord_std = np.std(coordinates_2d, axis=0)
            coord_mean = np.mean(coordinates_2d, axis=0)
            coordinates_2d = (coordinates_2d - coord_mean) / (coord_std + 1e-8) * 2.0
            
            # 聚类分离优化
            coordinates_2d = self._optimize_cluster_separation(coordinates_2d, clusters)
            
            return [
                {"x": float(coord[0]), "y": float(coord[1])}
                for coord in coordinates_2d
            ]
            
        except Exception as e:
            logger.error(f"坐标生成失败: {e}")
            return [{"x": np.random.random() * 2 - 1, "y": np.random.random() * 2 - 1} for _ in papers]
    
    def _optimize_cluster_separation(self, coordinates: np.ndarray, clusters: List[int]) -> np.ndarray:
        """优化聚类分离"""
        try:
            unique_clusters = list(set(clusters))
            if len(unique_clusters) <= 1:
                return coordinates
            
            # 计算聚类中心
            cluster_centers = {}
            for cluster in unique_clusters:
                cluster_indices = [i for i, c in enumerate(clusters) if c == cluster]
                cluster_coords = coordinates[cluster_indices]
                cluster_centers[cluster] = np.mean(cluster_coords, axis=0)
            
            # 计算聚类间距离并调整
            min_distance = 0.4
            adjusted_coordinates = coordinates.copy()
            
            for _ in range(10):
                moved = False
                for cluster in unique_clusters:
                    center = cluster_centers[cluster]
                    for other_cluster in unique_clusters:
                        if cluster == other_cluster:
                            continue
                        other_center = cluster_centers[other_cluster]
                        distance = np.linalg.norm(center - other_center)
                        if distance < min_distance:
                            direction = center - other_center
                            direction = direction / (np.linalg.norm(direction) + 1e-8)
                            push_vector = direction * (min_distance - distance) * 0.3
                            cluster_indices = [i for i, c in enumerate(clusters) if c == cluster]
                            for idx in cluster_indices:
                                adjusted_coordinates[idx] += push_vector
                            moved = True
                if not moved:
                    break
            return adjusted_coordinates
            
        except Exception as e:
            logger.error(f"聚类分离优化失败: {e}")
            return coordinates
    
    def _format_to_vosviewer(
        self, 
        papers: List[LiteraturePaper], 
        clusters: List[int], 
        weights: Dict[str, Dict[str, float]], 
        links: List[Dict[str, Any]], 
        coordinates: List[Dict[str, float]],
        clustering_method: str,
        search_strategy: str = "review_based"
    ) -> Dict[str, Any]:
        """格式化为VOSviewer格式"""
        
        items = []
        for i, paper in enumerate(papers):
            coord = coordinates[i]
            cluster = clusters[i]
            paper_weights = weights[paper.id]
            
            item = {
                "id": paper.id,
                "label": paper.title[:100],  # 限制标题长度
                "x": coord["x"],
                "y": coord["y"],
                "cluster": cluster + 1,  # VOSviewer聚类从1开始
                "weights": paper_weights,
                "scores": {
                    "Avg. pub. year": paper.publication_year,
                    "Avg. citations": paper.citation_count,
                    "Avg. norm. citations": paper_weights["Norm. citations"]
                }
            }
            
            # 添加作者信息
            if paper.authors:
                item["authors"] = ", ".join([author.name for author in paper.authors[:3]])
            
            items.append(item)
        
        return {
            "network": {
                "items": items,
                "links": links
            },
            "metadata": {
                "generated_at": datetime.now().isoformat(),
                "query": "dynamic_search",
                "total_papers": len(papers),
                "total_clusters": len(set(clusters)),
                "clustering_method": clustering_method,
                "search_strategy": search_strategy
            }
        }
    
    def _create_global_connector_links(self, node_idx: int, cross_cluster_candidates: List[Dict], clusters: List[int], papers: List[LiteraturePaper]) -> List[Dict]:
        """
        为全局连接者创建与所有其他聚类的连接
        
        策略：
        1. 确保与每个其他聚类至少有一个连接
        2. 优先选择高相似度的连接
        3. 限制总数量避免过度密集
        """
        try:
            current_cluster = clusters[node_idx]
            other_clusters = set(clusters) - {current_cluster}
            
            if not other_clusters:
                return []
            
            # 按聚类分组跨聚类候选
            cluster_connections = {}
            for candidate in cross_cluster_candidates:
                target_idx = candidate['target']
                target_cluster = clusters[target_idx]
                if target_cluster != current_cluster:
                    if target_cluster not in cluster_connections:
                        cluster_connections[target_cluster] = []
                    cluster_connections[target_cluster].append(candidate)
            
            selected_links = []
            
            # 为每个其他聚类选择最佳连接
            for target_cluster in other_clusters:
                if target_cluster not in cluster_connections:
                    continue
                
                candidates = cluster_connections[target_cluster]
                if not candidates:
                    continue
                
                # 按总强度排序
                candidates.sort(key=lambda x: x['total_strength'], reverse=True)
                
                # 选择该聚类中的最佳连接（最多2个）
                best_candidates = candidates[:2]
                
                # 给全局连接者的跨聚类连接额外奖励
                for candidate in best_candidates:
                    # 全局连接者奖励：确保这些连接有足够的强度
                    bonus = 0.5  # 额外奖励
                    if candidate['author_bonus'] > 0:
                        bonus += 0.3  # 作者合作额外奖励
                    if candidate['journal_bonus'] > 0:
                        bonus += 0.2  # 期刊共现额外奖励
                    
                    candidate['total_strength'] = min(5.0, candidate['total_strength'] + bonus)
                
                selected_links.extend(best_candidates)
            
            logger.info(f"全局连接者节点{node_idx}: 创建了{len(selected_links)}个跨聚类连接，覆盖{len(set(clusters[c['target']] for c in selected_links))}个其他聚类")
            
            return selected_links
            
        except Exception as e:
            logger.error(f"创建全局连接者链接失败: {e}")
            # 回退到普通跨聚类连接
            return self._create_normal_cross_cluster_links(cross_cluster_candidates)
    
    def _create_normal_cross_cluster_links(self, cross_cluster_candidates: List[Dict]) -> List[Dict]:
        """
        为普通节点创建跨聚类连接（原有的增强策略）
        """
        try:
            enhanced_cross_cluster = []
            
            for candidate in cross_cluster_candidates:
                original_strength = candidate['total_strength']
                
                # 计算多维特征相似性
                feature_similarity = (
                    candidate['author_bonus'] + 
                    candidate['journal_bonus'] + 
                    candidate['year_bonus']
                )
                
                # 新的跨聚类连接增强策略
                if feature_similarity > 0:  # 有任何特征相似性
                    # 更积极的奖励机制
                    if feature_similarity >= 2.0:  # 强多特征相似
                        bonus = 0.8  # 大幅增加奖励
                    elif feature_similarity >= 1.0:  # 中等特征相似
                        bonus = 0.5  # 适度奖励
                    else:  # 弱特征相似
                        bonus = 0.2  # 基础奖励
                    
                    # 引用模式相似性额外奖励
                    if 'citation_bonus' in candidate and candidate['citation_bonus'] > 0:
                        bonus += 0.3
                    
                    candidate['total_strength'] = original_strength + bonus
                    enhanced_cross_cluster.append(candidate)
            
            # 使用更宽松的跨聚类连接数量限制
            # 基础数量 + 基于网络规模的额外数量
            base_cross_cluster = max(2, int(np.sqrt(len(cross_cluster_candidates)) * 0.8))
            additional_cross_cluster = max(1, int(np.sqrt(len(cross_cluster_candidates)) * 0.5))
            max_cross_cluster_connections = min(8, base_cross_cluster + additional_cross_cluster)
            
            # 对增强后的跨聚类连接进行排序和选择
            enhanced_cross_cluster.sort(key=lambda x: x['total_strength'], reverse=True)
            
            # 优先选择有作者合作的跨聚类连接（研究合作桥梁）
            collaboration_bridges = [c for c in enhanced_cross_cluster if c['author_bonus'] > 0]
            other_cross_cluster = [c for c in enhanced_cross_cluster if c['author_bonus'] == 0]
            
            selected_cross_cluster = []
            
            # 优先选择合作桥梁（最多占50%）
            max_collaboration_bridges = max_cross_cluster_connections // 2
            selected_cross_cluster.extend(collaboration_bridges[:max_collaboration_bridges])
            
            # 补充其他有意义的跨聚类连接
            remaining_slots = max_cross_cluster_connections - len(selected_cross_cluster)
            selected_cross_cluster.extend(other_cross_cluster[:remaining_slots])
            
            return selected_cross_cluster
            
        except Exception as e:
            logger.error(f"创建普通跨聚类连接失败: {e}")
            # 回退到简单选择
            cross_cluster_candidates.sort(key=lambda x: x['total_strength'], reverse=True)
            return cross_cluster_candidates[:5]
    
    def _identify_global_connectors(self, papers: List[LiteraturePaper], clusters: List[int]) -> set:
        """
        识别全局连接者候选节点
        
        全局连接者特征：
        1. 高引用数（前10%）
        2. 多作者合作（大团队）
        3. 高影响力期刊
        4. 跨学科关键词
        """
        try:
            n_papers = len(papers)
            if n_papers < 10:
                return set()
            
            # 计算各种指标
            citation_counts = [paper.citation_count for paper in papers]
            author_counts = [len(paper.authors or []) for paper in papers]
            
            # 计算百分位数
            citation_90th = np.percentile(citation_counts, 90) if citation_counts else 0
            author_75th = np.percentile(author_counts, 75) if author_counts else 0
            
            # 识别高影响力期刊
            prestigious_journals = {
                'nature', 'science', 'cell', 'lancet', 'nejm', 'pnas', 'jama',
                'physical review letters', 'nature communications', 'science advances'
            }
            
            global_connectors = set()
            
            for i, paper in enumerate(papers):
                score = 0
                
                # 1. 高引用数（前10%）
                if paper.citation_count >= citation_90th:
                    score += 3
                
                # 2. 大团队作者（前25%）
                if len(paper.authors or []) >= author_75th:
                    score += 2
                
                # 3. 高影响力期刊
                if paper.journal and paper.journal.name:
                    journal_name = paper.journal.name.lower()
                    if any(prestigious in journal_name for prestigious in prestigious_journals):
                        score += 2
                
                # 4. 多关键词（跨学科指标）
                if len(paper.topics or []) >= 5:  # 跨学科研究通常有更多关键词
                    score += 1
                
                # 5. 近期研究（近5年）
                current_year = datetime.now().year
                if paper.publication_year >= current_year - 5:
                    score += 1
                
                # 6. 开放获取（更广泛的影响力）
                if paper.open_access:
                    score += 1
                
                # 需要达到一定的分数才能成为全局连接者
                if score >= 4:  # 需要多个特征同时具备
                    global_connectors.add(i)
            
            # 限制全局连接者数量（最多20%的节点）
            max_global_connectors = max(2, min(10, n_papers // 5))
            if len(global_connectors) > max_global_connectors:
                # 按综合评分排序，选择最优秀的
                connector_scores = {}
                for i in global_connectors:
                    paper = papers[i]
                    score = 0
                    if paper.citation_count >= citation_90th:
                        score += 3
                    if len(paper.authors or []) >= author_75th:
                        score += 2
                    if paper.journal and paper.journal.name:
                        journal_name = paper.journal.name.lower()
                        if any(prestigious in journal_name for prestigious in prestigious_journals):
                            score += 2
                    score += len(paper.topics or []) // 5  # 每5个关键词加1分
                    if paper.open_access:
                        score += 1
                    connector_scores[i] = score
                
                # 按分数排序，选择最优秀的
                sorted_connectors = sorted(connector_scores.items(), key=lambda x: x[1], reverse=True)
                global_connectors = set([idx for idx, _ in sorted_connectors[:max_global_connectors]])
            
            logger.info(f"全局连接者识别完成: 候选{len(global_connectors)}个节点，平均分数{np.mean([connector_scores.get(i, 0) for i in global_connectors]) if global_connectors else 0:.1f}")
            
            return global_connectors
            
        except Exception as e:
            logger.error(f"识别全局连接者失败: {e}")
            return set()
    
    def _empty_network(self) -> Dict[str, Any]:
        """返回空网络数据"""
        return {
            "network": {
                "items": [],
                "links": []
            },
            "metadata": {
                "generated_at": datetime.now().isoformat(),
                "query": "empty_network",
                "total_papers": 0,
                "total_clusters": 0,
                "clustering_method": "none",
                "search_strategy": "none"
            }
        }


# 创建全局实例
network_generator = NetworkGenerator()
