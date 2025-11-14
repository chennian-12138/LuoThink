import { NextResponse } from 'next/server';
import { NetworkData } from '@/types/types';

// Backend API基础配置
const BACKEND_BASE_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function POST(req: Request): Promise<Response> {
  try {
    const body = await req.json();
    const { keywords, max_papers, clustering_method } = body;

    if (!keywords) {
      return NextResponse.json(
        { error: '关键词是必需的参数' },
        { status: 400 }
      );
    }

    // 验证参数
    const validatedMaxPapers = Math.max(10, Math.min(1000, max_papers || 250));
    
    // 支持多种聚类方法：traditional, specter2 (llm暂时移除)
    let validatedClusteringMethod = 'traditional';
    if (clustering_method === 'specter2') {
      validatedClusteringMethod = 'specter2';
    } else if (clustering_method === 'llm') {
      // LLM聚类暂时移除，回退到传统聚类
      validatedClusteringMethod = 'traditional';
      console.warn('LLM聚类方法暂时未实现，回退到传统聚类');
    }

    // 调用后端网络生成API
    const backendUrl = `${BACKEND_BASE_URL}/api/v1/literature/network/generate`;
    
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        keywords: keywords.trim(),
        max_papers: validatedMaxPapers,
        clustering_method: validatedClusteringMethod
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      return NextResponse.json(
        { error: errorData.error || 'Backend API error' },
        { status: response.status }
      );
    }

    const data: NetworkData = await response.json();
    
    // 记录成功信息
    const items = data.network?.items || [];
    const links = data.network?.links || [];
    console.log(`网络生成成功: ${items.length} 个节点, ${links.length} 条连接`);
    
    return NextResponse.json(data);

  } catch (error) {
    console.error('Network generation API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// 添加GET方法支持，用于测试和获取网络生成状态
export async function GET(req: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(req.url);
    const keywords = searchParams.get('keywords');
    
    if (!keywords) {
      return NextResponse.json(
        { error: 'keywords 参数是必需的' },
        { status: 400 }
      );
    }

    const maxPapers = parseInt(searchParams.get('max_papers') || '250');
    const clusteringMethod = searchParams.get('clustering_method') || 'traditional';

    // 调用后端网络生成API
    const backendUrl = `${BACKEND_BASE_URL}/api/v1/literature/network/generate?keywords=${encodeURIComponent(keywords)}&max_papers=${maxPapers}&clustering_method=${clusteringMethod}`;
    
    const response = await fetch(backendUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      return NextResponse.json(
        { error: errorData.error || 'Backend API error' },
        { status: response.status }
      );
    }

    const data: NetworkData = await response.json();
    return NextResponse.json(data);

  } catch (error) {
    console.error('Network generation API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
