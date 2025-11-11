/**
 * 文献数据处理器
 * 将后端API的文献数据转换为网络可视化格式
 */

import { LiteraturePaper } from '@/types/types';

interface NetworkNode {
  id: number;
  label: string;
  cluster: number;
  weights: {
    Documents: number;
    Citations: number;
    'Norm. citations': number;
  };
  scores: {
    'Avg. pub. year': number;
    'Avg. citations': number;
    'Avg. norm. citations': number;
  };
}

interface NetworkLink {
  source_id: number;
  target_id: number;
  strength: number;
}

interface NetworkData {
  network: {
    items: NetworkNode[];
    links: NetworkLink[];
  };
}

/**
 * 从文献数据中提取作者信息
 */
function extractAuthors(papers: LiteraturePaper[]): Map<string, { id: number; papers: LiteraturePaper[]; citations: number }> {
  const authorMap = new Map<string, { id: number; papers: LiteraturePaper[]; citations: number }>();
  let authorId = 1;

  papers.forEach(paper => {
    const citations = paper.citation_count || 0;
    
    paper.authors?.forEach(author => {
      const authorName = author.name;
      if (!authorMap.has(authorName)) {
        authorMap.set(authorName, {
          id: authorId++,
          papers: [],
          citations: 0
        });
      }
      
      const authorData = authorMap.get(authorName)!;
      authorData.papers.push(paper);
      authorData.citations += citations;
    });
  });

  return authorMap;
}

/**
 * 计算作者之间的合作强度
 */
function calculateCoauthorshipStrength(author1Papers: LiteraturePaper[], author2Papers: LiteraturePaper[]): number {
  // 找到两位作者共同合作的论文
  const coauthoredPapers = author1Papers.filter(paper1 => 
    author2Papers.some(paper2 => paper2.id === paper1.id)
  );
  
  return coauthoredPapers.length;
}

/**
 * 基于主题相似性进行聚类
 */
function clusterAuthors(authorMap: Map<string, any>): Map<string, number> {
  const authorClusters = new Map<string, number>();
  let clusterId = 1;
  
  // 简单的聚类算法：基于共同的研究主题
  const processed = new Set<string>();
  
  authorMap.forEach((data, authorName) => {
    if (processed.has(authorName)) return;
    
    // 为该作者分配新的聚类
    authorClusters.set(authorName, clusterId);
    processed.add(authorName);
    
    // 找到与该作者有相似主题的其他作者
    const authorTopics = new Set<string>();
    data.papers.forEach((paper: LiteraturePaper) => {
      paper.topics?.forEach(topic => authorTopics.add(topic));
    });
    
    authorMap.forEach((otherData, otherAuthorName) => {
      if (processed.has(otherAuthorName)) return;
      
      const otherTopics = new Set<string>();
      otherData.papers.forEach((paper: LiteraturePaper) => {
        paper.topics?.forEach(topic => otherTopics.add(topic));
      });
      
      // 计算主题相似度
      const intersection = new Set([...authorTopics].filter(x => otherTopics.has(x)));
      const union = new Set([...authorTopics, ...otherTopics]);
      const similarity = intersection.size / union.size;
      
      // 如果相似度足够高，分配到同一聚类
      if (similarity > 0.3) {
        authorClusters.set(otherAuthorName, clusterId);
        processed.add(otherAuthorName);
      }
    });
    
    clusterId++;
  });
  
  return authorClusters;
}

/**
 * 将文献数据转换为网络格式
 */
export function convertPapersToNetwork(papers: LiteraturePaper[]): NetworkData {
  const authorMap = extractAuthors(papers);
  const authorClusters = clusterAuthors(authorMap);
  
  // 创建节点
  const nodes: NetworkNode[] = Array.from(authorMap.entries()).map(([authorName, data]) => {
    const totalDocs = data.papers.length;
    const totalCitations = data.citations;
    const avgYear = data.papers.reduce((sum, paper) => {
      const year = paper.publication_year || new Date().getFullYear();
      return sum + year;
    }, 0) / totalDocs;
    
    const avgCitations = totalCitations / totalDocs;
    const normCitations = totalCitations / Math.max(totalDocs, 1);
    
    return {
      id: data.id,
      label: authorName,
      cluster: authorClusters.get(authorName) || 1,
      weights: {
        Documents: totalDocs,
        Citations: totalCitations,
        'Norm. citations': normCitations
      },
      scores: {
        'Avg. pub. year': Math.round(avgYear),
        'Avg. citations': avgCitations,
        'Avg. norm. citations': normCitations / Math.max(totalDocs, 1)
      }
    };
  });
  
  // 创建连接
  const links: NetworkLink[] = [];
  const authorEntries = Array.from(authorMap.entries());
  
  for (let i = 0; i < authorEntries.length; i++) {
    for (let j = i + 1; j < authorEntries.length; j++) {
      const [author1Name, author1Data] = authorEntries[i];
      const [author2Name, author2Data] = authorEntries[j];
      
      const strength = calculateCoauthorshipStrength(author1Data.papers, author2Data.papers);
      
      if (strength > 0) {
        links.push({
          source_id: author1Data.id,
          target_id: author2Data.id,
          strength: strength
        });
      }
    }
  }
  
  return {
    network: {
      items: nodes,
      links: links
    }
  };
}

