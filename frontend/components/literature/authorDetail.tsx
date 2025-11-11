'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/layout';
import LiteratureCard from '@/components/literature/literatureCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { LiteraturePaper, LiteratureSearchResponse } from '@/types/types';
import { Database } from '@/types/types_db';
import { ChevronLeft, User, FileText, Calendar, Award } from 'lucide-react';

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
  user: any;
  products: ProductWithPrices[];
  subscription: SubscriptionWithProduct | null;
  userDetails: { [x: string]: any } | null;
  authorId: string;
}

export default function AuthorDetail({
  user,
  products,
  subscription,
  userDetails,
  authorId
}: Props) {
  const router = useRouter();
  const [papers, setPapers] = useState<LiteraturePaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    fetchAuthorPapers();
  }, [authorId]);

  const fetchAuthorPapers = async (page: number = 1, isLoadMore: boolean = false) => {
    try {
      if (isLoadMore) {
        setIsLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      const queryParams = new URLSearchParams({
        q: `author:${authorId}`,
        page: page.toString(),
        per_page: '20',
        sort: 'publication_date',
        order: 'desc'
      });

      const response = await fetch(`/api/literature-new?${queryParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '获取作者论文失败' }));
        throw new Error(errorData.error || '获取作者论文失败');
      }

      const data: LiteratureSearchResponse = await response.json();
      
      if (isLoadMore) {
        setPapers(prev => [...prev, ...data.papers]);
      } else {
        setPapers(data.papers);
      }
      
      setHasMore(data.has_next);
      setCurrentPage(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取作者论文失败');
      console.error('Error fetching author papers:', err);
    } finally {
      setLoading(false);
      setIsLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    fetchAuthorPapers(currentPage + 1, true);
  };

  const handleBackClick = () => {
    router.back();
  };

  const handlePaperClick = (paperId: string) => {
    router.push(`/literature/${encodeURIComponent(paperId)}`);
  };

  if (loading) {
    return (
      <DashboardLayout
        userDetails={userDetails}
        user={user}
        products={products}
        subscription={subscription}
        title={`作者: ${authorId}`}
        description="查看作者详细信息和论文"
      >
        <div className="space-y-6">
          {/* 返回按钮 */}
          <Button variant="ghost" onClick={handleBackClick} className="mb-4">
            <ChevronLeft className="mr-2 h-4 w-4" />
            返回
          </Button>

          {/* 作者信息骨架屏 */}
          <Card className="p-6">
            <div className="space-y-4">
              <Skeleton className="h-8 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </Card>

          {/* 论文列表骨架屏 */}
          <Card className="p-6">
            <Skeleton className="h-6 w-1/4 mb-4" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="p-4">
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-3 w-2/3" />
                </Card>
              ))}
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout
        userDetails={userDetails}
        user={user}
        products={products}
        subscription={subscription}
        title={`作者: ${authorId}`}
        description="查看作者详细信息和论文"
      >
        <div className="space-y-6">
          <Button variant="ghost" onClick={handleBackClick} className="mb-4">
            <ChevronLeft className="mr-2 h-4 w-4" />
            返回
          </Button>

          <Card className="p-6">
            <div className="text-center py-8">
              <div className="text-6xl mb-4">👤</div>
              <h3 className="text-xl font-semibold mb-2">获取作者信息失败</h3>
              <p className="text-muted-foreground mb-4">{error}</p>
              <Button onClick={() => fetchAuthorPapers(1, false)}>
                重新加载
              </Button>
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  // 计算作者统计信息
  const totalPapers = papers.length;
  const recentPapers = papers.filter(paper => 
    paper.publication_year && paper.publication_year >= new Date().getFullYear() - 2
  ).length;
  const totalCitations = papers.reduce((sum, paper) => sum + (paper.citation_count || 0), 0);

  return (
    <DashboardLayout
      userDetails={userDetails}
      user={user}
      products={products}
      subscription={subscription}
      title={`作者: ${authorId}`}
      description="查看作者详细信息和论文"
    >
      <div className="space-y-6">
        {/* 返回按钮 */}
        <Button variant="ghost" onClick={handleBackClick} className="mb-4">
          <ChevronLeft className="mr-2 h-4 w-4" />
          返回
        </Button>

        {/* 作者基本信息 */}
        <Card className="p-6">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              <User className="h-6 w-6" />
              {authorId}
            </CardTitle>
            <CardDescription>
              作者详细信息和发表作品
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* 总论文数 */}
              <div className="text-center p-4 bg-muted rounded-lg">
                <FileText className="h-8 w-8 mx-auto mb-2 text-blue-600" />
                <div className="text-2xl font-bold">{totalPapers}</div>
                <div className="text-sm text-muted-foreground">总论文数</div>
              </div>

              {/* 近年论文数 */}
              <div className="text-center p-4 bg-muted rounded-lg">
                <Calendar className="h-8 w-8 mx-auto mb-2 text-green-600" />
                <div className="text-2xl font-bold">{recentPapers}</div>
                <div className="text-sm text-muted-foreground">近两年论文</div>
              </div>

              {/* 总引用数 */}
              <div className="text-center p-4 bg-muted rounded-lg">
                <Award className="h-8 w-8 mx-auto mb-2 text-purple-600" />
                <div className="text-2xl font-bold">{totalCitations}</div>
                <div className="text-sm text-muted-foreground">总引用数</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 论文列表 */}
        {papers.length > 0 && (
          <Card className="p-6">
            <CardHeader>
              <CardTitle>发表论文</CardTitle>
              <CardDescription>
                该作者发表的相关论文 ({papers.length} 篇)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {papers.map((paper, index) => (
                  <div 
                    key={paper.id || index} 
                    className="cursor-pointer hover:shadow-lg transition-shadow duration-200"
                    onClick={() => handlePaperClick(paper.id)}
                  >
                    <LiteratureCard
                      literatureData={paper}
                    />
                  </div>
                ))}
              </div>

              {/* 加载更多按钮 */}
              {hasMore && (
                <div className="flex justify-center mt-6">
                  <Button 
                    onClick={handleLoadMore} 
                    disabled={isLoadingMore}
                    variant="outline"
                    className="min-w-[120px]"
                  >
                    {isLoadingMore ? '加载中...' : '加载更多'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 空状态 */}
        {papers.length === 0 && (
          <Card className="p-6">
            <div className="text-center py-8">
              <div className="text-6xl mb-4">📄</div>
              <h3 className="text-xl font-semibold mb-2">暂无相关论文</h3>
              <p className="text-muted-foreground">
                未找到作者 "{authorId}" 的相关论文
              </p>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
