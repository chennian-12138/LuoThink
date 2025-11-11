import { NextResponse } from 'next/server';
import { LiteraturePaper, LiteratureSearchResponse } from '@/types/types';

// Backend API基础配置
const BACKEND_BASE_URL = process.env.BACKEND_URL || 'http://localhost:8000';

// 确保在开发环境中使用正确的backend URL
const getBackendUrl = () => {
  // 如果在浏览器环境中，使用相对路径或环境变量
  if (typeof window !== 'undefined') {
    return '/api'; // 这将通过Next.js的rewrites或直接使用完整URL
  }
  // 在服务器端，使用环境变量或默认值
  return process.env.BACKEND_URL || 'http://localhost:8000';
};

export async function GET(req: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(req.url);
    
    // 构建查询参数
    const queryParams = new URLSearchParams();
    const q = searchParams.get('q');
    const page = searchParams.get('page') || '1';
    const per_page = searchParams.get('per_page') || '10';
    const sort = searchParams.get('sort') || 'relevance';
    const order = searchParams.get('order') || 'desc';
    const year_from = searchParams.get('year_from');
    const year_to = searchParams.get('year_to');
    const open_access = searchParams.get('open_access');

    if (!q) {
      return NextResponse.json(
        { error: '搜索查询参数 q 是必需的' },
        { status: 400 }
      );
    }

    queryParams.append('q', q);
    queryParams.append('page', page);
    queryParams.append('per_page', per_page);
    queryParams.append('sort', sort);
    queryParams.append('order', order);
    
    if (year_from) queryParams.append('year_from', year_from);
    if (year_to) queryParams.append('year_to', year_to);
    if (open_access) queryParams.append('open_access', open_access);

    // 调用backend API
    const backendUrl = `${BACKEND_BASE_URL}/api/v1/literature/search?${queryParams.toString()}`;
    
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

    const data: LiteratureSearchResponse = await response.json();
    return NextResponse.json(data);

  } catch (error) {
    console.error('Literature search API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// 获取文献详情的API
export async function POST(req: Request): Promise<Response> {
  try {
    const { paper_id } = await req.json();

    if (!paper_id) {
      return NextResponse.json(
        { error: 'paper_id 是必需的参数' },
        { status: 400 }
      );
    }

    // 调用backend API获取文献详情
    const backendUrl = `${BACKEND_BASE_URL}/api/v1/literature/${paper_id}`;
    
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

    const data = await response.json();
    return NextResponse.json(data);

  } catch (error) {
    console.error('Literature detail API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