/**
 * 基于引用关系创建网络
 */
export function convertCitationsToNetwork(papers: LiteraturePaper[]): NetworkData {
  const paperMap = new Map<string, { id: number; paper: LiteraturePaper }>();
  let paperId = 1;
  
  // 为每篇论文分配ID
  papers.forEach(paper => {
    paperMap.set(paper.id, {
      id: paperId++,
      paper: paper
    });
  });
  
  // 创建节点
  const nodes: NetworkNode[] = papers.map(paper => {
    const citations = paper.citation_count || 0;
    const year = paper.publication_year || new Date().getFullYear();
    
    return {
      id: paperMap.get(paper.id)!.id,
      label: paper.title.substring(0, 50) + (paper.title.length > 50 ? '...' : ''),
      cluster: 1, // 可以基于主题进行分类
      weights: {
        Documents: 1,
        Citations: citations,
        'Norm. citations': citations
      },
      scores: {
        'Avg. pub. year': year,
        'Avg. citations': citations,
        'Avg. norm. citations': citations
      }
    };
  });
  
  // 创建引用连接（这里简化处理，实际需要引用数据）
  const links: NetworkLink[] = [];
  
  // 基于年份和主题的简单连接逻辑
  for (let i = 0; i < papers.length; i++) {
    for (let j = i + 1; j < papers.length; j++) {
      const paper1 = papers[i];
      const paper2 = papers[j];
      
      // 如果年份相近且有共同主题，创建连接
      const yearDiff = Math.abs((paper1.publication_year || 0) - (paper2.publication_year || 0));
      const commonTopics = (paper1.topics || []).filter(topic => 
        (paper2.topics || []).includes(topic)
      );
      
      if (yearDiff <= 2 && commonTopics.length > 0) {
        links.push({
          source_id: paperMap.get(paper1.id)!.id,
          target_id: paperMap.get(paper2.id)!.id,
          strength: commonTopics.length
        });
      }
    }
  }
  
  return {
    network: {
      items: nodes,
      links: links
    }
  };
}

/**
 * 基于主题共现创建网络
 */
export function convertTopicsToNetwork(papers: LiteraturePaper[]): NetworkData {
  const topicMap = new Map<string, { id: number; papers: LiteraturePaper[]; frequency: number }>();
  let topicId = 1;
  
  // 收集所有主题
  papers.forEach(paper => {
    paper.topics?.forEach(topic => {
      if (!topicMap.has(topic)) {
        topicMap.set(topic, {
          id: topicId++,
          papers: [],
          frequency: 0
        });
      }
      
      const topicData = topicMap.get(topic)!;
      topicData.papers.push(paper);
      topicData.frequency++;
    });
  });
  
  // 创建节点
  const nodes: NetworkNode[] = Array.from(topicMap.entries()).map(([topic, data]) => {
    const avgYear = data.papers.reduce((sum, paper) => {
      return sum + (paper.publication_year || new Date().getFullYear());
    }, 0) / data.papers.length;
    
    return {
      id: data.id,
      label: topic,
      cluster: 1,
      weights: {
        Documents: data.papers.length,
        Citations: 0,
        'Norm. citations': data.frequency
      },
      scores: {
        'Avg. pub. year': Math.round(avgYear),
        'Avg. citations': 0,
        'Avg. norm. citations': data.frequency
      }
    };
  });
  
  // 创建连接（基于共现）
  const links: NetworkLink[] = [];
  const topicEntries = Array.from(topicMap.entries());
  
  for (let i = 0; i < topicEntries.length; i++) {
    for (let j = i + 1; j < topicEntries.length; j++) {
      const [topic1, data1] = topicEntries[i];
      const [topic2, data2] = topicEntries[j];
      
      // 计算共现强度
      const cooccurrence = data1.papers.filter(paper1 => 
        data2.papers.some(paper2 => paper1.id === paper2.id)
      ).length;
      
      if (cooccurrence > 0) {
        links.push({
          source_id: data1.id,
          target_id: data2.id,
          strength: cooccurrence
        });
      }
    }
  }
  
  return {
    network: {
      items: nodes,
      links: links
    }
  };
}

/**
 * 网络类型枚举
 */
export enum NetworkType {
  AUTHORSHIP = 'authorship',  // 合著网络
  CITATION = 'citation',      // 引用网络
  TOPIC = 'topic'            // 主题共现网络
}

/**
 * 统一的网络转换函数
 */
export function convertToNetwork(papers: LiteraturePaper[], type: NetworkType = NetworkType.AUTHORSHIP): NetworkData {
  switch (type) {
    case NetworkType.AUTHORSHIP:
      return convertPapersToNetwork(papers);
    case NetworkType.CITATION:
      return convertCitationsToNetwork(papers);
    case NetworkType.TOPIC:
      return convertTopicsToNetwork(papers);
    default:
      return convertPapersToNetwork(papers);
  }
}
