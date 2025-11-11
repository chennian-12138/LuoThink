/*eslint-disable*/
'use client';

import DashboardLayout from '@/components/layout';
import LiteratureCard from '@/components/literature/literatureCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { LiteraturePaper, LiteratureSearchResponse } from '@/types/types';
import { Database } from '@/types/types_db';
import { User } from '@supabase/supabase-js';
import { useState } from 'react';

type Subscription = Database['public']['Tables']['subscriptions']['Row'];
type Product = Database['public']['Tables']['products']['Row'];
type Price = Database['public']['Tables']['prices']['Row'];
interface ProductWithPrices extends Product {
  prices: Price[];
}
interface PriceWithProduct extends Price {
  products: Product | null;
}
interface SubscriptionWithProduct extends Subscription {
  prices: PriceWithProduct | null;
}

interface Props {
  user: User | null | undefined;
  products: ProductWithPrices[];
  subscription: SubscriptionWithProduct | null;
  userDetails: { [x: string]: any } | null;
}

export default function LiteratureDashboard(props: Props) {
  const [searchMode, setSearchMode] = useState<'keywords' | 'pdf'>('keywords');
  const [searchInput, setSearchInput] = useState<string>('');
  const [allPapers, setAllPapers] = useState<LiteraturePaper[]>([]); // 存储所有已获取的文献
  const [displayedPapers, setDisplayedPapers] = useState<LiteraturePaper[]>([]); // 当前展示的文献
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [hasMore, setHasMore] = useState<boolean>(true); // 是否还有更多数据
  const [currentPage, setCurrentPage] = useState<number>(1); // 当前页码
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false); // 加载更多状态

  const handleSearch = async () => {
    if (!searchInput.trim()) {
      setError('请输入搜索内容');
      return;
    }

    setLoading(true);
    setError('');
    setAllPapers([]);
    setDisplayedPapers([]);
    setHasMore(true);
    setCurrentPage(1);

    try {
      // 首次搜索获取40篇文献
      const queryParams = new URLSearchParams({
        q: searchInput.trim(),
        page: '1',
        per_page: '40', // 获取40篇
        sort: 'relevance',
        order: 'desc'
      });

      const response = await fetch(`/api/literature-new?${queryParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '搜索失败' }));
        throw new Error(errorData.error || '搜索失败，请重试');
      }

      const data: LiteratureSearchResponse = await response.json();
      const papers = data.papers || [];
      
      // 存储所有获取的文献，但只展示前20篇
      setAllPapers(papers);
      setDisplayedPapers(papers.slice(0, 20));
      setHasMore(papers.length > 20 || data.has_next);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜索失败');
      console.error('Search error:', err);
    } finally {
      setLoading(false);
    }
  };

  // 处理"查看更多"点击
  const handleLoadMore = async () => {
    const remainingPapers = allPapers.slice(displayedPapers.length);
    
    // 如果还有缓存的文献，先展示它们（添加2秒延迟）
    if (remainingPapers.length > 0) {
      setIsLoadingMore(true); // 显示加载状态
      await new Promise(resolve => setTimeout(resolve, 2000)); // 2秒延迟
      
      const newDisplayedPapers = [...displayedPapers, ...remainingPapers];
      setDisplayedPapers(newDisplayedPapers);
      setHasMore(allPapers.length > newDisplayedPapers.length || currentPage < 2);
      setIsLoadingMore(false); // 隐藏加载状态
      return;
    }

    // 缓存用完，需要加载更多
    setIsLoadingMore(true);
    
    try {
      const nextPage = currentPage + 1;
      const queryParams = new URLSearchParams({
        q: searchInput.trim(),
        page: nextPage.toString(),
        per_page: '20', // 继续获取20篇
        sort: 'relevance',
        order: 'desc'
      });

      const response = await fetch(`/api/literature-new?${queryParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '加载更多失败' }));
        throw new Error(errorData.error || '加载更多失败');
      }

      const data: LiteratureSearchResponse = await response.json();
      const newPapers = data.papers || [];
      
      if (newPapers.length > 0) {
        const updatedAllPapers = [...allPapers, ...newPapers];
        const updatedDisplayedPapers = [...displayedPapers, ...newPapers];
        
        setAllPapers(updatedAllPapers);
        setDisplayedPapers(updatedDisplayedPapers);
        setCurrentPage(nextPage);
        setHasMore(data.has_next);
      } else {
        setHasMore(false);
      }
      
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载更多失败');
      console.error('Load more error:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // 计算显示的标题
  const displayTitle = displayedPapers.length > 0 
    ? `搜索结果 (${displayedPapers.length} 篇)` 
    : '请输入关键词开始搜索';

  return (
    <DashboardLayout
      userDetails={props.userDetails}
      user={props.user}
      products={props.products}
      subscription={props.subscription}
      title="文献看板"
      description="探索和搜索学术文献"
    >
      <div className="space-y-6">
        {/* 横向搜索栏 */}
        <Card className="p-6">
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center">
            <div className="flex-1 w-full lg:w-auto">
              <p className="text-2xl font-bold mb-4 lg:mb-0">文献搜索</p>
              <p className="text-sm text-muted-foreground">搜索学术文献的详细信息</p>
            </div>
            
            <div className="flex flex-col lg:flex-row gap-3 w-full lg:w-auto">
              {/* 搜索模式选择 */}
              <div className="flex gap-2">
                <Button
                  variant={searchMode === 'keywords' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSearchMode('keywords')}
                >
                  关键词搜索
                </Button>
                <Button
                  variant={searchMode === 'pdf' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSearchMode('pdf')}
                >
                  PDF搜索
                </Button>
              </div>

              {/* 网络可视化按钮 */}
              <a
                href="/literatureMap"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm font-medium whitespace-nowrap"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                网络地图
              </a>

              {/* 搜索输入框和按钮 */}
              <div className="flex gap-2 flex-1">
                <Input
                  placeholder={
                    searchMode === 'keywords' 
                      ? '输入关键词，如：machine learning' 
                      : '输入PDF标识符'
                  }
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleSearch();
                    }
                  }}
                  className="flex-1"
                />
                <Button 
                  onClick={handleSearch} 
                  disabled={loading}
                  className="whitespace-nowrap"
                >
                  {loading ? '搜索中...' : '搜索'}
                </Button>
              </div>
            </div>
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="mt-4 p-3 bg-red-100 border border-red-300 rounded text-red-700 text-sm">
              {error}
            </div>
          )}
        </Card>

        {/* 内容区域 - 网格布局 */}
        {displayedPapers.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">{displayTitle}</h3>
            
            {/* 文献卡片网格 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayedPapers.map((literature, index) => (
                <LiteratureCard
                  key={literature?.id || index}
                  literatureData={literature}
                />
              ))}
            </div>

            {/* 查看更多按钮 */}
            {hasMore && (
              <div className="flex justify-center mt-6">
                <Button 
                  onClick={handleLoadMore} 
                  disabled={isLoadingMore}
                  variant="outline"
                  className="min-w-[120px]"
                >
                  {isLoadingMore ? '加载中...' : '查看更多'}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* 加载状态骨架屏 */}
        {loading && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">搜索中...</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, index) => (
                <Card key={index} className="p-4 animate-pulse h-64">
                  <div className="space-y-3">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    <div className="h-3 bg-gray-200 rounded w-full"></div>
                    <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                    <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* 初始空状态 */}
        {!loading && displayedPapers.length === 0 && (
          <div className="text-center py-12">
            <div className="space-y-4">
              <div className="text-6xl text-muted-foreground">📚</div>
              <h3 className="text-xl font-semibold text-muted-foreground">开始您的学术探索之旅</h3>
              <p className="text-muted-foreground">输入关键词搜索相关的学术文献</p>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
